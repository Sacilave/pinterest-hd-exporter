import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import AdmZip from 'adm-zip';
import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import { VERSION, APP_NAME } from './version.mjs';
import { t, getLocale, initializeLocale } from './i18n.mjs';
import { assessShuffleCompatibility } from './core/shuffle.mjs';
import { PINTEREST_FONT_MAP, analyzeTextFonts, getPinterestFont, normalizePinterestFontMap } from './core/fonts.mjs';
import { findPinInJson, assessPin, bestPinImage, bestPinTitle } from './core/pin.mjs';
import { createTitleOutputDir, createUniqueBatchStem } from './core/output-name.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const out = { input: null, width: 3840, height: 2160, reference: false };
  const a = [...argv];
  out.input = a.shift() || null;
  while (a.length) {
    const k = a.shift();
    if (k === '--width') out.width = Number(a.shift());
    else if (k === '--height') out.height = Number(a.shift());
    else if (k === '--reference') out.reference = true;
  }
  if (!Number.isInteger(out.width) || out.width < 64 || out.width > 16384) throw new Error(t('sizeRange'));
  if (!Number.isInteger(out.height) || out.height < 64 || out.height > 16384) throw new Error(t('sizeRange'));
  return out;
}

function normalizeText(s) {
  return s.replace(/\\u002F/gi, '/').replace(/\\\//g, '/').replace(/&amp;/g, '&');
}

async function readInputFiles(inputPath) {
  const abs = path.resolve(inputPath);
  const st = await fsp.stat(abs).catch(() => null);
  if (!st) throw new Error(`${t('inputMissing')}: ${abs}`);
  const files = [];
  const binaries = new Map();

  if (st.isFile() && abs.toLowerCase().endsWith('.zip')) {
    if (st.size > 64 * 1024 * 1024) throw new Error('Capture ZIP is larger than the 64 MiB safety limit.');
    const zip = new AdmZip(abs);
    let totalUncompressed = 0;
    for (const entry of zip.getEntries()) {
      if (entry.isDirectory) continue;
      const name = entry.entryName.replace(/\\/g, '/');
      const entrySize = Number(entry?.header?.size || 0);
      if (entrySize > 24 * 1024 * 1024) throw new Error(`Capture entry is too large: ${name}`);
      totalUncompressed += entrySize;
      if (totalUncompressed > 64 * 1024 * 1024) throw new Error('Capture ZIP exceeds the 64 MiB uncompressed safety limit.');
      if (/\.(?:json|txt|jsonl)$/i.test(name)) files.push({ name, text: entry.getData().toString('utf8') });
      else if (/^fonts\/.+\.(?:ttf|otf|woff2?|bin)$/i.test(name) && entrySize <= 6 * 1024 * 1024) binaries.set(name, entry.getData());
    }
  } else if (st.isFile()) {
    files.push({ name: path.basename(abs), text: await fsp.readFile(abs, 'utf8') });
  } else if (st.isDirectory()) {
    async function walk(dir) {
      for (const de of await fsp.readdir(dir, { withFileTypes: true })) {
        const p = path.join(dir, de.name);
        if (de.isDirectory()) await walk(p);
        else if (/\.(?:json|txt|jsonl)$/i.test(de.name)) files.push({ name: path.relative(abs, p).replace(/\\/g, '/'), text: await fsp.readFile(p, 'utf8') });
        else if (/\.(?:ttf|otf|woff2?|bin)$/i.test(de.name)) {
          const name = path.relative(abs, p).replace(/\\/g, '/');
          if (/^fonts\//i.test(name)) binaries.set(name, await fsp.readFile(p));
        }
      }
    }
    await walk(abs);
  }
  if (!files.length) throw new Error(t('noData'));
  return { abs, files, binaries };
}

function findShuffle(files) {
  const candidates = [];
  for (const f of files) {
    if (!f.name.toLowerCase().endsWith('.json')) continue;
    try {
      const j = JSON.parse(f.text);
      const rr = j?.resource_response;
      const data = rr?.data;
      if (data?.items && Array.isArray(data.items) && (rr?.endpoint_name === 'v3_get_shuffle' || data?.version || data?.effect_data)) {
        candidates.push({ file: f.name, root: j, data, score: data.items.length + (rr?.endpoint_name === 'v3_get_shuffle' ? 1000 : 0) });
      }
    } catch {}
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0] || null;
}

function findPublishedPin(files) {
  const regex = /"orig":\{"width":(\d+),"height":(\d+),"url":"([^"]+)"\}\s*\}\s*,\s*"method":"shuffles_composer"/g;
  for (const f of files) {
    const s = normalizeText(f.text);
    let m;
    while ((m = regex.exec(s))) {
      const width = Number(m[1]);
      const height = Number(m[2]);
      const url = normalizeText(m[3]);
      if (width > 0 && height > 0 && /^https:\/\//.test(url)) return { width, height, url, sourceFile: f.name };
    }
  }
  return null;
}

function readTextRenderSupport(loaded) {
  let textStyles = [];
  let manifest = [];
  let fontMap = null;
  for (const f of loaded.files) {
    if (/text_styles\.json$/i.test(f.name)) { try { const j = JSON.parse(f.text); if (Array.isArray(j)) textStyles = j; } catch {} }
    if (/fonts\/manifest\.json$/i.test(f.name)) { try { const j = JSON.parse(f.text); if (Array.isArray(j)) manifest = j; } catch {} }
    if (/font_map\.json$/i.test(f.name)) { try { const j = JSON.parse(f.text); if (j && typeof j === 'object' && !Array.isArray(j)) fontMap = j; } catch {} }
  }
  const fontAssets = [];
  for (const row of manifest) {
    const buffer = loaded.binaries?.get(row.capturePath);
    if (!buffer) continue;
    fontAssets.push({ ...row, dataBase64: buffer.toString('base64') });
  }
  return { textStyles, fontAssets, fontMap };
}

const REF_KEYS = ['736x-heic', '750x-heic', '736x', '750x', '375x', '345x', '70x'];
function pickRefMeta(item) {
  const images = item?.images || {};
  for (const k of REF_KEYS) if (images[k]?.width && images[k]?.height) return { ...images[k], key: k };
  for (const [key, v] of Object.entries(images)) if (v?.width && v?.height) return { ...v, key };
  return null;
}
function pickOriginalMeta(item) {
  return item?.images?.originals || item?.shuffle_asset?.source_images?.originals || pickRefMeta(item);
}
function logicalImageSize(item) {
  const ref = pickRefMeta(item);
  if (!ref) return null;
  let w = Number(ref.width), h = Number(ref.height);
  const bounds = item?.bitmap_mask?.mask_bounds;
  if (Array.isArray(bounds) && Array.isArray(bounds[1])) {
    w = Math.max(1, Math.trunc(w * Number(bounds[1][0] ?? 0)));
    h = Math.max(1, Math.trunc(h * Number(bounds[1][1] ?? 0)));
  }
  const a = Math.max(w / 320, h / 320);
  if (a > 1) {
    w = Math.max(1, Math.trunc(w / a));
    h = Math.max(1, Math.trunc(h / a));
  }
  return { width: w, height: h, refKey: ref.key, refWidth: ref.width, refHeight: ref.height };
}

function estimateGeometry(shuffle, width, height) {
  const k = width / 375;
  const rows = [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let imageLayers = 0, textLayers = 0, bitmapMasks = 0, unsupportedBezierMasks = 0, effects = 0, rotations = 0, upscaled = 0;
  for (let index = 0; index < shuffle.items.length; index++) {
    const item = shuffle.items[index];
    const s = item.settings || {};
    if (item.item_type === 2) { textLayers++; continue; }
    if (item.item_type !== 1 && item.item_type !== 3) continue;
    imageLayers++;
    if (item.bitmap_mask?.mask_bounds) bitmapMasks++;
    if (item.mask) unsupportedBezierMasks++;
    effects += Array.isArray(s.effects) ? s.effects.length : 0;
    const rz = Number(s.rotation?.z || 0);
    if (Math.abs(rz) > 1e-9) rotations++;
    const logical = logicalImageSize(item);
    if (!logical) continue;
    const scale = Number(s.scale ?? 1) * k;
    const dw = logical.width * scale;
    const dh = logical.height * scale;
    const px = width / 2 + Number(s.offset?.x || 0) * k;
    const py = height / 2 + Number(s.offset?.y || 0) * k;
    const c = Math.abs(Math.cos(rz)), sn = Math.abs(Math.sin(rz));
    const bw = dw * c + dh * sn;
    const bh = dw * sn + dh * c;
    minX = Math.min(minX, px - bw / 2); maxX = Math.max(maxX, px + bw / 2);
    minY = Math.min(minY, py - bh / 2); maxY = Math.max(maxY, py + bh / 2);

    const orig = pickOriginalMeta(item);
    let effectiveW = Number(orig?.width || 0), effectiveH = Number(orig?.height || 0);
    const bounds = item?.bitmap_mask?.mask_bounds;
    if (effectiveW && effectiveH && Array.isArray(bounds) && Array.isArray(bounds[1])) {
      effectiveW *= Number(bounds[1][0] ?? 0);
      effectiveH *= Number(bounds[1][1] ?? 0);
    }
    const qualityRatio = effectiveW && effectiveH && dw > 0 && dh > 0 ? Math.min(effectiveW / dw, effectiveH / dh) : null;
    if (qualityRatio !== null && qualityRatio < 1) upscaled++;
    rows.push({ index, id: item.id, logical, display: { width: dw, height: dh, centerX: px, centerY: py }, qualityRatio, original: orig ? { width: orig.width, height: orig.height, url: orig.url } : null });
  }
  const coverage = Number.isFinite(minX) ? {
    minX, minY, maxX, maxY,
    width: maxX - minX, height: maxY - minY,
    widthPercent: (maxX - minX) / width * 100,
    heightPercent: (maxY - minY) / height * 100
  } : null;
  return { canvas: { width, height, coordinateScale: k }, counts: { totalItems: shuffle.items.length, imageLayers, textLayers, bitmapMasks, unsupportedBezierMasks, effects, rotations, upscaled }, coverage, items: rows };
}

function assertPinterestAssetUrl(raw) {
  const u = new URL(String(raw));
  if (u.protocol !== 'https:' || !(u.hostname === 'pinimg.com' || u.hostname.endsWith('.pinimg.com'))) {
    throw new Error(`Blocked non-Pinterest asset URL: ${u.hostname}`);
  }
  return u.href;
}

function compactNetworkError(error) {
  if (!error) return 'unknown network error';
  const parts = [error.message || String(error)];
  const cause = error.cause;
  if (cause?.code) parts.push(cause.code);
  else if (cause?.message && cause.message !== error.message) parts.push(cause.message);
  return parts.filter(Boolean).join(' | ');
}

async function fetchPinterestAssetWithChromium(url) {
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      extraHTTPHeaders: {
        'Referer': 'https://www.pinterest.com/',
        'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8'
      }
    });
    const page = await context.newPage();
    const response = await page.goto(url, { waitUntil: 'commit', timeout: 30_000 });
    if (!response) throw new Error(`No response for ${url}`);
    if (!response.ok()) throw new Error(`HTTP ${response.status()} for ${url}`);
    const buffer = await response.body();
    if (!buffer?.length) throw new Error(`Empty response body for ${url}`);
    const headers = await response.allHeaders().catch(() => ({}));
    return { buffer, contentType: headers['content-type'] || '', url, transport: 'chromium' };
  } finally {
    await browser?.close().catch(() => {});
  }
}

