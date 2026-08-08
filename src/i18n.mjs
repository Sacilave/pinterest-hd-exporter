import fsp from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(__filename), '..');
const SETTINGS_FILE = path.join(ROOT, 'data', 'settings.json');

export const SUPPORTED_LOCALES = ['zh-CN', 'en'];
let currentLocale = 'en';

const messages = {
  'zh-CN': {
    chooseLanguage: '请选择语言 / Choose language:',
    languageChinese: '1. 简体中文',
    languageEnglish: '2. English',
    choose: '请选择: ',
    menu1: '1. 自动导出 Pinterest Pin（Collage → 自动最大原生分辨率；普通图片 → 最高可用原图）',
    menu2: '2. 导出 Pinterest Collage（自定义尺寸）/ 普通图片原图',
    menu3: '3. 批量导出 Pinterest Pin（逐行粘贴 / TXT）',
    menu4: '4. 从已有 Capture 重新渲染',
    menu5: '5. 仅保存 Capture（高级）',
    menu6: '6. 环境诊断',
    menu7: '7. 打开输出目录',
    menu8: '8. Language / 语言',
    menu9: '9. 功能说明 / Help',
    menu0: '0. 退出',
    pasteUrl: '粘贴 Pinterest Pin 链接: ',
    outputSize: '输出尺寸（例如 2560x1440）: ',
    pasteCapture: '拖入/粘贴 Capture ZIP 或 JSON: ',
    target: '目标输出',
    openingPinterest: '正在打开 Pinterest…',
    loginHint: '如果 Pinterest 要求登录，请在弹出的浏览器中正常登录。',
    autoHint: '无需回到控制台按 Enter。程序会自动识别 Collage 或普通静态图片 Pin，识别后自动关闭浏览器。',
    waitingLogin: '正在等待你完成 Pinterest 登录…',
    tryingRemix: '正在尝试打开 Remix / 重组界面…',
    detected: '已检测到 Collage',
    detectedDetails: 'Shuffle {id} | {items} 个图层',
    unsupportedPin: '没有检测到可导出的 Pinterest Collage 或普通静态图片 Pin。视频、Idea/Story、Board/Profile 等类型仍不支持。',
    unsupportedNoImage: '检测到了 Collage 数据，但其中没有可渲染的图片/抠图图层。',
    unsupportedUrlType: '仅支持具体 Pinterest Pin 链接（/pin/...）或 pin.it 短链接；Board/Profile/Search 链接不支持。',
    unsupportedVideoPin: '检测到视频 Pin。v1.0.0 暂不支持视频导出。',
    unsupportedStoryPin: '检测到 Idea/Story Pin。v1.0.0 暂不支持此类型。',
    videoPinDetected: '检测到视频 Pin。',
    storyPinDetected: '检测到 Idea/Story Pin。',
    staticImageDetected: '检测到普通静态图片 Pin：Pinterest 最高可用源图 {width}×{height}。',
    flatCollageFallback: '检测到 Collage 成品图，但当前页面没有暴露可重建的 Shuffle 图层数据；将降级为最高可用成品图导出。',
    flatCollageNoLayers: '该 Pin 看起来来自 Collage，但未获取到可重建图层，因此本次只导出 Pinterest 当前暴露的最高分辨率成品图。',
    staticImageNativeSize: '普通静态图片 Pin 不会被伪装成 4K；本次保留 Pinterest 当前最高可用源图的原始尺寸。',
    directImageSaved: '已保存 Pinterest 最高可用静态源图：{width}×{height}',
    autoDirectImage: '检测到普通静态图片/扁平 Collage，正在导出最高可用源图…',
    pinImageResponse: '静态 Pin 数据来源',
    noRenderableData: 'Capture 中既没有可重建的 Collage Shuffle，也没有可直接导出的静态 Pin 图片。',
    partialSupport: '该 Collage 包含 v1.0.0 无法完全复现的高级效果，仍会尝试渲染并在报告中列出警告。',
    supported: '兼容性检查通过：这是可渲染的 Pinterest Collage。',
    singleLayerCollage: '提示：这是只有 1 个可渲染图片图层的 Collage。可以导出，但通常不会比直接获取原图带来明显优势。',
    autoRender: 'Collage 已检测到，开始高清重建…',
    captureSaved: 'Capture 已保存',
    output: '输出文件',
    warnings: '警告数量',
    done: '完成',
    renderHQ: '正在使用 Pinterest 当前可获取的高分辨率素材渲染目标图片…',
    validateReference: '正在渲染 Pinterest 原尺寸参考图并进行像素差异验证…',
    referenceUnavailable: '已请求参考验证，但没有获取到已发布 Pin 的参考尺寸/图片。',
    shuffleResponse: 'Shuffle 数据来源',
    publishedPin: '已发布 Pin 图片',
    pinTitleDetected: 'Pin 标题：{title}',
    browserMissing: 'Playwright Chromium 缺失或版本不匹配。源码用户请运行 `npm run setup-browser`；Release 用户请重新下载完整便携包。',
    invalidUrl: '无效链接。请粘贴 Pinterest Pin 链接，例如 https://www.pinterest.com/pin/123.../',
    notPinterest: '这个链接看起来不是 Pinterest 链接。',
    invalidSize: '尺寸格式应类似 3840x2160。',
    sizeRange: '宽高必须是 64 到 16384 之间的整数。',
    timeoutRange: '超时时间必须在 30 到 3600 秒之间。',
    inputMissing: '输入文件不存在',
    noData: '输入中没有找到 JSON/TXT 数据。',
    noShuffle: '输入中没有找到 Pinterest Collage Shuffle 数据（v3_get_shuffle）。普通 Pin Capture 不能用于此 Renderer。',
    browserClosed: '在检测到 Collage 数据之前，Pinterest 浏览器被关闭了。',
    detectionTimeout: '在 {seconds} 秒内没有检测到可处理的 Pinterest Pin 数据。若页面要求登录，请登录后重试。视频与 Idea/Story Pin 仍不支持。',
    unknownChoice: '未知菜单选项。',
    unknownCommand: '未知命令：{command}。运行 help 查看用法。',
    languageSaved: '语言已切换为简体中文。',
    doctorTitle: '环境诊断',
    doctorPassed: '环境检查通过。',
    doctorFailed: '环境检查失败。',
    nodeOk: 'Node.js {version}',
    nodeOld: 'Node.js {version} 版本过低，需要 Node.js 22+。',
    zipOk: 'adm-zip 依赖正常',
    dirWritable: '{dir}/ 可写',
    browserOk: 'Playwright Chromium 可正常启动',
    sourceUsersSetup: '源码开发者可手动运行 npm install && npm run setup-browser；直接运行启动器也会在首次源码启动时自动初始化。',
    helpScope: 'v1.0.0 支持 Pinterest Collage 高清重建、普通静态图片最高源图导出、Pinterest Runtime 字体恢复、批量队列与自动最大原生分辨率；视频/Idea/Story Pin 仍不支持。',
    helpUsage: '用法',
    helpCommands: '命令',
    helpExamples: '示例',
    returnHome: '按 Enter 返回主菜单…',
    autoSizeSelected: '已自动计算 Collage 最大原生分辨率：{width}×{height}（比例 {ratio}）。',
    manualSizeSelected: '将按指定尺寸导出：{width}×{height}。',
    menuHelpTitle: '功能说明',
    menuHelpBody: '1 = 自动导出：Collage 会自动计算最大原生分辨率，普通图片导出 Pinterest 当前最高可用原图。\n2 = 自定义尺寸：手动指定 Collage 输出尺寸；普通图片仍保持原始最高源图尺寸。\n3 = 批量导出：可直接粘贴多行链接，或只粘贴一个 TXT 路径（TXT 需一行一个链接）。同一批次的主图片会放进同一个文件夹，每张图片仍按各自 Pin 标题命名。\n4 = 从 Capture 重新渲染：对已保存的 Capture ZIP/JSON 重新出图。\n5 = 仅保存 Capture：只抓取工程数据，不立即渲染。\n6 = 环境诊断：检查 Node、依赖、目录和 Chromium。\n7 = 打开输出目录：打开 renders 文件夹。\n8 = Language / 语言：切换中文或 English。\n9 = 功能说明：再次查看本帮助。',
    batchFirstInput: '批量输入',
    batchInputTitle: '批量导出',
    batchInputLine1: '直接粘贴 Pinterest 链接，每行一个。',
    batchInputLine2: '也可以只粘贴一个 .txt 文件路径（TXT 中每行一个链接）。',
    batchInputLine3: '粘贴完成后，再按一次 Enter 开始。',
    batchTargetAuto: '输出方式：每个 Collage 自动计算最大原生分辨率；普通图片保存最高可用原图。',
    batchTargetManual: '输出方式：Collage 使用 {width}×{height}；普通图片仍保存最高可用原图。',
    batchItemLabel: '任务',
    batchContinueHint: '继续逐行粘贴链接；输入空行后开始批量处理。',
    batchNoUrls: '没有找到可用的 Pinterest Pin 链接。TXT 应为一行一个链接。',
    batchTooMany: '单次批量最多处理 1000 个去重后的 Pin 链接。',
    batchFound: '已读取 {count} 个去重后的 Pinterest Pin 链接，将按顺序处理。',
    batchItemSuccess: '本条处理完成。',
    batchSummary: '批量完成：共 {total} 条，成功 {success} 条，失败 {failed} 条。',
    fontInspecting: '检测到文字图层，正在进入 Remix 监听 Pinterest 自己的 Canvas 文字渲染与字体资源…',
    fontInspectResult: '文字样式 {styles} 层，其中 {high} 层取得 Remix computed style；捕获到 {assets} 个匹配字体资源。',
    fontInspectResultV14: '检测到 {styles} 个文字层；其中 {canvas} 个已捕获 Pinterest 原生 Canvas 文字位图，{high} 个取得 DOM 辅助样式，匹配字体资源 {assets} 个。',
    fontInspectFailed: '无法从 Remix 捕获 Pinterest 原生文字渲染（{error}）；将退回字体表重建。',
    compatImageLayers: '图片图层',
    compatTextLayers: '文字图层',
    compatBitmapMasks: 'Bitmap Mask',
    compatEffects: '高级效果',
    compatBezier: 'Bezier/向量 Mask',
    reportScope: 'v1.0.0 优先使用当次 Pinterest Web Runtime 的 font_type→family→fontFile 字体表与实际字体资源，并按当前 Web 文字模型重建；静态映射仅作降级。支持批量 URL/TXT 队列、首页帮助与自动最大原生分辨率。复杂 Effects/Bezier Mask 仍为尽力处理。',
  },
  en: {
    chooseLanguage: '请选择语言 / Choose language:',
    languageChinese: '1. 简体中文',
    languageEnglish: '2. English',
    choose: 'Choose: ',
    menu1: '1. Auto-export Pinterest Pin (Collage → automatic maximum native resolution; static image → highest available source)',
    menu2: '2. Export a Pinterest Collage (custom size) / static image original',
    menu3: '3. Batch export Pinterest Pins (paste lines / TXT)',
    menu4: '4. Render an existing capture',
    menu5: '5. Save Capture only (advanced)',
    menu6: '6. Diagnostics',
    menu7: '7. Open output folder',
    menu8: '8. Language / 语言',
    menu9: '9. Help / 功能说明',
    menu0: '0. Exit',
    pasteUrl: 'Paste Pinterest Pin URL: ',
    outputSize: 'Output size (example 2560x1440): ',
    pasteCapture: 'Drag/paste a capture ZIP or JSON here: ',
    target: 'Target',
    openingPinterest: 'Opening Pinterest…',
    loginHint: 'If Pinterest asks you to log in, finish login in the opened browser.',
    autoHint: 'No Enter key is needed. The app automatically detects Collage or standard static-image Pins and closes the browser after detection.',
    waitingLogin: 'Waiting for Pinterest login to finish…',
    tryingRemix: 'Trying to open the Remix editor…',
    detected: 'Collage detected',
    detectedDetails: 'Shuffle {id} | {items} layers',
    unsupportedPin: 'No exportable Pinterest Collage or standard static-image Pin was detected. Video, Idea/Story, Board/Profile and other unsupported types are still rejected.',
    unsupportedNoImage: 'Collage data was detected, but it contains no renderable image/cutout layers.',
    unsupportedUrlType: 'Only concrete Pinterest Pin URLs (/pin/...) or pin.it short links are supported. Board/Profile/Search URLs are not supported.',
    unsupportedVideoPin: 'A video Pin was detected. v1.0.0 does not export video yet.',
    unsupportedStoryPin: 'An Idea/Story Pin was detected. v1.0.0 does not support this type yet.',
    videoPinDetected: 'Video Pin detected.',
    storyPinDetected: 'Idea/Story Pin detected.',
    staticImageDetected: 'Standard static-image Pin detected: highest Pinterest source {width}×{height}.',
    flatCollageFallback: 'A Collage published image was detected, but reconstructable Shuffle layers were not exposed. Falling back to the highest available published image.',
    flatCollageNoLayers: 'This Pin appears to come from a Collage, but reconstructable layers were unavailable; this export contains only Pinterest’s highest-resolution published image.',
    staticImageNativeSize: 'Standard static-image Pins are not falsely upscaled to 4K; the highest Pinterest-exposed source dimensions are preserved.',
    directImageSaved: 'Saved highest available Pinterest static source: {width}×{height}',
    autoDirectImage: 'Static-image / flattened-Collage mode detected. Exporting the highest available source…',
    pinImageResponse: 'Static Pin source',
    noRenderableData: 'The capture contains neither reconstructable Collage Shuffle data nor an exportable static Pin image.',
    partialSupport: 'This Collage contains advanced features that v1.0.0 cannot reproduce exactly. Rendering will continue and warnings will be written to the report.',
    supported: 'Compatibility check passed: this is a renderable Pinterest Collage.',
    singleLayerCollage: 'Note: this Collage has only one renderable image layer. It can be exported, but there is usually little quality benefit over retrieving the original image directly.',
    autoRender: 'Collage detected. Starting high-resolution reconstruction…',
    captureSaved: 'Capture saved',
    output: 'Output',
    warnings: 'Warnings',
    done: 'DONE',
    renderHQ: 'Rendering the target image from the highest-resolution Pinterest assets currently available…',
    validateReference: 'Rendering a Pinterest-size reference and pixel-diff validation…',
    referenceUnavailable: 'Reference validation was requested, but the published Pin reference image/dimensions were unavailable.',
    shuffleResponse: 'Shuffle source',
    publishedPin: 'Published Pin image',
    pinTitleDetected: 'Pin title: {title}',
    browserMissing: 'Playwright Chromium is missing or does not match this Playwright version. Source users: run `npm run setup-browser`. Release users: re-download the complete portable package.',
    invalidUrl: 'Invalid URL. Paste a Pinterest Pin URL, for example https://www.pinterest.com/pin/123.../',
    notPinterest: 'This does not look like a Pinterest URL.',
    invalidSize: 'Size must look like 3840x2160.',
    sizeRange: 'Width/height must be integers between 64 and 16384.',
    timeoutRange: 'Timeout must be between 30 and 3600 seconds.',
    inputMissing: 'Input does not exist',
    noData: 'No JSON/TXT data was found in the input.',
    noShuffle: 'Could not find Pinterest Collage Shuffle data (v3_get_shuffle) in the input. A standard Pin capture cannot be rendered by this tool.',
    browserClosed: 'The Pinterest browser was closed before Collage data was detected.',
    detectionTimeout: 'No processable Pinterest Pin data was detected within {seconds} seconds. If Pinterest is asking you to log in, finish login and retry. Video and Idea/Story Pins are still unsupported.',
    unknownChoice: 'Unknown menu choice.',
    unknownCommand: 'Unknown command: {command}. Run help for usage.',
    languageSaved: 'Language changed to English.',
    doctorTitle: 'Environment Doctor',
    doctorPassed: 'Environment check PASSED.',
    doctorFailed: 'Environment check FAILED.',
    nodeOk: 'Node.js {version}',
    nodeOld: 'Node.js {version} is too old. Node.js 22+ is required.',
    zipOk: 'adm-zip dependency',
    dirWritable: '{dir}/ is writable',
    browserOk: 'Playwright Chromium launch',
    sourceUsersSetup: 'Source developers may run npm install && npm run setup-browser manually; the launcher also bootstraps dependencies on first source run.',
    helpScope: 'v1.0.0 reconstructs Pinterest Collages, exports static-image originals, recovers Pinterest runtime font mapping/text behavior, supports batch URL/TXT queues, and adds automatic maximum native resolution for Collages. Video and Idea/Story Pins remain unsupported.',
    helpUsage: 'Usage',
    helpCommands: 'Commands',
    helpExamples: 'Examples',
    returnHome: 'Press Enter to return to the main menu…',
    autoSizeSelected: 'Automatic maximum native Collage size: {width}×{height} (ratio {ratio}).',
    manualSizeSelected: 'Manual export size selected: {width}×{height}.',
    menuHelpTitle: 'Help',
    menuHelpBody: '1 = Auto-export: Collages use an automatically calculated maximum native resolution; static-image Pins export Pinterest\'s highest available original.\n2 = Custom size: manually set the Collage output size; static-image Pins still keep their original highest source size.\n3 = Batch export: paste many URLs line by line, or paste a single TXT path (one URL per line). Main images from the same batch stay in one folder and each image keeps its own Pin title as the filename.\n4 = Re-render from Capture: render again from a saved Capture ZIP/JSON.\n5 = Save Capture only: collect project data without rendering immediately.\n6 = Diagnostics: check Node, dependencies, folders and Chromium.\n7 = Open output folder: open the renders folder.\n8 = Language / 语言: switch between Chinese and English.\n9 = Help: show this explanation again.',
    batchFirstInput: 'Batch input',
    batchInputTitle: 'Batch export',
    batchInputLine1: 'Paste Pinterest Pin URLs, one per line.',
    batchInputLine2: 'Or paste a single .txt file path (one URL per line inside the TXT).',
    batchInputLine3: 'When finished, press Enter on an empty line to start.',
    batchTargetAuto: 'Output: each Collage uses its automatically calculated maximum native resolution; static images keep the highest available source.',
    batchTargetManual: 'Output: Collages use {width}×{height}; static images still keep the highest available source.',
    batchItemLabel: 'Item',
    batchContinueHint: 'Keep pasting one URL per line; submit an empty line to start the batch.',
    batchNoUrls: 'No valid Pinterest Pin URLs were found. TXT files should contain one URL per line.',
    batchTooMany: 'A single batch is limited to 1000 deduplicated Pin URLs.',
    batchFound: 'Loaded {count} deduplicated Pinterest Pin URLs. They will be processed sequentially.',
    batchItemSuccess: 'This item completed.',
    batchSummary: 'Batch complete: {total} total, {success} succeeded, {failed} failed.',
    fontInspecting: 'Text layers detected. Opening Remix to observe Pinterest\'s own Canvas text rendering and font resources…',
    fontInspectResult: 'Inspected {styles} text layers; {high} received Remix computed styles and {assets} matching font assets were captured.',
    fontInspectResultV14: 'Detected {styles} text layers; Pinterest native Canvas rasters were captured for {canvas}, DOM helper styles for {high}, and {assets} matching font resources were captured.',
    fontInspectFailed: 'Could not capture Pinterest native text rendering from Remix ({error}); falling back to font-map reconstruction.',
    compatImageLayers: 'image layers',
    compatTextLayers: 'text layers',
    compatBitmapMasks: 'Bitmap Masks',
    compatEffects: 'advanced effects',
    compatBezier: 'Bezier/vector masks',
    reportScope: 'v1.0.0 prefers the current Pinterest Web runtime font_type→family→fontFile table and actual font resources, follows the observed Web text model, keeps the static map only as fallback, supports batch URL/TXT export, a home-page help screen, and automatic maximum native resolution. Complex Effects/Bezier masks remain best-effort.',
  }
};

