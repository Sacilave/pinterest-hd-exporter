import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { assessShuffleCompatibility } from '../src/core/shuffle.mjs';
import { assessPin, findPinInText, findPinTitleInText, bestPinTitle, bestPinImage, shuffleMatchesTargetPin } from '../src/core/pin.mjs';
import { PINTEREST_FONT_MAP, getPinterestFont, parsePinterestFontMapFromScript, getPinterestFontFromMap } from '../src/core/fonts.mjs';
import { selectFontAssets, parseCanvasFontFamily } from '../src/core/text-style.mjs';
import { extractPinterestUrls, summarizeBatchResults } from '../src/core/batch.mjs';
import { setLocale, t } from '../src/i18n.mjs';
import { sanitizeOutputTitle, createUniqueBatchStem } from '../src/core/output-name.mjs';

const __filename = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(__filename), '..');
const required = [
  'README.md','README.en.md','LICENSE','package.json',
  'src/cli.mjs','src/i18n.mjs','src/core/capture.mjs','src/core/shuffle.mjs','src/core/pin.mjs','src/core/fonts.mjs','src/core/text-style.mjs','src/core/batch.mjs','src/core/output-name.mjs','src/render.mjs','src/doctor.mjs','src/version.mjs',
  'Pinterest-HD-Exporter.cmd','Pinterest-HD-Exporter.sh','INSTALL_LINUX_DEPS.sh',
  '.github/workflows/ci.yml','.github/workflows/release.yml','scripts/package-portable.mjs'
];
for (const rel of required) if (!fs.existsSync(path.join(ROOT, rel))) throw new Error(`Missing repository file: ${rel}`);
for (const rel of ['src/cli.mjs','src/i18n.mjs','src/core/capture.mjs','src/core/shuffle.mjs','src/core/pin.mjs','src/core/fonts.mjs','src/core/text-style.mjs','src/core/batch.mjs','src/core/output-name.mjs','src/render.mjs','src/doctor.mjs','src/version.mjs','scripts/package-portable.mjs']) {
  execFileSync(process.execPath, ['--check', path.join(ROOT, rel)], { stdio: 'inherit' });
}
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const versionText = fs.readFileSync(path.join(ROOT, 'src/version.mjs'), 'utf8');
if (pkg.name !== 'pinterest-hd-exporter') throw new Error('Unexpected package name.');
if (pkg.version !== '1.0.0' || !versionText.includes("'1.0.0'")) throw new Error('Version mismatch.');
if (!pkg.bin?.['pinterest-hd-exporter']) throw new Error('package.json bin entry is missing.');
if (pkg.license !== 'SEE LICENSE IN LICENSE') throw new Error('package.json must point to the repository noncommercial LICENSE.');
const licenseText = fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf8');
if (!/PolyForm Noncommercial License 1\.0\.0/i.test(licenseText) || !/Commercial use is not permitted/i.test(licenseText)) throw new Error('Noncommercial license notice is missing.');

const emptyShuffle = { id: 'x', items: [] };
if (assessShuffleCompatibility(emptyShuffle).status !== 'unsupported') throw new Error('Empty Shuffle should be unsupported.');
const simpleCollage = { id: 'x', items: [{ item_type: 1, images: { originals: { url: 'https://i.pinimg.com/originals/a.png', width: 100, height: 100 } }, settings: {} }] };
const simple = assessShuffleCompatibility(simpleCollage);
if (simple.status !== 'supported' || !simple.singleImageLayer) throw new Error('Single-image-layer Collage classification failed.');
const partialCollage = { id: 'x', items: [{ item_type: 1, images: { originals: { url: 'https://i.pinimg.com/originals/a.png', width: 100, height: 100 } }, mask: {}, settings: { effects: [{}] } }] };
if (assessShuffleCompatibility(partialCollage).status !== 'partial') throw new Error('Partial Collage classification failed.');