async function fetchPinterestAssetWithNode(url) {
  let lastError = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(15_000),
        headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://www.pinterest.com/', 'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8' }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return { buffer: Buffer.from(await res.arrayBuffer()), contentType: res.headers.get('content-type') || '', url, transport: 'node-fetch' };
    } catch (e) {
      lastError = e;
      if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 500 * attempt));
    }
  }
  throw lastError || new Error(`Failed to download ${url}`);
}

async function fetchPinterestAsset(rawUrl, { preferBrowser = false } = {}) {
  const url = assertPinterestAssetUrl(rawUrl);
  const errors = [];
  const attempts = preferBrowser
    ? [['chromium', fetchPinterestAssetWithChromium], ['node-fetch', fetchPinterestAssetWithNode]]
    : [['node-fetch', fetchPinterestAssetWithNode], ['chromium', fetchPinterestAssetWithChromium]];
  for (const [name, fn] of attempts) {
    try {
      return await fn(url);
    } catch (e) {
      errors.push(`${name}: ${compactNetworkError(e)}`);
    }
  }
  throw new Error(`Failed to download Pinterest asset. ${errors.join(' ; ')}`);
}

function extensionForAsset(contentType, url) {
  const ct = String(contentType || '').toLowerCase();
  if (ct.includes('png')) return '.png';
  if (ct.includes('webp')) return '.webp';
  if (ct.includes('gif')) return '.gif';
  if (ct.includes('avif')) return '.avif';
  const ext = path.extname(new URL(url).pathname).toLowerCase();
  return ['.jpg','.jpeg','.png','.webp','.gif','.avif'].includes(ext) ? ext : '.jpg';
}

