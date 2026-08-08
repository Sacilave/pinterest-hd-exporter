#!/usr/bin/env node
import fsp from 'fs/promises';
import path from 'path';
import { spawn } from 'child_process';
import { createInterface } from 'readline/promises';
import { stdin as input, stdout as output } from 'process';
import { fileURLToPath } from 'url';
import { VERSION, APP_NAME } from './version.mjs';
import { captureShuffle, saveCaptureZip } from './core/capture.mjs';
import { renderFromInput, renderShuffle, exportImagePin, deriveMaxNativeRenderSize } from './render.mjs';
import { extractPinterestUrls, readBatchFile, summarizeBatchResults } from './core/batch.mjs';
import { runDoctor } from './doctor.mjs';
import { initializeLocale, loadSavedLocale, saveLocale, setLocale, normalizeLocale, t, getLocale } from './i18n.mjs';

const __filename = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(__filename), '..');

function banner() {
  console.log('===============================================');
  console.log(`${APP_NAME} v${VERSION}`);
  console.log('===============================================');
}
function stamp() { return new Date().toISOString().replace(/[:.]/g, '-'); }
function batchFolderName() {
  const d = new Date(); const pad = n => String(n).padStart(2, '0');
  return `Batch ${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}
async function createBatchDir() {
  const renders = path.join(ROOT, 'renders'); await fsp.mkdir(renders, { recursive: true });
  const base = batchFolderName();
  for (let n = 1; n <= 999; n++) {
    const name = n === 1 ? base : `${base} (${n})`; const dir = path.join(renders, name);
    try { await fsp.mkdir(dir); return dir; } catch (e) { if (e?.code !== 'EEXIST') throw e; }
  }
  throw new Error('Unable to allocate a unique batch output folder.');
}
function parseSize(value, fallback = { width: 3840, height: 2160 }) {
  if (!value) return fallback;
  const m = String(value).trim().match(/^(\d+)\s*[x×]\s*(\d+)$/i);
  if (!m) throw new Error(t('invalidSize'));
  const width = Number(m[1]), height = Number(m[2]);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 64 || height < 64 || width > 16384 || height > 16384) throw new Error(t('sizeRange'));
  return { width, height };
}
function parseFlags(args) {
  const positional = [], flags = new Map();
  const booleanFlags = new Set(['keep-capture', 'reference', 'skip-browser']);
  for (let i = 0; i < args.length; i++) {
    const token = args[i];
    if (!token.startsWith('--')) { positional.push(token); continue; }
    const eq = token.indexOf('=');
    if (eq > 2) { flags.set(token.slice(2, eq), token.slice(eq + 1)); continue; }
    const key = token.slice(2);
    if (booleanFlags.has(key)) { flags.set(key, true); continue; }
    const next = args[i + 1];
    if (next && !next.startsWith('--')) { flags.set(key, next); i++; } else flags.set(key, true);
  }
  return { positional, flags };
}
function flagBool(flags, key) {
  const value = flags.get(key); if (value === undefined) return false; if (value === true) return true;
  return !/^(false|0|no)$/i.test(String(value));
}
async function prompt(text) {
  const rl = createInterface({ input, output });
  try { return (await rl.question(text)).trim(); } finally { rl.close(); }
}
async function openPath(target) {
  await fsp.mkdir(target, { recursive: true });
  let command, args;
  if (process.platform === 'win32') { command = 'explorer.exe'; args = [target]; }
  else if (process.platform === 'darwin') { command = 'open'; args = [target]; }
  else { command = 'xdg-open'; args = [target]; }
  const child = spawn(command, args, { detached: true, stdio: 'ignore' }); child.on('error', () => {}); child.unref();
}
async function chooseLanguage({ persist = true } = {}) {
  console.log(t('chooseLanguage')); console.log(t('languageChinese')); console.log(t('languageEnglish'));
  const choice = await prompt(t('choose'));
  const locale = choice === '1' ? 'zh-CN' : choice === '2' ? 'en' : null;
  if (!locale) throw new Error('Please choose 1 or 2 / 请选择 1 或 2。');
  if (persist) await saveLocale(locale); else setLocale(locale);
  console.log(`[OK] ${t('languageSaved')}`); return locale;
}
function sizeFromFlags(flags) {
  if (!flags.has('size') && !flags.has('width') && !flags.has('height')) return null;
  let size = parseSize(flags.get('size'));
  if (flags.has('width') || flags.has('height')) size = parseSize(`${Number(flags.get('width') || size.width)}x${Number(flags.get('height') || size.height)}`);
  return size;
}
function formatRatio(width, height) {
  const g = (a,b)=>b?g(b,a%b):a; const d = g(Number(width), Number(height)) || 1;
  return `${Math.round(width/d)}:${Math.round(height/d)}`;
}
function timeoutFromFlags(flags) {
  const timeoutSec = Number(flags.get('timeout') || 300);
  if (!Number.isFinite(timeoutSec) || timeoutSec < 30 || timeoutSec > 3600) throw new Error(t('timeoutRange'));
  return timeoutSec;
}

async function commandExport(rawArgs, interactive = false, runtime = {}) {
  const { positional, flags } = parseFlags(rawArgs);
  let url = positional[0]; if (!url) url = await prompt(t('pasteUrl'));
  const extracted = extractPinterestUrls(url); if (extracted.length) url = extracted[0];
  const requestedSize = sizeFromFlags(flags);
  const timeoutSec = timeoutFromFlags(flags);
  const keepCapture = flagBool(flags, 'keep-capture'), reference = flagBool(flags, 'reference');

  const captured = await captureShuffle(url, { timeoutMs: timeoutSec * 1000 });
  let capturePath = null;
  if (keepCapture) {
    capturePath = await saveCaptureZip(captured);
    console.log(`[CAPTURE] ${t('captureSaved')}: ${capturePath}`);
  }

  let result;
  if (captured.kind === 'collage' && captured.shuffle) {
    const size = requestedSize || deriveMaxNativeRenderSize(captured.shuffle, captured.published);
    console.log(`\n[${t('target').toUpperCase()}] ${size.width} x ${size.height} PNG`);
    if (requestedSize) console.log(`[SIZE] ${t('manualSizeSelected', { width: size.width, height: size.height })}`);
    else console.log(`[AUTO SIZE] ${t('autoSizeSelected', { width: size.width, height: size.height, ratio: formatRatio(size.width, size.height) })}`);
    console.log(`\n[AUTO] ${t('autoRender')}`);
    result = await renderShuffle({
      shuffle: captured.shuffle,
      title: captured.title || null,
      published: captured.published,
      width: size.width,
      height: size.height,
      reference,
      inputLabel: captured.pinUrl,
      outputRoot: runtime.outputRoot || null,
      batchFlat: Boolean(runtime.batchFlat),
      textStyles: captured.textStyles || [],
      fontAssets: captured.fontAssets || [],
      fontMap: captured.fontMap || null
    });
  } else if (captured.kind === 'image' && captured.pin) {
    console.log(`\n[AUTO] ${t('autoDirectImage')}`);
    result = await exportImagePin({
      pin: captured.pin,
      title: captured.title || null,
      inputLabel: captured.pinUrl,
      outputRoot: runtime.outputRoot || null,
      batchFlat: Boolean(runtime.batchFlat),
      requestedTarget: requestedSize,
      flatCollageFallback: captured.flatCollageFallback
    });
  } else {
    throw new Error(t('noRenderableData'));
  }

  if (interactive) await openPath(result.outDir).catch(() => {});
  return { ...result, capturePath, inputUrl: url };
}
async function commandCapture(rawArgs) {
  const { positional, flags } = parseFlags(rawArgs);
  let url = positional[0]; if (!url) url = await prompt(t('pasteUrl'));
  const extracted = extractPinterestUrls(url); if (extracted.length) url = extracted[0];
  const timeoutSec = timeoutFromFlags(flags);
  const captured = await captureShuffle(url, { timeoutMs: timeoutSec * 1000 });
  const zip = await saveCaptureZip({ ...captured, outputPath: flags.get('output') || null });
  console.log(`[DONE] ${t('captureSaved')}: ${zip}`); return zip;
}
async function commandRender(rawArgs) {
  const { positional, flags } = parseFlags(rawArgs);
  let capture = positional[0]; if (!capture) capture = await prompt(t('pasteCapture'));
  capture = capture.replace(/^['"]|['"]$/g, '');
  const size = sizeFromFlags(flags);
  return renderFromInput(capture, { ...(size || {}), reference: flagBool(flags, 'reference') });
}

async function collectBatchInteractive() {
  console.log('');
  console.log(t('batchInputTitle'));
  console.log(t('batchInputLine1'));
  console.log(t('batchInputLine2'));
  console.log(t('batchInputLine3'));
  console.log('');
  const lines = [];
  while (true) {
    const line = await prompt('> ');
    if (!line) break;
    lines.push(line);
  }
  if (!lines.length) throw new Error(t('batchNoUrls'));

  // A single pasted line may be a TXT path. Multiple lines are always treated as URL text.
  if (lines.length === 1) {
    const candidatePath = lines[0].replace(/^['"]|['"]$/g, '');
    const stat = await fsp.stat(path.resolve(candidatePath)).catch(() => null);
    if (stat?.isFile()) return (await readBatchFile(candidatePath)).urls;
  }
  return extractPinterestUrls(lines.join('\n'));
}
async function batchUrlsFromInput(positional) {
  if (!positional.length) return collectBatchInteractive();
  if (positional.length === 1) {
    const candidate = positional[0].replace(/^['"]|['"]$/g, '');
    const st = await fsp.stat(path.resolve(candidate)).catch(() => null);
    if (st?.isFile()) return (await readBatchFile(candidate)).urls;
  }
  return extractPinterestUrls(positional.join('\n'));
}
async function commandBatch(rawArgs, interactive = false) {
  const { positional, flags } = parseFlags(rawArgs);
  const urls = await batchUrlsFromInput(positional);
  if (!urls.length) throw new Error(t('batchNoUrls'));
  if (urls.length > 1000) throw new Error(t('batchTooMany'));

  const requestedSize = sizeFromFlags(flags);
  const timeoutSec = timeoutFromFlags(flags);
  const keepCapture = flagBool(flags, 'keep-capture'), reference = flagBool(flags, 'reference');

  console.log(`\n[BATCH] ${t('batchFound', { count: urls.length })}`);
  console.log(`[BATCH] ${requestedSize
    ? t('batchTargetManual', { width: requestedSize.width, height: requestedSize.height })
    : t('batchTargetAuto')}`);

  const batchDir = await createBatchDir();
  const items = [];
  for (let i = 0; i < urls.length; i++) {
    const url = urls[i];
    console.log(`\n================================================`);
    console.log(`[${t('batchItemLabel')} ${i + 1}/${urls.length}] ${url}`);
    console.log(`================================================`);
    try {
      const args = [url, '--timeout', String(timeoutSec)];
      if (requestedSize) args.push('--size', `${requestedSize.width}x${requestedSize.height}`);
      if (keepCapture) args.push('--keep-capture');
      if (reference) args.push('--reference');
      const result = await commandExport(args, false, { outputRoot: batchDir, batchFlat: true });
      items.push({
        index: i + 1,
        url,
        status: 'success',
        output: result.hqPath || null,
        outputDir: result.outDir || null,
        capture: result.capturePath || null,
        warnings: result.warnings || []
      });
      console.log(`[BATCH] ${t('batchItemSuccess')}`);
    } catch (e) {
      items.push({ index: i + 1, url, status: 'failed', error: e?.message || String(e) });
      console.log(`[BATCH ERROR] ${e?.message || e}`);
    }
  }

  const summary = summarizeBatchResults(items);
  const reportDir = batchDir;
  const report = {
    generatedAt: new Date().toISOString(),
    target: requestedSize || { mode: 'auto-per-pin' },
    summary,
    items
  };
  const reportPath = path.join(reportDir, 'batch_report.json');
  await fsp.writeFile(reportPath, JSON.stringify(report, null, 2), 'utf8');
  await fsp.writeFile(
    path.join(reportDir, 'batch_report.txt'),
    `${t('batchSummary', summary)}\n\n` + items.map(x => `${x.status === 'success' ? 'OK' : 'FAIL'}\t${x.url}\t${x.output || x.error || ''}`).join('\n'),
    'utf8'
  );

  console.log(`\n${t('batchSummary', summary)}`);
  console.log(`${t('output')}: ${reportPath}`);
  if (interactive) await openPath(batchDir).catch(() => {});
  return { outDir: reportDir, reportPath, ...summary, items };
}

function printHelp() {
  console.log(`${t('helpScope')}\n`);
  if (getLocale() === 'zh-CN') {
    console.log(`用法:\n  pinterest-hd-exporter [命令] [选项]\n`);
    console.log(`命令:\n  export [URL]          单个 Pin 自动导出\n  batch [FILE.txt]      批量导出；可直接粘贴多行 URL，或传入 TXT\n  capture [URL]         保存可重复使用的 Capture\n  render <capture>      从已有 Capture ZIP/JSON 重新渲染\n  doctor                检查运行环境、目录与 Chromium\n  language              切换简体中文 / English\n  open [renders|captures]  打开运行目录\n  help                  显示帮助\n`);
    console.log(`常用选项:\n  --size 3840x2160      Collage 输出尺寸\n  --timeout 300         检测超时（秒）\n  --keep-capture        导出时保留 Capture ZIP\n  --reference           尝试 Pinterest 成品参考验证\n  --lang zh-CN|en       指定界面语言\n`);
    console.log(`示例:\n  pinterest-hd-exporter export "https://www.pinterest.com/pin/123.../"\n  pinterest-hd-exporter batch links.txt --size 3840x2160\n  pinterest-hd-exporter render captures/example_CAPTURE.zip --size 3840x2160\n`);
  } else {
    console.log(`Usage:\n  pinterest-hd-exporter [command] [options]\n`);
    console.log(`Commands:\n  export [URL]          Export one Pin\n  batch [FILE.txt]      Batch export; paste many URLs or provide a TXT file\n  capture [URL]         Save a reusable Capture\n  render <capture>      Render an existing Capture ZIP/JSON\n  doctor                Check runtime, folders and Chromium\n  language              Change 简体中文 / English\n  open [renders|captures]  Open runtime folders\n  help                  Show help\n`);
    console.log(`Common options:\n  --size 3840x2160      Collage output size\n  --timeout 300         Detection timeout in seconds\n  --keep-capture        Keep Capture ZIPs during export\n  --reference           Attempt published-image validation\n  --lang zh-CN|en       Select UI language\n`);
    console.log(`Examples:\n  pinterest-hd-exporter export "https://www.pinterest.com/pin/123.../"\n  pinterest-hd-exporter batch links.txt --size 3840x2160\n  pinterest-hd-exporter render captures/example_CAPTURE.zip --size 3840x2160\n`);
  }
}

async function pauseForHome() { await prompt(`\n${t('returnHome')}`); }
async function interactiveApp() {
  while (true) {
    console.log(''); banner(); console.log(t('helpScope')); console.log('');
    for (const key of ['menu1','menu2','menu3','menu4','menu5','menu6','menu7','menu8','menu9','menu0']) console.log(t(key));
    console.log('');
    const choice = await prompt(t('choose'));
    if (choice === '0') return;
    try {
      if (choice === '1') await commandExport([], true);
      else if (choice === '2') { const url = await prompt(t('pasteUrl')); const size = await prompt(t('outputSize')); await commandExport([url, '--size', size], true); }
      else if (choice === '3') await commandBatch([], true);
      else if (choice === '4') { const r = await commandRender([]); if (r?.outDir) await openPath(r.outDir).catch(() => {}); }
      else if (choice === '5') await commandCapture([]);
      else if (choice === '6') await runDoctor();
      else if (choice === '7') await openPath(path.join(ROOT, 'renders'));
      else if (choice === '8') await chooseLanguage();
      else if (choice === '9') { console.log(`\n=== ${t('menuHelpTitle')} ===\n${t('menuHelpBody')}\n`); }
      else throw new Error(t('unknownChoice'));
    } catch (e) {
      console.error(`\n[ERROR] ${e?.message || e}`); if (process.env.DEBUG) console.error(e?.stack || '');
    }
    await pauseForHome();
  }
}
function extractGlobalLanguage(args) {
  const copy = [...args]; let lang = null;
  for (let i = 0; i < copy.length; i++) {
    if (copy[i] === '--lang' && copy[i + 1]) { lang = copy[i + 1]; copy.splice(i, 2); break; }
    if (copy[i].startsWith('--lang=')) { lang = copy[i].slice(7); copy.splice(i, 1); break; }
  }
  return { args: copy, lang: normalizeLocale(lang) };
}
async function main() {
  let raw = process.argv.slice(2); const global = extractGlobalLanguage(raw); raw = global.args;
  const interactive = raw.length === 0; const saved = await loadSavedLocale(); await initializeLocale(global.lang || saved || null);
  if (interactive && !global.lang && !saved) await chooseLanguage();
  if (!raw.length) return interactiveApp();
  const rawCommand = raw.shift(); const command = rawCommand.toLowerCase();
  if (command === 'export') return commandExport(raw);
  if (command === 'batch') return commandBatch(raw);
  if (command === 'capture') return commandCapture(raw);
  if (command === 'render') return commandRender(raw);
  if (command === 'doctor') { const ok = await runDoctor({ skipBrowser: raw.includes('--skip-browser') }); if (!ok) process.exitCode = 1; return; }
  if (command === 'language' || command === 'lang') return chooseLanguage();
  if (command === 'open') { const which = (raw[0] || 'renders').toLowerCase(); return openPath(path.join(ROOT, which === 'captures' ? 'captures' : 'renders')); }
  if (command === 'help' || command === '--help' || command === '-h') return printHelp();
  if (/^https?:\/\//i.test(rawCommand)) return commandExport([rawCommand, ...raw]);
  throw new Error(t('unknownCommand', { command }));
}

main().catch(err => {
  console.error(`\n[ERROR] ${err?.message || err}`); if (process.env.DEBUG) console.error(err?.stack || ''); process.exitCode = 1;
});
