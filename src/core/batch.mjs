import fsp from 'fs/promises';
import path from 'path';

const PIN_URL_RE = /https?:\/\/(?:www\.)?(?:pinterest\.[a-z.]+\/pin\/\d+\/?(?:[^\s]*)?|pin\.it\/[A-Za-z0-9_-]+\/?(?:[^\s]*))/ig;

export function extractPinterestUrls(text) {
  const seen = new Set();
  const urls = [];
  const input = String(text || '').replace(/^\uFEFF/, '');
  for (const match of input.matchAll(PIN_URL_RE)) {
    let url = match[0].replace(/[)>\]}.,;]+$/g, '');
    try {
      const u = new URL(url);
      u.hash = '';
      url = u.href;
    } catch { continue; }
    if (seen.has(url)) continue;
    seen.add(url); urls.push(url);
  }
  return urls;
}

export async function readBatchFile(filePath) {
  const abs = path.resolve(String(filePath || '').replace(/^['"]|['"]$/g, ''));
  const text = await fsp.readFile(abs, 'utf8');
  return { abs, urls: extractPinterestUrls(text) };
}

export function summarizeBatchResults(items) {
  const success = items.filter(x => x.status === 'success').length;
  const failed = items.filter(x => x.status === 'failed').length;
  return { total: items.length, success, failed };
}