export function normalizeLocale(value) {
  const s = String(value || '').toLowerCase();
  if (s.startsWith('zh')) return 'zh-CN';
  if (s.startsWith('en')) return 'en';
  return null;
}

export function detectSystemLocale() {
  return normalizeLocale(process.env.PINTEREST_HD_EXPORTER_LANG) ||
    normalizeLocale(process.env.LC_ALL) || normalizeLocale(process.env.LANG) ||
    normalizeLocale(Intl.DateTimeFormat().resolvedOptions().locale) || 'en';
}

export function setLocale(locale) {
  currentLocale = normalizeLocale(locale) || 'en';
  return currentLocale;
}

export function getLocale() { return currentLocale; }

export function t(key, vars = {}) {
  let text = messages[currentLocale]?.[key] ?? messages.en[key] ?? key;
  for (const [name, value] of Object.entries(vars)) text = text.replaceAll(`{${name}}`, String(value));
  return text;
}

export async function loadSavedLocale() {
  try {
    const j = JSON.parse(await fsp.readFile(SETTINGS_FILE, 'utf8'));
    return normalizeLocale(j?.language);
  } catch { return null; }
}

export async function saveLocale(locale) {
  const normalized = normalizeLocale(locale) || 'en';
  await fsp.mkdir(path.dirname(SETTINGS_FILE), { recursive: true });
  let existing = {};
  try { existing = JSON.parse(await fsp.readFile(SETTINGS_FILE, 'utf8')); } catch {}
  existing.language = normalized;
  await fsp.writeFile(SETTINGS_FILE, JSON.stringify(existing, null, 2), 'utf8');
  setLocale(normalized);
  return normalized;
}

export async function initializeLocale(explicit = null) {
  const locale = normalizeLocale(explicit) || await loadSavedLocale() || detectSystemLocale();
  setLocale(locale);
  return locale;
}