async function renderWithBrowser({ shuffle, width, height, sourceMode, outputPath, publishedUrl = null, compare = false, textStyles = [], fontAssets = [], fontMapOverride = null }) {
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
  } catch (e) {
    const message = e?.message || String(e);
    if (/Executable doesn't exist|browserType\.launch/i.test(message)) {
      throw new Error(t('browserMissing'));
    }
    throw e;
  }
  try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

  const nodeAssetCache = new Map();
  await page.exposeFunction('pinrawNodeFetch', async (url) => {
    if (nodeAssetCache.has(url)) return nodeAssetCache.get(url);
    let lastError = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch(url, {
          signal: AbortSignal.timeout(30_000),
          headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://www.pinterest.com/', 'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8' }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
        const ab = await res.arrayBuffer();
        const ct = res.headers.get('content-type') || 'application/octet-stream';
        const value = { base64: Buffer.from(ab).toString('base64'), contentType: ct };
        nodeAssetCache.set(url, value);
        return value;
      } catch (e) {
        lastError = e;
        if (attempt < 3) await new Promise(resolve => setTimeout(resolve, 500 * attempt));
      }
    }
    throw lastError || new Error(`Failed to download ${url}`);
  });
  await page.exposeFunction('pinrawProgress', msg => console.log(msg));

  // Use a pinterest.com origin when possible. Pinterest's own Collage renderer fetches
  // i.pinimg.com assets cross-origin from this origin, so this maximizes CORS parity.
  try {
    await page.goto('https://www.pinterest.com/robots.txt', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.evaluate(() => { document.documentElement.innerHTML = '<head><meta charset=\"utf-8\"><title>PinRaw Renderer</title></head><body style=\"margin:0;background:#222\"></body>'; });
  } catch {
    await page.setContent('<!doctype html><meta charset="utf-8"><title>PinRaw Renderer</title><body style="margin:0;background:#222"></body>');
  }

  const effectiveFontMap = normalizePinterestFontMap(fontMapOverride);

  const result = await page.evaluate(async ({ shuffle, width, height, sourceMode, publishedUrl, compare, fontMap, textStyles, fontAssets }) => {
    const warnings = [];
    const refKeys = ['736x-heic', '750x-heic', '736x', '750x', '375x', '345x', '70x'];
    function assertPinterestAssetUrl(raw) {
      const u = new URL(String(raw));
      if (u.protocol !== 'https:' || !(u.hostname === 'pinimg.com' || u.hostname.endsWith('.pinimg.com'))) {
        throw new Error(`Blocked non-Pinterest asset URL: ${u.hostname}`);
      }
      return u.href;
    }
    async function blobForUrl(url) {
      url = assertPinterestAssetUrl(url);
      try {
        const r = await fetch(url, { mode: 'cors', credentials: 'omit' });
        if (r.ok) return await r.blob();
      } catch {}
      const x = await window.pinrawNodeFetch(url);
      const bin = atob(x.base64); const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return new Blob([u8], { type: x.contentType || 'application/octet-stream' });
    }
    async function bitmapFromUrl(url) { return createImageBitmap(await blobForUrl(url), { colorSpaceConversion: 'none' }); }
    async function bitmapFromBase64Png(b64) {
      const bin = atob(b64); const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return createImageBitmap(new Blob([u8], { type: 'image/png' }));
    }
    function pickRef(item) {
      const images = item.images || {};
      for (const k of refKeys) if (images[k]?.url) return { ...images[k], key: k };
      for (const [key, v] of Object.entries(images)) if (v?.url) return { ...v, key };
      return null;
    }
    function pickSource(item) {
      const ref = pickRef(item);
      if (sourceMode === 'reference') return ref?.url || item.images?.originals?.url || null;
      return item.images?.originals?.url || item.shuffle_asset?.source_images?.originals?.url || ref?.url || null;
    }
    function logicalSize(item) {
      const ref = pickRef(item); if (!ref) return null;
      let w = ref.width, h = ref.height;
      const b = item.bitmap_mask?.mask_bounds;
      if (b?.[1]) { w = Math.max(1, Math.trunc(w * b[1][0])); h = Math.max(1, Math.trunc(h * b[1][1])); }
      const a = Math.max(w / 320, h / 320);
      if (a > 1) { w = Math.max(1, Math.trunc(w / a)); h = Math.max(1, Math.trunc(h / a)); }
      return { width: w, height: h };
    }
    async function isAllBlack(bitmap) {
      const c = document.createElement('canvas'); c.width = bitmap.width; c.height = bitmap.height;
      const x = c.getContext('2d'); x.drawImage(bitmap, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      for (let i = 0; i < d.length; i += 4) if (d[i] !== 0 || d[i+1] !== 0 || d[i+2] !== 0) return false;
      return true;
    }
    async function normalizeBlackMask(bitmap) {
      const c = document.createElement('canvas'); c.width = bitmap.width; c.height = bitmap.height;
      const x = c.getContext('2d'); x.globalAlpha = 0.01; x.drawImage(bitmap, 0, 0);
      const im = x.getImageData(0, 0, c.width, c.height); const d = im.data;
      for (let i = 0; i < d.length; i += 4) d[i+3] = (d[i] + d[i+1] + d[i+2]) / 3;
      x.putImageData(im, 0, 0); return createImageBitmap(c);
    }
    async function applyBitmapMask(src, bm) {
      const b = bm?.mask_bounds;
      if (!b?.[0] || !b?.[1]) return src;
      let mask = null;
      if (bm.mask_image) mask = await bitmapFromBase64Png(bm.mask_image);
      else if (bm.mask_images?.originals?.url) mask = await bitmapFromUrl(bm.mask_images.originals.url);
      if (!mask) return src;
      const ox = Number(b[0][0] || 0), oy = Number(b[0][1] || 0), sw = Number(b[1][0] || 0), sh = Number(b[1][1] || 0);
      const cw = Math.max(1, Math.trunc(src.width * sw)); const ch = Math.max(1, Math.trunc(src.height * sh));
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      x.drawImage(src, -src.width * ox, -src.height * oy, src.width, src.height);
      x.globalCompositeOperation = 'destination-in';
      if (await isAllBlack(mask)) mask = await normalizeBlackMask(mask);
      x.drawImage(mask, 0, 0, cw, ch);
      return createImageBitmap(c, { colorSpaceConversion: 'none' });
    }
    const fontDiagnostics = [];
    const styleHintsByItem = new Map((textStyles || []).map(x => [String(x.itemId || ''), x]));
    const fontAssetsByItem = new Map((fontAssets || []).map(x => [String(x.itemId || ''), x]));
    const loadedFonts = new Map();
    function decodeBase64Bytes(base64) {
      const bin = atob(base64); const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return u8;
    }
    function quoteFamily(name) { return `"${String(name || 'Helvetica').replace(/["\\]/g, '')}"`; }
    function faceLoaded(family) {
      return [...document.fonts].some(face => (face.family === family || face.family === `"${family}"`) && face.status === 'loaded');
    }
    async function loadFont(item) {
      const id = Number(item?.text?.font_type ?? 0);
      const base = fontMap[id] || fontMap[0] || { family: 'Helvetica', fontFile: null, source: 'system' };
      const family = String(base.family || 'Helvetica');
      // Pinterest's own current renderer only derives boldness from the family name.
      const pinterestWeight = /bold/i.test(family) ? '700' : '400';
      const captured = fontAssetsByItem.get(String(item?.id || '')) || null;
      const hint = styleHintsByItem.get(String(item?.id || '')) || null;
      const key = `${item?.id || id}:${family}:${base.fontFile || ''}`;
      const renderFamily = `PHD_${String(item?.id || id).replace(/[^a-z0-9_-]+/ig,'_')}`;
      const diag = {
        itemId: item?.id || null,
        id,
        expectedFamily: family,
        fontFile: base.fontFile || null,
        weight: pinterestWeight,
        style: 'normal',
        mapSource: base.source || 'static-font-map',
        observedComputedFamily: hint?.family || null,
        pinterestCanvasFont: hint?.pinterestCanvasFont || null,
        observedStyleSource: hint?.source || null,
        source: null,
        status: null,
        url: null,
        renderFamily,
        rendererModel: 'pinterest-web-text-model'
      };
      if (loadedFonts.has(key)) {
        const cached = loadedFonts.get(key);
        fontDiagnostics.push({ ...diag, source: cached.source, status: cached.status, url: cached.url, reused: true, renderStrategy: cached.diag?.renderStrategy || null });
        return cached;
      }
      try {
        let bytes = null;
        // Prefer a browser-captured font only when it is a strong match for the exact
        // expected Pinterest font file. This avoids unrelated editor fonts.
        const capturedMatches = captured?.dataBase64 && (!base.fontFile ||
          String(captured.fileName || '').toLowerCase() === String(base.fontFile || '').toLowerCase() ||
          String(captured.url || '').toLowerCase().endsWith('/' + String(base.fontFile || '').toLowerCase()));
        if (capturedMatches) {
          bytes = decodeBase64Bytes(captured.dataBase64);
          diag.source = 'captured-pinterest-font-bytes';
          diag.url = captured.url || null;
        } else if (base.fontFile) {
          const url = `https://s.pinimg.com/story_pins/fonts/${base.fontFile}`;
          const blob = await blobForUrl(url);
          bytes = new Uint8Array(await blob.arrayBuffer());
          diag.source = base.source === 'captured-runtime-font-map' ? 'runtime-map-pinterest-font-bytes' : 'static-pinterest-font-bytes';
          diag.url = url;
        } else if (captured?.dataBase64) {
          bytes = decodeBase64Bytes(captured.dataBase64);
          diag.source = 'captured-pinterest-font-bytes';
          diag.url = captured.url || null;
        }
        if (bytes?.byteLength) {
          // Binary-source FontFace avoids a second network request, Blob URL/CORS
          // behavior, and ambiguous system-font family collisions.
          const isolated = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
          const ff = new FontFace(renderFamily, isolated);
          await ff.load();
          document.fonts.add(ff);
          await document.fonts.load(`${pinterestWeight} 64px ${quoteFamily(renderFamily)}`, String(item?.text?.text || 'Hg@01'));
          await document.fonts.ready;
          if (ff.status !== 'loaded' || !faceLoaded(renderFamily)) throw new Error(`FontFace status=${ff.status}; internal family was not loaded`);
          diag.status = 'loaded-binary';
          fontDiagnostics.push(diag);
          const value = { family: renderFamily, weight: pinterestWeight, style: 'normal', source: diag.source, status: diag.status, url: diag.url, diag };
          loadedFonts.set(key, value);
          return value;
        }
        diag.status = 'system-font'; diag.source = 'system';
        fontDiagnostics.push(diag);
        warnings.push(`Text item ${item?.id || ''}: Pinterest font_type ${id} has no usable font bytes; exact font cannot be guaranteed.`);
        const value = { family, weight: pinterestWeight, style: 'normal', source: diag.source, status: diag.status, url: null, diag };
        loadedFonts.set(key, value);
        return value;
      } catch (e) {
        diag.status = 'fallback'; diag.error = e?.message || String(e);
        fontDiagnostics.push(diag);
        warnings.push(`Text item ${item?.id || ''}: exact Pinterest font ${family} failed to load (${diag.error}).`);
        const value = { family, weight: pinterestWeight, style: 'normal', source: diag.source || 'fallback', status: diag.status, url: diag.url, diag };
        loadedFonts.set(key, value);
        return value;
      }
    }
    function measurePinterest(text, font) {
      const c = document.createElement('canvas').getContext('2d');
      c.font = font;
      const m = c.measureText(text);
      const height = (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent) || (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) || 0;
      return { width: m.width, height };
    }
    function splitLongPinterest(token, font, scale) {
      const maxWidth = 300 * scale;
      const out = []; let current = '';
      for (const ch of token) {
        const next = `${current}${ch}`;
        if (measurePinterest(next, font).width > maxWidth) {
          out.push(current); current = ch;
        } else current = next;
      }
      out.push(current);
      return out;
    }
    function wrapPinterest(text, font, scale) {
      const maxWidth = 300 * scale;
      const lines = []; let current = '';
      for (const token of [...String(text || '').matchAll(/(\r?\n|[^\S\n\r]+|\S+)/g)].map(m => m[0])) {
        if (token === '\n' || token === '\r\n') { lines.push(current); current = ''; continue; }
        const next = current + token;
        if (measurePinterest(next, font).width <= maxWidth) current = next;
        else {
          if (current) lines.push(current);
          current = token;
          if (measurePinterest(current, font).width > maxWidth) {
            const split = splitLongPinterest(token, font, scale);
            if (split.length > 0) { lines.push(...split.slice(0, -1)); current = split.at(-1) || ''; }
          }
        }
      }
      lines.push(current);
      return lines;
    }
    function connectBackground(ctx, previous, current, radius, side) {
      const a = side === 'left' ? previous.left : previous.right;
      const b = side === 'left' ? current.left : current.right;
      const delta = a - b;
      if (delta === 0) {
        ctx.beginPath(); ctx.moveTo(a, previous.bottom - radius); ctx.lineTo(a, previous.bottom + radius);
        ctx.lineTo(a + (side === 'left' ? radius : -radius), previous.bottom); ctx.closePath(); ctx.fill(); return;
      }
      const forward = delta < 0, distance = Math.abs(delta), r = distance >= 2 * radius ? radius : distance / 2, d = 2 * r;
      let x = a, y = previous.bottom - radius;
      ctx.beginPath(); ctx.moveTo(x, y); y += radius - r; ctx.lineTo(x, y);
      const x1 = forward ? a : a - d, x2 = forward ? a + d : a, y1 = previous.bottom - d, y2 = previous.bottom;
      const start = 180 * Number(forward), sweep = forward ? -90 : 90;
      ctx.ellipse((x1+x2)/2,(y1+y2)/2,(x2-x1)/2,(y2-y1)/2,0,start*Math.PI/180,(start+sweep)*Math.PI/180,sweep<0);
      const sign = forward ? 1 : -1;
      x = a + sign * (side === 'left' ? r : -r) + sign * (distance - d); y = previous.bottom; ctx.lineTo(x,y);
      const z1 = forward ? b-d : b, z2 = forward ? b : b+d, top = current.top, bottom = current.top+d, sweep2 = forward ? 90 : -90;
      ctx.ellipse((z1+z2)/2,(top+bottom)/2,(z2-z1)/2,(bottom-top)/2,0,270*Math.PI/180,(270+sweep2)*Math.PI/180,sweep2<0);
      x = b; y = current.top + r + (radius-r); ctx.lineTo(x,y); x += side === 'left' ? radius : -radius; y -= radius; ctx.lineTo(x,y); x += forward ? -distance : distance; ctx.lineTo(x,y); ctx.closePath(); ctx.fill();
    }
    async function renderTextCanvasAtScale(item, fm, rasterScale) {
      const t = item.text || {};
      const fontSize = Number(t.font_size ?? 16);
      // Mirror Pinterest's current renderer: normal style, 700 only when the mapped
      // family name contains "Bold". Italic font files are separate families.
      const font = `${fm.weight} ${fontSize * rasterScale}px ${quoteFamily(fm.family)}`;
      const lines = wrapPinterest(String(t.text || ''), font, rasterScale);
      const metrics = lines.map(line => measurePinterest(line, font));
      const padding = 10 * rasterScale, totalPadding = 2 * padding;
      const reduced = metrics.reduce((acc, m) => ({ canvasWidth: Math.max(acc.canvasWidth, m.width), lineHeight: Math.max(acc.lineHeight, m.height) }), { canvasWidth: 0, lineHeight: 0 });
      const lineHeight = Math.max(1, reduced.lineHeight);
      const c = document.createElement('canvas');
      c.height = Math.max(1, Math.trunc(lines.length * lineHeight));
      c.width = Math.max(1, Math.trunc(reduced.canvasWidth + totalPadding));
      const x = c.getContext('2d');
      x.textBaseline = 'ideographic';
      const align = Number(t.alignment ?? 0); const center = c.width / 2;
      const color = typeof t.color_hex === 'string' ? t.color_hex : '#000000';
      const bg = t.background_color_hex || null; const radius = Math.min(lineHeight / 2, padding);
      let previousBox = null;
      lines.forEach((line, index) => {
        const width = metrics[index]?.width || 0, boxWidth = width + totalPadding;
        let left = 0, textX = padding;
        if (align === 1) { x.textAlign = 'center'; left = center - boxWidth/2; textX = center; }
        else if (align === 2) { x.textAlign = 'right'; left = c.width - boxWidth; textX = c.width - padding; }
        else { x.textAlign = 'left'; left = 0; textX = padding; }
        const nonEmpty = line.trim().length > 0 && width > 0;
        if (bg && nonEmpty) {
          const box = { left, top: lineHeight*index, right: left+boxWidth, bottom: lineHeight*(index+1) };
          x.fillStyle = bg;
          const rr = Math.max(0, Math.min(radius, Math.min(boxWidth,lineHeight)/2));
          x.beginPath(); x.moveTo(box.left+rr,box.top); x.lineTo(box.right-rr,box.top); x.quadraticCurveTo(box.right,box.top,box.right,box.top+rr); x.lineTo(box.right,box.bottom-rr); x.quadraticCurveTo(box.right,box.bottom,box.right-rr,box.bottom); x.lineTo(box.left+rr,box.bottom); x.quadraticCurveTo(box.left,box.bottom,box.left,box.bottom-rr); x.lineTo(box.left,box.top+rr); x.quadraticCurveTo(box.left,box.top,box.left+rr,box.top); x.closePath(); x.fill();
          if (previousBox) { connectBackground(x, previousBox, box, radius, 'left'); connectBackground(x, previousBox, box, radius, 'right'); }
          previousBox = box;
        } else previousBox = null;
        x.fillStyle = color; x.font = font; x.fillText(line, textX, lineHeight*(index+1));
      });
      return { canvas: c, bitmap: await createImageBitmap(c), logicalWidth: c.width / rasterScale, logicalHeight: c.height / rasterScale, font };
    }
    async function compareWithPinterestRaster(candidateCanvas, hint) {
      if (!hint?.pinterestRasterBase64 || !hint?.pinterestRasterWidth || !hint?.pinterestRasterHeight) return null;
      const expected = await bitmapFromBase64Png(hint.pinterestRasterBase64);
      if (candidateCanvas.width !== expected.width || candidateCanvas.height !== expected.height) {
        return { exactSize: false, candidateWidth: candidateCanvas.width, candidateHeight: candidateCanvas.height, expectedWidth: expected.width, expectedHeight: expected.height, mae: null, expected };
      }
      const ec = document.createElement('canvas'); ec.width = expected.width; ec.height = expected.height;
      const ex = ec.getContext('2d'); ex.drawImage(expected, 0, 0);
      const a = candidateCanvas.getContext('2d').getImageData(0,0,candidateCanvas.width,candidateCanvas.height).data;
      const b = ex.getImageData(0,0,ec.width,ec.height).data;
      let sum = 0;
      for (let i=0;i<a.length;i++) sum += Math.abs(a[i]-b[i]);
      return { exactSize: true, mae: sum / Math.max(1,a.length), expected };
    }
    async function textBitmap(item, k) {
      const t = item.text || {}; const s = item.settings || {}; const itemScale = Number(s.scale ?? 1);
      const fm = await loadFont(item);
      const hint = styleHintsByItem.get(String(item?.id || '')) || null;
      const pinterestRasterScale = Number(hint?.pinterestRasterScale) > 0 ? Number(hint.pinterestRasterScale) : 3 * itemScale;
      const finalRasterScale = itemScale * k;
      const targetRasterScale = sourceMode === 'reference' ? pinterestRasterScale : Math.max(pinterestRasterScale, finalRasterScale);

      // First reproduce Pinterest at the exact native text-raster scale and compare
      // pixel-for-pixel with the bitmap captured from Remix. This is the actual proof
      // that the requested font is being used; FontFaceSet.check() alone is not enough.
      if (hint?.pinterestRasterBase64) {
        try {
          const nativeCandidate = await renderTextCanvasAtScale(item, fm, pinterestRasterScale);
          const verify = await compareWithPinterestRaster(nativeCandidate.canvas, hint);
          if (fm.diag) {
            fm.diag.pinterestCanvasFont = hint.pinterestCanvasFont || null;
            fm.diag.nativeRasterComparison = verify ? { ...verify, expected: undefined } : null;
          }
          if (verify?.exactSize && Number.isFinite(verify.mae) && verify.mae <= 2.0 && fm.status.startsWith('loaded')) {
            if (fm.diag) fm.diag.renderStrategy = 'verified-highres-font';
            if (targetRasterScale === pinterestRasterScale) return nativeCandidate;
            return renderTextCanvasAtScale(item, fm, targetRasterScale);
          }
          // If our re-render does not match Pinterest's own text bitmap, never silently
          // accept a default/fallback font. Use Pinterest's captured text layer itself.
          if (verify?.expected) {
            if (fm.diag) fm.diag.renderStrategy = 'captured-pinterest-raster';
            warnings.push(`Text item ${item?.id || ''}: high-resolution font reconstruction did not match Pinterest's native text raster; using the exact Pinterest-rendered text bitmap.`);
            return {
              bitmap: verify.expected,
              logicalWidth: Number(hint.pinterestRasterWidth) / pinterestRasterScale,
              logicalHeight: Number(hint.pinterestRasterHeight) / pinterestRasterScale,
              font: hint.pinterestCanvasFont || null
            };
          }
        } catch (e) {
          warnings.push(`Text item ${item?.id || ''}: Pinterest text-raster verification failed (${e?.message || e}).`);
        }
      }
      if (fm.diag) fm.diag.renderStrategy = fm.status.startsWith('loaded') ? 'unverified-highres-font' : 'fallback-font';
      return renderTextCanvasAtScale(item, fm, targetRasterScale);
    }


    const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height; canvas.id = 'output'; document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d', { alpha: false }); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.fillStyle = shuffle.effect_data?.backgroundColor || '#E5E5E5'; ctx.fillRect(0,0,width,height);
    const k = width / 375;

    for (let index = 0; index < shuffle.items.length; index++) {
      const item = shuffle.items[index]; const s = item.settings || {};
      await window.pinrawProgress(`[RENDER ${sourceMode}] ${String(index+1).padStart(2,'0')}/${shuffle.items.length} item ${item.id || ''}`);
      if (s.is_hidden) continue;
      const posX = width/2 + Number(s.offset?.x || 0) * k; const posY = height/2 + Number(s.offset?.y || 0) * k;
      const alpha = Number(s.alpha ?? 1); const rz = Number(s.rotation?.z || 0);
      if (Array.isArray(s.effects) && s.effects.length) warnings.push(`Item ${index} has ${s.effects.length} effect(s); v1.0 does not reproduce effects yet.`);
      try {
        if (item.item_type === 1 || item.item_type === 3) {
          const url = pickSource(item); const logical = logicalSize(item); if (!url || !logical) { warnings.push(`Item ${index}: missing usable image.`); continue; }
          let src = await bitmapFromUrl(url); if (item.bitmap_mask?.mask_bounds) src = await applyBitmapMask(src, item.bitmap_mask); else if (item.mask) warnings.push(`Item ${index}: Bezier mask present; v1.0 currently uses source without Bezier mask.`);
          const ds = Number(s.scale ?? 1) * k; const dw = logical.width * ds; const dh = logical.height * ds;
          ctx.save(); ctx.globalAlpha = alpha; ctx.translate(posX, posY); ctx.rotate(-rz);
          const rx = Number(s.rotation?.x || 0), ry = Number(s.rotation?.y || 0); if (Math.abs(ry - Math.PI) < 1e-5) ctx.scale(-1, 1); if (Math.abs(rx - Math.PI) < 1e-5) ctx.scale(1, -1);
          ctx.drawImage(src, -dw/2, -dh/2, dw, dh); ctx.restore();
        } else if (item.item_type === 2 && item.text?.text) {
          const tb = await textBitmap(item, k); const ds = Number(s.scale ?? 1) * k;
          const dw = tb.logicalWidth * ds, dh = tb.logicalHeight * ds;
          ctx.save(); ctx.globalAlpha = alpha; ctx.translate(posX, posY); ctx.rotate(-rz); ctx.drawImage(tb.bitmap, -dw/2, -dh/2, dw, dh); ctx.restore();
        }
      } catch (e) { warnings.push(`Item ${index} failed: ${e?.message || e}`); }
    }

    const outputData = canvas.toDataURL('image/png');
    let comparison = null; let publishedData = null; let diffData = null;
    if (compare && publishedUrl) {
      try {
        const pub = await bitmapFromUrl(publishedUrl); const pc = document.createElement('canvas'); pc.width = width; pc.height = height; const pctx = pc.getContext('2d'); pctx.drawImage(pub,0,0,width,height);
        publishedData = pc.toDataURL('image/png');
        const a = ctx.getImageData(0,0,width,height).data, b = pctx.getImageData(0,0,width,height).data; let sae=0,sse=0,within8=0,pixels=width*height;
        const dc=document.createElement('canvas'); dc.width=width; dc.height=height; const dx=dc.getContext('2d'); const di=dx.createImageData(width,height); const dd=di.data;
        for(let i=0;i<a.length;i+=4){let sum=0; for(let c=0;c<3;c++){const d=Math.abs(a[i+c]-b[i+c]); sae+=d; sse+=d*d; sum=Math.max(sum,d); dd[i+c]=Math.min(255,d*4);} if(sum<=8) within8++; dd[i+3]=255;}
        dx.putImageData(di,0,0); diffData=dc.toDataURL('image/png'); comparison={meanAbsoluteError:sae/(pixels*3),rmse:Math.sqrt(sse/(pixels*3)),pixelsWithin8:within8/pixels*100};
      } catch(e){ warnings.push(`Published-reference comparison failed: ${e?.message || e}`); }
    }
    return { outputData, warnings, comparison, publishedData, diffData, fontDiagnostics };
  }, { shuffle, width, height, sourceMode, publishedUrl, compare, fontMap: effectiveFontMap, textStyles, fontAssets });

  function writeDataUrl(dataUrl, file) {
    if (!dataUrl) return; const comma = dataUrl.indexOf(','); fs.writeFileSync(file, Buffer.from(dataUrl.slice(comma+1), 'base64'));
  }
  writeDataUrl(result.outputData, outputPath);
  if (result.publishedData) writeDataUrl(result.publishedData, path.join(path.dirname(outputPath), 'PUBLISHED_REFERENCE.png'));
  if (result.diffData) writeDataUrl(result.diffData, path.join(path.dirname(outputPath), 'DIFF_REFERENCE_x4.png'));
  return { warnings: result.warnings, comparison: result.comparison, fontDiagnostics: result.fontDiagnostics || [] };
  } finally {
    await browser?.close().catch(() => {});
  }
}


