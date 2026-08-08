import fsp from 'fs/promises';
import path from 'path';

export function sanitizeOutputTitle(value, fallback = 'Pinterest Export') {
  let title = String(value || '')
    .normalize('NFKC')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[<>:"/\\|?*]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  title = title.replace(/[. ]+$/g, '').trim();
  if (!title) title = fallback;
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(title)) title = `Pinterest ${title}`;
  if (title.length > 120) title = title.slice(0, 120).replace(/[. ]+$/g, '').trim();
  return title || fallback;
}

export async function createTitleOutputDir(baseOutput, rawTitle, fallback = 'Pinterest Export') {
  await fsp.mkdir(baseOutput, { recursive: true });
  const base = sanitizeOutputTitle(rawTitle, fallback);
  for (let n = 1; n <= 9999; n++) {
    const stem = n === 1 ? base : `${base} (${n})`;
    const outDir = path.join(baseOutput, stem);
    try {
      await fsp.mkdir(outDir);
      return { outDir, stem };
    } catch (e) {
      if (e?.code !== 'EEXIST') throw e;
    }
  }
  throw new Error(`Too many output folders with the same title: ${base}`);
}

export async function createUniqueBatchStem(batchDir, rawTitle, fallback = 'Pinterest Export') {
  await fsp.mkdir(batchDir, { recursive: true });
  const reportsRoot = path.join(batchDir, '_reports');
  await fsp.mkdir(reportsRoot, { recursive: true });
  const base = sanitizeOutputTitle(rawTitle, fallback);
  const entries = await fsp.readdir(batchDir).catch(() => []);
  const lowerFiles = new Set(entries.map(x => x.toLocaleLowerCase()));
  for (let n = 1; n <= 9999; n++) {
    const stem = n === 1 ? base : `${base} (${n})`;
    const prefix = `${stem}.`.toLocaleLowerCase();
    const fileExists = [...lowerFiles].some(name => name === stem.toLocaleLowerCase() || name.startsWith(prefix));
    const reportDir = path.join(reportsRoot, stem);
    const reportExists = await fsp.stat(reportDir).then(() => true).catch(() => false);
    if (fileExists || reportExists) continue;
    await fsp.mkdir(reportDir, { recursive: true });
    return { outDir: batchDir, reportDir, stem };
  }
  throw new Error(`Too many batch outputs with the same title: ${base}`);
}
