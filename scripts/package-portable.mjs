import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { VERSION } from '../src/version.mjs';

const __filename = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(__filename), '..');
const platformArg = process.argv[2] || `${process.platform}-${process.arch}`;
const outRoot = path.join(ROOT, 'dist');
const outDir = path.join(outRoot, `Pinterest-HD-Exporter-v${VERSION}-${platformArg}`);

await fsp.rm(outDir, { recursive: true, force: true });
await fsp.mkdir(outDir, { recursive: true });
async function copy(rel) {
  const src = path.join(ROOT, rel); if (!fs.existsSync(src)) return;
  await fsp.cp(src, path.join(outDir, rel), { recursive: true });
}
for (const rel of ['src','node_modules','README.md','README.en.md','LICENSE','NOTICE.md','SECURITY.md','CHANGELOG.md','docs','package.json']) await copy(rel);
if (process.platform === 'win32') await copy('Pinterest-HD-Exporter.cmd');
else { await copy('Pinterest-HD-Exporter.sh'); await copy('INSTALL_LINUX_DEPS.sh'); }
for (const rel of ['data','captures','renders']) await fsp.mkdir(path.join(outDir, rel), { recursive: true });

const runtimeDir = path.join(outDir, 'runtime'); await fsp.mkdir(runtimeDir, { recursive: true });
const runtimeName = process.platform === 'win32' ? 'node.exe' : 'node';
await fsp.copyFile(process.execPath, path.join(runtimeDir, runtimeName));
if (process.platform !== 'win32') {
  await fsp.chmod(path.join(runtimeDir, runtimeName), 0o755);
  await fsp.chmod(path.join(outDir, 'Pinterest-HD-Exporter.sh'), 0o755).catch(() => {});
  await fsp.chmod(path.join(outDir, 'INSTALL_LINUX_DEPS.sh'), 0o755).catch(() => {});
}
const localBrowsers = path.join(outDir, 'node_modules', 'playwright-core', '.local-browsers');
if (!fs.existsSync(localBrowsers)) throw new Error('Hermetic Playwright browser folder is missing. Build with PLAYWRIGHT_BROWSERS_PATH=0 and run `npx playwright install chromium` first.');
await fsp.writeFile(path.join(outDir, 'PORTABLE_RELEASE.txt'),
`Pinterest HD Exporter v${VERSION}\n\n` +
`Scope: reconstruct Pinterest Collage Pins; directly export the highest available source for standard static-image Pins. Video/Idea Pins are not supported.\n` +
`支持范围：Pinterest Collage 拼贴 Pin 可按图层重建；普通静态图片 Pin 可导出当前最高可用源图；暂不支持视频/Idea Pin。\n\n` +
`This portable release includes Node.js, npm dependencies, and the matching Playwright Chromium build.\n` +
`便携包已包含 Node.js、依赖与匹配版本的 Playwright Chromium。\n\n` +
`Windows: run Pinterest-HD-Exporter.cmd\nLinux: chmod +x Pinterest-HD-Exporter.sh && ./Pinterest-HD-Exporter.sh\n`, 'utf8');
console.log(outDir);