function croppedOriginalSize(item) {
  const orig = pickOriginalMeta(item);
  if (!orig?.width || !orig?.height) return null;
  let w = Number(orig.width), h = Number(orig.height);
  const bounds = item?.bitmap_mask?.mask_bounds;
  if (Array.isArray(bounds) && Array.isArray(bounds[1])) {
    w *= Number(bounds[1][0] ?? 0);
    h *= Number(bounds[1][1] ?? 0);
  }
  return { width: Math.max(1, w), height: Math.max(1, h) };
}

export function deriveMaxNativeRenderSize(shuffle, published = null) {
  const fallback = published?.width && published?.height
    ? { width: Number(published.width), height: Number(published.height) }
    : { width: 3840, height: 2160 };
  if (!shuffle?.items?.length) return fallback;
  const ratio = published?.width && published?.height ? Number(published.height) / Number(published.width) : (fallback.height / fallback.width);
  let widthLimit = Infinity;
  let imageLayers = 0;
  for (const item of shuffle.items) {
    if (!(item?.item_type === 1 || item?.item_type === 3)) continue;
    const logical = logicalImageSize(item);
    const original = croppedOriginalSize(item);
    const scale = Number(item?.settings?.scale ?? 1);
    if (!logical || !original || !scale || logical.width <= 0 || logical.height <= 0) continue;
    imageLayers++;
    const maxByW = original.width * 375 / (logical.width * scale);
    const maxByH = original.height * 375 / (logical.height * scale);
    widthLimit = Math.min(widthLimit, maxByW, maxByH);
  }
  if (!imageLayers || !Number.isFinite(widthLimit) || widthLimit < 64) return fallback;
  let width = Math.max(64, Math.floor(widthLimit));
  let height = Math.max(64, Math.round(width * ratio));
  if (height > 16384) {
    const scale = 16384 / height;
    height = 16384;
    width = Math.max(64, Math.floor(width * scale));
  }
  if (width > 16384) {
    const scale = 16384 / width;
    width = 16384;
    height = Math.max(64, Math.round(height * scale));
  }
  width = Math.max(64, width - (width % 2));
  height = Math.max(64, height - (height % 2));
  return { width, height };
}