const staticPin = { id: '1234567890123456', type: 'pin', method: 'photos', is_video: false, images: { '736x': { width: 736, height: 1104, url: 'https://i.pinimg.com/736x/a/b/c.jpg' }, orig: { width: 1200, height: 1800, url: 'https://i.pinimg.com/originals/a/b/c.jpg' } } };
const staticAssessment = assessPin(staticPin);
if (staticAssessment.status !== 'supported' || staticAssessment.kind !== 'image' || bestPinImage(staticPin)?.width !== 1200) throw new Error('Static image Pin classification failed.');
const html = `<script type="application/json">${JSON.stringify({ resource_response: { endpoint_name: 'v3_get_pin', data: staticPin } })}</script>`;
if (findPinInText(html, staticPin.id)?.id !== staticPin.id) throw new Error('PinResource HTML extraction failed.');
const titleHtml = `<div data-test-id="pin-title-wrapper" itemProp="name"><h1 class="unstable classes">Kawaii PC Wallpaper</h1></div>`;
if (findPinTitleInText(titleHtml, staticPin) !== 'Kawaii PC Wallpaper') throw new Error('Pinterest H1 title extraction failed.');
if (bestPinTitle({ grid_title: '', closeup_unified_title: '', seo_title: 'Pinterest' }, 'Kawaii PC Wallpaper') !== 'Kawaii PC Wallpaper') throw new Error('DOM title priority failed.');
if (sanitizeOutputTitle('Kawaii: PC / Wallpaper?') !== 'Kawaii PC Wallpaper') throw new Error('Cross-platform output-title sanitization failed.');
if (sanitizeOutputTitle('CON') !== 'Pinterest CON') throw new Error('Windows reserved output-title handling failed.');
const noisyTitleHtml = `<h1>收藏到 PINK</h1><div data-test-id="pin-title-wrapper"><h1>Kawaii PC Wallpaper</h1></div><h1>收藏到 3</h1>`;
if (findPinTitleInText(noisyTitleHtml, staticPin) !== 'Kawaii PC Wallpaper') throw new Error('Pin title wrapper must beat unrelated page H1 labels.');
const uiOnlyHtml = `<h1>收藏到 PINK</h1><h1>收藏到 3</h1>`;
if (findPinTitleInText(uiOnlyHtml, { ...staticPin, title: '', grid_title: '', closeup_unified_title: '', seo_title: '' }) !== null) throw new Error('Arbitrary page H1 labels must not be treated as Pin titles.');
if (bestPinTitle({ rich_summary: { display_name: 'PINK' }, title: '', grid_title: '', closeup_unified_title: '', seo_title: '' }, null) !== null) throw new Error('rich_summary.display_name must not be used as a Pin title.');

const collagePin = { ...staticPin, method: 'shuffles_composer', shuffle: { id: '111' } };
if (!shuffleMatchesTargetPin(collagePin, { id: '111', items: [] }, collagePin.id, `https://www.pinterest.com/resource/ApiResource/get/?source_url=%2Fpin%2F${collagePin.id}%2F`)) throw new Error('Target Shuffle association failed.');
if (shuffleMatchesTargetPin(collagePin, { id: '222', items: [] }, collagePin.id, `https://www.pinterest.com/resource/ApiResource/get/?source_url=%2Fpin%2F${collagePin.id}%2F`)) throw new Error('Unrelated Shuffle should be rejected.');
if (assessPin({ ...staticPin, is_video: true }).status !== 'unsupported') throw new Error('Video Pin rejection failed.');

