import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import AdmZip from 'adm-zip';
import { chromium } from 'playwright';
import { VERSION, APP_NAME } from './version.mjs';
import { initializeLocale, t } from './i18n.mjs';

const __filename = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(__filename), '..');

export async function runDoctor({ skipBrowser = false } = {}) {
  let failed = false;
  const ok = message => console.log(`[OK] ${message}`);
  const fail = message => { failed = true; console.error(`[ERROR] ${message}`); };
  console.log('===============================================');
  console.log(`${APP_NAME} v${VERSION} - ${t('doctorTitle')}`);
  console.log('===============================================');

  const nodeMajor = Number(process.versions.node.split('.')[0]);
  if (nodeMajor >= 22) ok(t('nodeOk', { version: process.versions.node }));
  else fail(t('nodeOld', { version: process.versions.node }));

  try {
    const zip = new AdmZip(); zip.addFile('doctor.txt', Buffer.from('ok'));
    if (zip.toBuffer().length > 0) ok(t('zipOk')); else fail('adm-zip returned an empty archive.');
  } catch (e) { fail(`adm-zip: ${e?.message || e}`); }

  for (const dir of ['data', 'captures', 'renders']) {
    const target = path.join(ROOT, dir);
    try { fs.mkdirSync(target, { recursive: true }); fs.accessSync(target, fs.constants.W_OK); ok(t('dirWritable', { dir })); }
    catch (e) { fail(`${dir}/: ${e?.message || e}`); }
  }

  if (!skipBrowser) {
    let browser;
    try { browser = await chromium.launch({ headless: true }); ok(t('browserOk')); }
    catch (e) { fail(`${t('browserMissing')} ${String(e?.message || e).split('\n')[0]}`); }
    finally { await browser?.close().catch(() => {}); }
  }
  console.log('===============================================');
  console.log(failed ? t('doctorFailed') : t('doctorPassed'));
  return !failed;
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  await initializeLocale();
  const ok = await runDoctor({ skipBrowser: process.argv.includes('--skip-browser') });
  process.exitCode = ok ? 0 : 1;
}