export async function exportImagePin({
  pin,
  title = null,
  inputLabel = 'live Pinterest Pin',
  outputRoot = null,
  batchFlat = false,
  requestedTarget = null,
  flatCollageFallback = false
}) {
  const assessment = assessPin(pin);
  if (assessment.status !== 'supported' || !assessment.image) throw new Error(t('unsupportedPin'));
  const image = assessment.image;
  const asset = await fetchPinterestAsset(image.url, { preferBrowser: true });
  const baseOutput = outputRoot ? path.resolve(outputRoot) : path.join(ROOT, 'renders');
  const fallbackTitle = flatCollageFallback || assessment.kind === 'flat-collage' ? 'Pinterest Collage' : 'Pinterest Image';
  const resolvedTitle = title || bestPinTitle(pin, null) || fallbackTitle;
  const ext = extensionForAsset(asset.contentType, asset.url);
  const location = batchFlat
    ? await createUniqueBatchStem(baseOutput, resolvedTitle, fallbackTitle)
    : await createTitleOutputDir(baseOutput, resolvedTitle, fallbackTitle);
  const { outDir, stem } = location;
  const reportDir = batchFlat ? location.reportDir : outDir;
  const outFile = `${stem}${ext}`;
  const outPath = path.join(outDir, outFile);
  await fsp.writeFile(outPath, asset.buffer);

  const warnings = [];
  if (flatCollageFallback || assessment.kind === 'flat-collage') warnings.push(t('flatCollageNoLayers'));
  if (requestedTarget && (Number(requestedTarget.width) !== Number(image.width) || Number(requestedTarget.height) !== Number(image.height))) warnings.push(t('staticImageNativeSize'));
  const report = {
    generatedAt: new Date().toISOString(),
    input: inputLabel,
    mode: flatCollageFallback || assessment.kind === 'flat-collage' ? 'flat-collage-fallback' : 'static-image-direct',
    pin: { id: pin.id || null, title: resolvedTitle, method: pin.method || null },
    source: { width: Number(image.width), height: Number(image.height), url: image.url, key: image.key || null, contentType: asset.contentType, transport: asset.transport || null },
    requestedTarget,
    output: { file: outFile, width: Number(image.width), height: Number(image.height), resized: false },
    warnings
  };
  await fsp.writeFile(path.join(reportDir, 'render_report.json'), JSON.stringify(report, null, 2), 'utf8');
  await fsp.writeFile(path.join(reportDir, 'README_RESULT.txt'),
`Pinterest HD Exporter v${VERSION} direct image result\r\n` +
`Pinterest HD Exporter v${VERSION} 单图高清导出结果\r\n\r\n` +
`Output / 输出: ${outFile}\r\n` +
`Mode / 模式: ${report.mode}\r\n` +
`Source / Pinterest 最高可用源图: ${image.width}x${image.height}\r\n\r\n` +
`This mode does not invent Collage layers or AI-upscale the image. It saves the highest-resolution static image Pinterest currently exposes for this Pin.\r\n` +
`此模式不会虚构拼贴图层，也不会做 AI 放大；它会保存 Pinterest 当前为该 Pin 暴露的最高分辨率静态图片。\r\n`, 'utf8');

  console.log(`[OK] ${t('directImageSaved', { width: image.width, height: image.height })}`);
  console.log(`${t('output')}: ${outPath}`);
  for (const warning of warnings) console.log(`[WARN] ${warning}`);
  return { outDir, reportDir, hqPath: outPath, report, warnings, comparison: null };
}