if (Object.keys(PINTEREST_FONT_MAP).length !== 50) throw new Error('Fallback font map must still contain font_type 0-49.');
const courier = getPinterestFont(20);
if (courier.family !== 'Courier Prime' || courier.fontFile !== 'CourierPrime-Regular.ttf' || courier.weight !== '400') throw new Error('Courier Prime fallback metadata failed.');
const bold = getPinterestFont(22);
if (bold.weight !== '700') throw new Error('Bold font metadata inference failed.');
const fakeShuffle = { items: [{ id: 'txt1', item_type: 2, text: { text: 'Hello', font_type: 20 } }] };
const resourceStore = new Map([['https://s.pinimg.com/story_pins/fonts/CourierPrime-Regular.ttf', { url: 'https://s.pinimg.com/story_pins/fonts/CourierPrime-Regular.ttf', fileName: 'CourierPrime-Regular.ttf', contentType: 'font/ttf', buffer: Buffer.from('fake') }]]);
const selected = selectFontAssets(fakeShuffle, [{ itemId: 'txt1', family: 'Courier Prime', fontWeight: '400', fontStyle: 'normal' }], resourceStore);
if (selected.length !== 1 || selected[0].itemId !== 'txt1') throw new Error('Captured font resource matching failed.');
const runtimeScript = 'let x={0:{family:"Helvetica",fontFile:null},20:{family:"Courier Prime",fontFile:"CourierPrime-Regular.ttf"},21:{family:"Courier Prime Italic",fontFile:"CourierPrime-Italic.ttf"},22:{family:"Courier Prime Bold",fontFile:"CourierPrime-Bold.ttf"},23:{family:"Grandstander",fontFile:"Grandstander-VariableFont_wght.ttf"},24:{family:"Grandstander Bold",fontFile:"Grandstander-VariableFont_wght.ttf"},25:{family:"Chakra",fontFile:"ChakraPetch-Regular.ttf"},26:{family:"Chakra Bold",fontFile:"ChakraPetch-Bold.ttf"},27:{family:"Hepta Slab",fontFile:"HeptaSlab-VariableFont_wght.ttf"},28:{family:"Hepta Slab Bold",fontFile:"HeptaSlab-VariableFont_wght.ttf"},29:{family:"Janitor",fontFile:"Janitor.ttf"},30:{family:"Lexend Peta",fontFile:"LexendPeta-Bold.ttf"}}';
const runtimeMap = parsePinterestFontMapFromScript(runtimeScript);
if (!runtimeMap || runtimeMap[20]?.family !== 'Courier Prime') throw new Error('Runtime Pinterest font-map extraction failed.');
if (getPinterestFontFromMap(20, {20:{family:'Runtime Courier',fontFile:'Runtime.ttf'}}).family !== 'Runtime Courier') throw new Error('Runtime font map precedence failed.');
const sharedShuffle = { items: [
  { id: 'txt1', item_type: 2, text: { text: 'A', font_type: 20 } },
  { id: 'txt2', item_type: 2, text: { text: 'B', font_type: 20 } }
] };
const sharedAssets = selectFontAssets(sharedShuffle, [
  { itemId: 'txt1', family: 'Courier Prime' }, { itemId: 'txt2', family: 'Courier Prime' }
], resourceStore);
if (sharedAssets.length !== 2) throw new Error('Shared captured font resource must be reusable by multiple text layers.');
if (parseCanvasFontFamily('400 42px Courier Prime') !== 'Courier Prime') throw new Error('Pinterest Canvas font-family parser failed.');

const urls = extractPinterestUrls(`https://www.pinterest.com/pin/1234567890123456/\n[https://www.pinterest.com/pin/2345678901234567/](https://www.pinterest.com/pin/2345678901234567/)\nhttps://www.pinterest.com/pin/1234567890123456/`);
if (urls.length !== 2) throw new Error(`Batch URL extraction/deduplication failed: ${urls.length}`);
const batchTmp = path.join(ROOT, 'data', '.smoke-batch-output');
fs.rmSync(batchTmp, { recursive: true, force: true });
const firstBatch = await createUniqueBatchStem(batchTmp, 'Kawaii PC Wallpaper');
fs.writeFileSync(path.join(batchTmp, `${firstBatch.stem}.png`), Buffer.from('x'));
const secondBatch = await createUniqueBatchStem(batchTmp, 'Kawaii PC Wallpaper');
if (firstBatch.outDir !== batchTmp || firstBatch.stem !== 'Kawaii PC Wallpaper' || secondBatch.stem !== 'Kawaii PC Wallpaper (2)') throw new Error('Batch title filename allocation failed.');
fs.rmSync(batchTmp, { recursive: true, force: true });

const summary = summarizeBatchResults([{status:'success'},{status:'failed'},{status:'success'}]);
if (summary.total !== 3 || summary.success !== 2 || summary.failed !== 1) throw new Error('Batch summary failed.');

setLocale('zh-CN'); if (!t('helpScope').includes('批量')) throw new Error('Chinese i18n failed.');
setLocale('en'); if (!t('helpScope').includes('batch')) throw new Error('English i18n failed.');

console.log(`Smoke test passed for Pinterest HD Exporter v${pkg.version}.`);
