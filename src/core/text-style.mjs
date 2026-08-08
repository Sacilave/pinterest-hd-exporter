import path from 'path';
import { getPinterestFont, getPinterestFontFromMap } from './fonts.mjs';

const MAX_FONT_BYTES = 6 * 1024 * 1024;
const MAX_TOTAL_FONT_BYTES = 24 * 1024 * 1024;

function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }
function cleanFamily(value) {
  const first = String(value || '').split(',')[0]?.trim() || '';
  return first.replace(/^['"]|['"]$/g, '');
}
function numberPx(v) {
  const m = String(v || '').match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}
function assetName(url, fallback = 'font.bin') {
  try {
    const u = new URL(url);
    return path.posix.basename(u.pathname) || fallback;
  } catch { return fallback; }
}

export function isLikelyFontResponse(response) {
  const type = response.request().resourceType();
  const url = response.url();
  return type === 'font' || /\.(?:woff2?|ttf|otf)(?:[?#]|$)/i.test(url) || /\/fonts?\//i.test(url);
}

export async function rememberFontResponse(response, store) {
  if (!isLikelyFontResponse(response)) return;
  const url = response.url();
  if (store.has(url)) return;
  try {
    if (!response.ok()) return;
    const headers = await response.allHeaders().catch(() => ({}));
    const body = await response.body();
    if (!body?.length || body.length > MAX_FONT_BYTES) return;
    const total = [...store.values()].reduce((n, x) => n + (x.buffer?.length || 0), 0);
    if (total + body.length > MAX_TOTAL_FONT_BYTES) return;
    store.set(url, {
      url,
      fileName: assetName(url),
      contentType: headers['content-type'] || 'application/octet-stream',
      buffer: body
    });
  } catch {}
}


export async function installPinterestTextCanvasProbe(context) {
  await context.addInitScript(() => {
    if (window.__PHD_TEXT_PROBE_INSTALLED__) return;
    window.__PHD_TEXT_PROBE_INSTALLED__ = true;
    window.__PHD_TEXT_PROBES__ = [];
    const states = new WeakMap();
    let nextId = 1;
    const original = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function(text, x, y, maxWidth) {
      const result = maxWidth === undefined
        ? original.call(this, text, x, y)
        : original.call(this, text, x, y, maxWidth);
      try {
        const canvas = this.canvas;
        let state = states.get(canvas);
        if (!state) {
          state = { probeId: nextId++, lines: [] };
          states.set(canvas, state);
        }
        state.lines.push(String(text));
        state.font = String(this.font || '');
        state.fillStyle = typeof this.fillStyle === 'string' ? this.fillStyle : null;
        state.textAlign = this.textAlign;
        state.textBaseline = this.textBaseline;
        queueMicrotask(() => {
          try {
            const dataUrl = canvas.toDataURL('image/png');
            const record = {
              probeId: state.probeId,
              lines: [...state.lines],
              text: state.lines.join('\n'),
              font: state.font,
              fillStyle: state.fillStyle,
              textAlign: state.textAlign,
              textBaseline: state.textBaseline,
              width: canvas.width,
              height: canvas.height,
              dataBase64: dataUrl.includes(',') ? dataUrl.slice(dataUrl.indexOf(',') + 1) : null,
              capturedAt: Date.now(),
            };
            const arr = window.__PHD_TEXT_PROBES__;
            const idx = arr.findIndex(x => x.probeId === record.probeId);
            if (idx >= 0) arr[idx] = record; else arr.push(record);
            if (arr.length > 120) arr.splice(0, arr.length - 120);
          } catch {}
        });
      } catch {}
      return result;
    };
  });
}

function compactText(value) {
  return String(value || '').replace(/\s+/g, '').trim();
}

export function parseCanvasFontFamily(font) {
  const s = String(font || '').trim();
  const m = s.match(/\b\d+(?:\.\d+)?px\s+(.+)$/i);
  if (!m) return null;
  return m[1].trim().replace(/^['"]|['"]$/g, '');
}

export async function discoverPinterestTextCanvases(context, shuffle, { timeoutMs = 10_000, fontMap = null } = {}) {
  const textItems = (shuffle?.items || []).filter(item => item?.item_type === 2 && item?.text?.text);
  if (!textItems.length) return [];
  const deadline = Date.now() + timeoutMs;
  const found = new Map();

  while (Date.now() < deadline && found.size < textItems.length) {
    const allProbes = [];
    for (const page of context.pages()) {
      const rows = await page.evaluate(() => Array.isArray(window.__PHD_TEXT_PROBES__) ? window.__PHD_TEXT_PROBES__ : []).catch(() => []);
      for (const row of rows) allProbes.push({ ...row, pageUrl: page.url() });
    }
    for (const item of textItems) {
      if (found.has(item.id)) continue;
      const wanted = compactText(item.text.text);
      const expected = getPinterestFontFromMap(item.text?.font_type, fontMap);
      const expectedNorm = norm(expected.family);
      const candidates = allProbes.filter(row => {
        const actualText = compactText((row.lines || []).join(''));
        if (!actualText || actualText !== wanted) return false;
        const actualFamily = norm(parseCanvasFontFamily(row.font));
        return !expectedNorm || !actualFamily || actualFamily.includes(expectedNorm) || expectedNorm.includes(actualFamily);
      });
      if (!candidates.length) continue;
      candidates.sort((a, b) => (b.capturedAt || 0) - (a.capturedAt || 0) || (b.width*b.height) - (a.width*a.height));
      const best = candidates[0];
      const fontPx = numberPx((String(best.font || '').match(/\d+(?:\.\d+)?px/) || [])[0]);
      const baseFontSize = Number(item.text?.font_size || 0);
      found.set(item.id, {
        itemId: item.id,
        text: String(item.text.text || ''),
        source: 'pinterest-canvas-probe',
        family: parseCanvasFontFamily(best.font) || expected.family,
        pinterestCanvasFont: best.font || null,
        pinterestRasterScale: fontPx && baseFontSize ? fontPx / baseFontSize : null,
        pinterestRasterWidth: Number(best.width || 0),
        pinterestRasterHeight: Number(best.height || 0),
        pinterestRasterBase64: best.dataBase64 || null,
        computedColor: best.fillStyle || null,
        computedTextAlign: best.textAlign || null,
        textBaseline: best.textBaseline || null,
        pageUrl: best.pageUrl || null,
        confidence: 'exact-canvas',
      });
    }
    if (found.size < textItems.length) await new Promise(r => setTimeout(r, 300));
  }
  return textItems.map(item => found.get(item.id)).filter(Boolean);
}
async function visibleTextCandidates(page, text) {
  return page.evaluate(target => {
    const wanted = String(target || '').trim();
    if (!wanted) return [];
    const all = Array.from(document.querySelectorAll('body *'));
    const results = [];
    for (const el of all) {
      let value = '';
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) value = el.value;
      else value = el.textContent || '';
      if (String(value).trim() !== wanted) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity || 1) <= 0) continue;
      results.push({
        tag: el.tagName,
        childCount: el.children.length,
        area: r.width * r.height,
        rect: { x: r.x, y: r.y, width: r.width, height: r.height },
        fontFamily: cs.fontFamily,
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        fontStyle: cs.fontStyle,
        lineHeight: cs.lineHeight,
        letterSpacing: cs.letterSpacing,
        color: cs.color,
        textAlign: cs.textAlign
      });
    }
    return results.sort((a, b) => (a.childCount - b.childCount) || (a.area - b.area)).slice(0, 12);
  }, text).catch(() => []);
}

export async function discoverTextStyles(context, shuffle, { timeoutMs = 10_000, fontMap = null } = {}) {
  const textItems = (shuffle?.items || []).filter(item => item?.item_type === 2 && item?.text?.text);
  if (!textItems.length) return [];
  const deadline = Date.now() + timeoutMs;
  const found = new Map();

  while (Date.now() < deadline && found.size < textItems.length) {
    for (const item of textItems) {
      if (found.has(item.id)) continue;
      const target = String(item.text.text || '').trim();
      if (!target) continue;
      const candidates = [];
      for (const page of context.pages()) {
        const rows = await visibleTextCandidates(page, target);
        for (const row of rows) candidates.push({ ...row, pageUrl: page.url() });
      }
      if (!candidates.length) continue;
      const expected = getPinterestFontFromMap(item.text?.font_type, fontMap);
      const expectedNorm = norm(expected.family);
      const matched = candidates.filter(row => {
        const actual = norm(cleanFamily(row.fontFamily));
        return expectedNorm && actual && (actual === expectedNorm || actual.includes(expectedNorm) || expectedNorm.includes(actual));
      });
      // Matching text can also appear in Pinterest's sidebars/metadata. Only trust
      // DOM computed style when its family agrees with the renderer font table.
      if (!matched.length) continue;
      matched.sort((a, b) => (a.childCount - b.childCount) || (a.area - b.area));
      const best = matched[0];
      const family = cleanFamily(best.fontFamily);
      const fs = numberPx(best.fontSize);
      const lh = numberPx(best.lineHeight);
      const ls = best.letterSpacing === 'normal' ? 0 : numberPx(best.letterSpacing);
      found.set(item.id, {
        itemId: item.id,
        text: String(item.text.text || ''),
        source: 'remix-computed-style',
        family: family || null,
        fontWeight: String(best.fontWeight || '400'),
        fontStyle: String(best.fontStyle || 'normal'),
        lineHeightRatio: fs && lh ? lh / fs : null,
        letterSpacingEm: fs && Number.isFinite(ls) ? ls / fs : null,
        computedColor: best.color || null,
        computedTextAlign: best.textAlign || null,
        pageUrl: best.pageUrl || null,
        confidence: 'high'
      });
    }
    if (found.size < textItems.length) await new Promise(r => setTimeout(r, 500));
  }
  return textItems.map(item => found.get(item.id) || {
    itemId: item.id,
    text: String(item.text?.text || ''),
    source: 'shuffle-font-type-fallback',
    family: getPinterestFontFromMap(item.text?.font_type, fontMap).family,
    fontWeight: getPinterestFontFromMap(item.text?.font_type, fontMap).weight || '400',
    fontStyle: getPinterestFontFromMap(item.text?.font_type, fontMap).style || 'normal',
    lineHeightRatio: null,
    letterSpacingEm: null,
    computedColor: null,
    computedTextAlign: null,
    confidence: 'fallback'
  });
}

function scoreResource(resource, style, fontType, fontMap = null) {
  const filename = norm(resource.fileName || resource.url);
  const family = norm(style?.family);
  const fallback = getPinterestFontFromMap(fontType, fontMap);
  const staticFile = norm(fallback.fontFile);
  let score = 0;
  if (family && filename.includes(family)) score += 100;
  if (staticFile && filename.includes(staticFile.replace(/ttf$|otf$|woff2?$|woff$/,''))) score += 90;
  for (const token of String(style?.family || '').toLowerCase().split(/\s+/).filter(x => x.length >= 4)) {
    if (filename.includes(norm(token))) score += 8;
  }
  if (/bold/i.test(String(style?.fontWeight)) && /bold/i.test(resource.fileName || '')) score += 5;
  if (/italic/i.test(String(style?.fontStyle)) && /italic/i.test(resource.fileName || '')) score += 5;
  return score;
}

export function selectFontAssets(shuffle, textStyles, resourceStore, fontMap = null) {
  const assets = [];
  for (const item of (shuffle?.items || [])) {
    if (item?.item_type !== 2 || !item?.text?.text) continue;
    const style = textStyles.find(s => s.itemId === item.id) || null;
    let best = null, bestScore = 0;
    for (const resource of resourceStore.values()) {
      const score = scoreResource(resource, style, item.text.font_type, fontMap);
      if (score > bestScore) { bestScore = score; best = resource; }
    }
    if (best && bestScore >= 20) {
      assets.push({
        itemId: item.id,
        fontType: Number(item.text.font_type ?? 0),
        family: getPinterestFontFromMap(item.text.font_type, fontMap).family,
        url: best.url,
        fileName: best.fileName,
        contentType: best.contentType,
        dataBase64: best.buffer.toString('base64'),
        matchScore: bestScore,
        source: 'captured-browser-font'
      });
    }
  }
  return assets;
}