export async function renderShuffle({
  shuffle,
  title = null,
  published = null,
  width = null,
  height = null,
  reference = false,
  inputLabel = 'live Pinterest capture',
  outputRoot = null,
  batchFlat = false,
  textStyles = [],
  fontAssets = [],
  fontMap = null
}) {
  if (!shuffle?.items || !Array.isArray(shuffle.items)) throw new Error(t('noShuffle'));
  const compatibility = assessShuffleCompatibility(shuffle);
  if (compatibility.status === 'unsupported') throw new Error(t('unsupportedNoImage'));
  if (compatibility.singleImageLayer) console.log(`[INFO] ${t('singleLayerCollage')}`);
  if (compatibility.status === 'partial') console.log(`[WARN] ${t('partialSupport')}`);
  else console.log(`[OK] ${t('supported')}`);
  if (!Number.isInteger(width) || !Number.isInteger(height)) { const auto = deriveMaxNativeRenderSize(shuffle, published); width = auto.width; height = auto.height; }
  if (!Number.isInteger(width) || width < 64 || width > 16384) throw new Error(t('sizeRange'));
  if (!Number.isInteger(height) || height < 64 || height > 16384) throw new Error(t('sizeRange'));

  console.log(`[OK] ${t('detectedDetails', { id: shuffle.id || 'unknown', items: shuffle.items.length })} | version ${shuffle.version || 'unknown'}`);
  if (published) console.log(`[OK] ${t('publishedPin')}: ${published.width} x ${published.height}`);

  const baseOutput = outputRoot ? path.resolve(outputRoot) : path.join(ROOT, 'renders');
  const resolvedTitle = title || 'Pinterest Collage';
  const location = batchFlat
    ? await createUniqueBatchStem(baseOutput, resolvedTitle, 'Pinterest Collage')
    : await createTitleOutputDir(baseOutput, resolvedTitle, 'Pinterest Collage');
  const { outDir, stem } = location;
  const reportDir = batchFlat ? location.reportDir : outDir;

  const analysis = {
    generatedAt: new Date().toISOString(),
    input: inputLabel,
    pinTitle: resolvedTitle,
    shuffle: {
      id: shuffle.id,
      version: shuffle.version,
      sourceAppTypeDetailed: shuffle.source_app_type_detailed,
      backgroundColor: shuffle.effect_data?.backgroundColor || null
    },
    publishedPin: published,
    compatibility,
    locale: getLocale(),
    textFonts: analyzeTextFonts(shuffle, fontMap),
    textStyleHints: textStyles.map(({ pinterestRasterBase64, ...rest }) => rest),
    capturedFontAssets: fontAssets.map(x => ({ itemId: x.itemId, fontType: x.fontType, family: x.family, url: x.url, fileName: x.fileName, source: x.source })),
    runtimeFontMap: fontMap || null,
    target: estimateGeometry(shuffle, width, height),
    reference: published ? estimateGeometry(shuffle, published.width, published.height) : null,
    formulas: {
      coordinateBasis: 375,
      position: 'x = W/2 + offset.x*(W/375); y = H/2 + offset.y*(W/375)',
      scale: 'renderScale = settings.scale*(W/375)',
      logicalImageSizing: 'mask/crop selected reference variant, then downsize logical longest edge to <=320'
    }
  };
  await fsp.writeFile(path.join(reportDir, 'analysis.json'), JSON.stringify(analysis, null, 2), 'utf8');

  console.log('');
  console.log(`[RENDER] ${t('renderHQ')}`);
  const hqPath = path.join(outDir, `${stem}.png`);
  const hq = await renderWithBrowser({ shuffle, width, height, sourceMode: 'hq', outputPath: hqPath, textStyles, fontAssets, fontMapOverride: fontMap });
  console.log(`[OK] ${hqPath}`);

  let ref = null;
  if (reference && published) {
    console.log('');
    console.log(`[VALIDATE] ${t('validateReference')}`);
    const refPath = path.join(reportDir, `RECONSTRUCTED_REFERENCE_${published.width}x${published.height}.png`);
    ref = await renderWithBrowser({
      shuffle,
      width: published.width,
      height: published.height,
      sourceMode: 'reference',
      outputPath: refPath,
      publishedUrl: published.url,
      compare: true,
      textStyles,
      fontAssets,
      fontMapOverride: fontMap
    });
    console.log(`[OK] ${refPath}`);
    if (ref.comparison) {
      console.log(`[DIFF] MAE=${ref.comparison.meanAbsoluteError.toFixed(3)} RMSE=${ref.comparison.rmse.toFixed(3)} pixels<=8=${ref.comparison.pixelsWithin8.toFixed(2)}%`);
    }
  } else if (reference && !published) {
    console.log(`[WARN] ${t('referenceUnavailable')}`);
  }

  const allWarnings = [...hq.warnings, ...(ref?.warnings || [])];
  const uniqueWarnings = [...new Set(allWarnings)];
  const report = {
    ...analysis,
    render: {
      hqFile: path.basename(hqPath),
      fontDiagnostics: hq.fontDiagnostics || [],
      referenceComparison: ref?.comparison || null,
      warnings: uniqueWarnings
    }
  };
  await fsp.writeFile(path.join(reportDir, 'render_report.json'), JSON.stringify(report, null, 2), 'utf8');
  await fsp.writeFile(path.join(reportDir, 'README_RESULT.txt'),
`Pinterest HD Exporter v${VERSION} render result\r\n` +
`Pinterest HD Exporter v${VERSION} 渲染结果\r\n\r\n` +
`HQ output / 高清输出: ${path.basename(hqPath)}\r\n` +
(published ? `Published reference / Pinterest 参考图: ${published.width}x${published.height}\r\n` : '') +
`\r\nScope / 支持范围:\r\n` +
`- Collage Pins are reconstructed from layer data; standard static-image Pins use direct highest-source export.\r\n` +
`- Collage 拼贴 Pin 按图层重建；普通静态图片 Pin 直接导出 Pinterest 当前最高可用源图。\r\n` +
`- Video and Idea/Story Pins are not supported in v1.0.\r\n` +
`- v1.0 暂不支持视频 Pin 与 Idea/Story Pin。\r\n` +
`- Uses the highest-resolution Pinterest assets currently exposed where available.\r\n` +
`- 在可用时优先使用 Pinterest 当前暴露的最高分辨率素材。\r\n` +
`- Supports layer order, position, scale, opacity, basic rotation/flips, Bitmap Masks and common text.\r\n` +
`- 支持图层顺序、位置、缩放、透明度、基础旋转/翻转、Bitmap Mask 与常见文字。\r\n` +
`- Complex effects and Bezier/vector masks are best-effort and reported as warnings.\r\n` +
`- 复杂 Effects 与 Bezier/向量 Mask 仅尽力处理，并会写入警告。\r\n`, 'utf8');

  console.log('');
  console.log('===============================================');
  console.log(t('done'));
  console.log(`${t('output')}: ${hqPath}`);
  console.log(`${t('warnings')}: ${uniqueWarnings.length}`);
  console.log('===============================================');
  return { outDir, reportDir, hqPath, report, warnings: uniqueWarnings, comparison: ref?.comparison || null };
}

function findPinCapture(files) {
  let metadataPinId = null;
  for (const f of files) {
    if (!/metadata\.json$/i.test(f.name)) continue;
    try { metadataPinId = JSON.parse(f.text)?.pinId || null; } catch {}
  }
  const ordered = [...files].sort((a,b) => (/pin\.json$/i.test(b.name) ? 1 : 0) - (/pin\.json$/i.test(a.name) ? 1 : 0));
  for (const f of ordered) {
    if (!f.name.toLowerCase().endsWith('.json')) continue;
    try {
      const j = JSON.parse(f.text);
      const pin = findPinInJson(j, metadataPinId);
      if (pin && assessPin(pin).status === 'supported') return { file: f.name, data: pin };
    } catch {}
  }
  return null;
}

export async function renderFromInput(input, options = {}) {
  const loaded = await readInputFiles(input);
  const found = findShuffle(loaded.files);
  const published = findPublishedPin(loaded.files) || findPublishedFromMetadata(loaded.files);
  const pinFound = findPinCapture(loaded.files);
  const pinTitle = findPinTitleFromMetadata(loaded.files) || bestPinTitle(pinFound?.data, null);
  const textSupport = readTextRenderSupport(loaded);
  if (found) {
    console.log(`[OK] ${t('shuffleResponse')}: ${found.file}`);
    return renderShuffle({
      shuffle: found.data,
      title: pinTitle,
      published,
      width: options.width ?? 3840,
      height: options.height ?? 2160,
      reference: Boolean(options.reference),
      inputLabel: loaded.abs,
      outputRoot: options.outputRoot || null,
      textStyles: textSupport.textStyles,
      fontAssets: textSupport.fontAssets,
      fontMap: textSupport.fontMap
    });
  }
  if (pinFound) {
    console.log(`[OK] ${t('pinImageResponse')}: ${pinFound.file}`);
    return exportImagePin({
      pin: pinFound.data,
      title: pinTitle || bestPinTitle(pinFound.data, null),
      inputLabel: loaded.abs,
      outputRoot: options.outputRoot || null,
      requestedTarget: { width: options.width ?? 3840, height: options.height ?? 2160 },
      flatCollageFallback: assessPin(pinFound.data).kind === 'flat-collage'
    });
  }
  throw new Error(t('noRenderableData'));
}

function findPinTitleFromMetadata(files) {
  for (const f of files) {
    if (!/metadata\.json$/i.test(f.name)) continue;
    try {
      const j = JSON.parse(f.text);
      if (j?.pinTitle) return String(j.pinTitle);
    } catch {}
  }
  return null;
}

function findPublishedFromMetadata(files) {
  for (const f of files) {
    if (!/metadata\.json$/i.test(f.name)) continue;
    try {
      const j = JSON.parse(f.text);
      if (j?.publishedPin?.width && j?.publishedPin?.height && j?.publishedPin?.url) return j.publishedPin;
    } catch {}
  }
  return null;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.input) throw new Error('Usage: node src/render.mjs <CAPTURE.zip> --width 3840 --height 2160 [--reference]');
  console.log('===============================================');
  console.log(`Pinterest HD Exporter v${VERSION} - HQ Collage Renderer`);
  console.log('===============================================');
  console.log(`[INPUT] ${args.input}`);
  console.log(`[${t('target').toUpperCase()}] ${args.width} x ${args.height}`);
  console.log('');
  await renderFromInput(args.input, args);
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  await initializeLocale();
  main().catch(err => {
    console.error(`\n[ERROR] ${err?.stack || err}`);
    process.exit(1);
  });
}

export { readInputFiles, findShuffle, findPinCapture, findPublishedPin, estimateGeometry };
