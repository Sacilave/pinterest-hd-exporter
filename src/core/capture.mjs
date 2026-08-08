import fsp from 'fs/promises';
import path from 'path';
import AdmZip from 'adm-zip';
import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import { t } from '../i18n.mjs';
import { findShuffleInJson, assessShuffleCompatibility } from './shuffle.mjs';
import { findPinInJson, findPinInText, findPinTitleInText, bestPinTitle, assessPin, bestPinImage, normalizedPinCapture, shuffleMatchesTargetPin } from './pin.mjs';
import { rememberFontResponse, discoverTextStyles, selectFontAssets, installPinterestTextCanvasProbe, discoverPinterestTextCanvases } from './text-style.mjs';
import { parsePinterestFontMapFromScript } from './fonts.mjs';

const __filename = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(__filename), '../..');

function stamp() { return new Date().toISOString().replace(/[:.]/g, '-'); }

export function validatePinterestUrl(input) {
  let url;
  try { url = new URL(String(input || '').trim()); }
  catch { throw new Error(t('invalidUrl')); }
  if (!/(^|\.)pinterest\.[a-z.]+$/i.test(url.hostname) && !/(^|\.)pin\.it$/i.test(url.hostname)) throw new Error(t('notPinterest'));
  if (!/(^|\.)pin\.it$/i.test(url.hostname) && !/\/pin\/\d+/i.test(url.pathname)) throw new Error(t('unsupportedUrlType'));
  return url;
}

function pinIdFromUrl(url) { return url.pathname.match(/\/pin\/(\d+)/i)?.[1] || 'unknown-pin'; }

function publishedFromPin(pin) {
  const image = bestPinImage(pin);
  return image ? { width: Number(image.width), height: Number(image.height), url: image.url } : null;
}

const PIN_TITLE_XPATH_FALLBACK = '//*[@id="gradient"]/div/div/div[2]/div/div/div/div/div/div/div/div[2]/div[2]/div/div/div/div[2]/div[1]/div/div[1]/div/div/div/div/div/h1';

async function discoverPinTitle(page, pin = null) {
  // The stable semantic wrapper is the primary source. Pinterest frequently changes
  // generated CSS classes and div nesting, so neither class names nor the long XPath
  // are treated as the primary contract.
  const primary = page.locator('[data-test-id="pin-title-wrapper"] h1').first();
  try {
    await primary.waitFor({ state: 'visible', timeout: 5_000 });
    const text = (await primary.innerText({ timeout: 1_000 })).replace(/\s+/g, ' ').trim();
    const title = bestPinTitle(null, text);
    if (title) return title;
  } catch {}

  // User-supplied XPath is retained only as a compatibility fallback for Pinterest
  // variants where the semantic wrapper is temporarily absent. It is intentionally
  // never replaced with a global `h1` query, because save/board overlays can contain
  // headings such as “收藏到 PINK”.
  try {
    const xpath = page.locator(`xpath=${PIN_TITLE_XPATH_FALLBACK}`).first();
    if (await xpath.isVisible({ timeout: 300 }).catch(() => false)) {
      const text = (await xpath.innerText({ timeout: 700 }).catch(() => '')).replace(/\s+/g, ' ').trim();
      const title = bestPinTitle(null, text);
      if (title) return title;
    }
  } catch {}

  // Static HTML may already contain the semantic wrapper even if the live locator
  // did not become visible in time.
  try {
    const html = await page.content();
    const title = findPinTitleInText(html, null);
    if (title) return title;
  } catch {}

  // PinResource title fields are the final safe fallback. Arbitrary H1s and board/
  // rich-summary labels are deliberately excluded by bestPinTitle().
  return bestPinTitle(pin, null);
}

async function isLoginPage(context) {
  for (const page of context.pages()) {
    if (/\/login\/?(?:\?|$)/i.test(page.url())) return true;
    try { if (await page.locator('input[type="password"]').first().isVisible({ timeout: 150 }).catch(() => false)) return true; } catch {}
  }
  return false;
}

async function hasRemixControl(context) {
  const patterns = [/^remix$/i, /^remix collage$/i, /^重组拼贴$/, /^重新混搭$/, /^混搭$/, /^混合拼贴$/, /^混合拼貼$/, /^混搭拼贴$/, /^混搭拼貼$/, /^リミックス$/, /^리믹스$/, /^remixer$/i, /^remixen$/i, /^remezclar$/i, /^remixar$/i];
  for (const page of context.pages()) {
    for (const pattern of patterns) {
      for (const role of ['button', 'link']) {
        try { if (await page.getByRole(role, { name: pattern }).first().isVisible({ timeout: 120 }).catch(() => false)) return true; } catch {}
      }
    }
  }
  return false;
}

async function tryAutoRemix(context) {
  const patterns = [/^remix$/i, /^remix collage$/i, /^重组拼贴$/, /^重新混搭$/, /^混搭$/, /^混合拼贴$/, /^混合拼貼$/, /^混搭拼贴$/, /^混搭拼貼$/, /^リミックス$/, /^리믹스$/, /^remixer$/i, /^remixen$/i, /^remezclar$/i, /^remixar$/i];
  for (const page of context.pages()) {
    for (const pattern of patterns) {
      for (const role of ['button', 'link']) {
        try {
          const locator = page.getByRole(role, { name: pattern }).first();
          if (await locator.isVisible({ timeout: 200 }).catch(() => false)) {
            console.log(`[AUTO] ${t('tryingRemix')}`);
            await locator.click({ timeout: 3000 });
            return true;
          }
        } catch {}
      }
    }
  }
  return false;
}

export async function saveCaptureZip({ kind = 'collage', pinUrl, pinId, title = null, shuffle = null, pin = null, published = null, compatibility = null, textStyles = [], fontAssets = [], fontMap = null, outputPath = null }) {
  const capturesDir = path.join(ROOT, 'captures');
  await fsp.mkdir(capturesDir, { recursive: true });
  const target = outputPath ? path.resolve(outputPath) : path.join(capturesDir, `${pinId}_${stamp()}_CAPTURE.zip`);
  await fsp.mkdir(path.dirname(target), { recursive: true });
  const zip = new AdmZip();
  const metadata = {
    format: 'Pinterest HD Exporter capture', formatVersion: 2, createdAt: new Date().toISOString(), kind,
    pinUrl, pinId, pinTitle: title || bestPinTitle(pin, null), shuffleId: shuffle?.id || null, shuffleVersion: shuffle?.version || null,
    itemCount: Array.isArray(shuffle?.items) ? shuffle.items.length : 0,
    publishedPin: published || (pin ? publishedFromPin(pin) : null),
    compatibility: compatibility || (shuffle ? assessShuffleCompatibility(shuffle) : pin ? assessPin(pin) : null),
    textStyleCount: Array.isArray(textStyles) ? textStyles.length : 0,
    capturedFontAssetCount: Array.isArray(fontAssets) ? fontAssets.length : 0,
    capturedRuntimeFontMapCount: fontMap && typeof fontMap === 'object' ? Object.keys(fontMap).length : 0
  };
  if (shuffle) {
    const wrapper = { resource_response: { status: 'success', code: 0, endpoint_name: 'v3_get_shuffle', data: shuffle } };
    zip.addFile('shuffle.json', Buffer.from(JSON.stringify(wrapper, null, 2), 'utf8'));
  }
  if (pin) zip.addFile('pin.json', Buffer.from(JSON.stringify(normalizedPinCapture(pin, title), null, 2), 'utf8'));
  if (Array.isArray(textStyles) && textStyles.length) zip.addFile('text_styles.json', Buffer.from(JSON.stringify(textStyles, null, 2), 'utf8'));
  if (fontMap && typeof fontMap === 'object' && Object.keys(fontMap).length) zip.addFile('font_map.json', Buffer.from(JSON.stringify(fontMap, null, 2), 'utf8'));
  if (Array.isArray(fontAssets) && fontAssets.length) {
    const manifest = [];
    const storedBySource = new Map();
    let storedCount = 0;
    for (const asset of fontAssets) {
      if (!asset?.dataBase64) continue;
      const sourceKey = String(asset.url || `${asset.fileName || ''}:${asset.dataBase64.slice(0, 64)}`);
      let name = storedBySource.get(sourceKey);
      if (!name) {
        storedCount++;
        const ext = String(asset.fileName || '').match(/\.(ttf|otf|woff2?|bin)$/i)?.[0] || '.bin';
        const base = String(asset.fileName || `font_${storedCount}`)
          .replace(/\.(ttf|otf|woff2?|bin)$/i, '')
          .replace(/[^a-z0-9_-]+/gi, '_')
          .slice(0, 60) || `font_${storedCount}`;
        name = `fonts/${String(storedCount).padStart(2, '0')}_${base}${ext}`;
        zip.addFile(name, Buffer.from(asset.dataBase64, 'base64'));
        storedBySource.set(sourceKey, name);
      }
      manifest.push({ ...asset, dataBase64: undefined, capturePath: name });
    }
    zip.addFile('fonts/manifest.json', Buffer.from(JSON.stringify(manifest, null, 2), 'utf8'));
  }
  zip.addFile('metadata.json', Buffer.from(JSON.stringify(metadata, null, 2), 'utf8'));
  zip.addFile('README.txt', Buffer.from(
`Pinterest HD Exporter capture\r\n\r\n` +
`Capture kind: ${kind}\r\n` +
`Collage captures can be reconstructed from Shuffle layer data.\r\n` +
`Static-image captures store only the Pin image metadata and are exported directly at the highest Pinterest-exposed resolution.\r\n` +
`Browser cookies and the persistent Playwright profile are intentionally excluded.\r\n`, 'utf8'));
  await new Promise((resolve, reject) => zip.writeZip(target, err => err ? reject(err) : resolve()));
  return target;
}

export async function capturePinterest(inputUrl, options = {}) {
  const url = validatePinterestUrl(inputUrl);
  let pinId = pinIdFromUrl(url);
  const timeoutMs = Math.max(30_000, Number(options.timeoutMs || 300_000));
  const profileDir = path.resolve(options.profileDir || path.join(ROOT, 'data', 'pinterest-playwright-profile'));
  await fsp.mkdir(profileDir, { recursive: true });

  let context;
  let settled = false;
  let published = null;
  let pinTitle = null;
  let pinCandidate = null;
  let pinAssessment = null;
  let resolveDetected, rejectDetected;
  const detectedPromise = new Promise((resolve, reject) => { resolveDetected = resolve; rejectDetected = reject; });
  let responseCount = 0;
  let sawCollageMarker = false;
  const pendingShuffles = new Map();
  const fontResourceStore = new Map();
  let runtimeFontMap = null;
  let loginNoticeShown = false;
  const startedAt = Date.now();

  function settle(result) {
    if (settled) return;
    settled = true;
    resolveDetected(result);
  }
  function fail(error) {
    if (settled) return;
    settled = true;
    rejectDetected(error);
  }
  function settleShuffle(shuffle, sourceUrl = null) {
    if (!shuffle || !Array.isArray(shuffle.items) || settled) return false;
    const shuffleId = String(shuffle.id || '');
    if (!pinCandidate) {
      if (shuffleId) pendingShuffles.set(shuffleId, { shuffle, sourceUrl });
      return false;
    }

    // A Pinterest Pin page may load related Collages. Only accept a Shuffle that
    // belongs to the exact target Pin. Collage Pins normally expose pin.shuffle.id.
    if (!shuffleMatchesTargetPin(pinCandidate, shuffle, pinId, sourceUrl)) return false;

    const compatibility = assessShuffleCompatibility(shuffle);
    if (compatibility.status === 'unsupported') { fail(new Error(t('unsupportedNoImage'))); return true; }
    console.log(`[DETECTED] ${t('detectedDetails', { id: shuffle.id || 'unknown', items: shuffle.items.length })}`);
    if (compatibility.singleImageLayer) console.log(`[INFO] ${t('singleLayerCollage')}`);
    if (compatibility.status === 'partial') console.log(`[WARN] ${t('partialSupport')}`); else console.log(`[OK] ${t('supported')}`);
    settle({ kind: 'collage', shuffle, pin: pinCandidate, published, sourceUrl, compatibility });
    return true;
  }

  function rememberPin(pin, sourceUrl = null) {
    if (!pin || String(pin.id || '') !== String(pinId)) return;
    pinCandidate = pin;
    pinAssessment = assessPin(pin);
    published ||= publishedFromPin(pin);
    sawCollageMarker = Boolean(pinAssessment.isCollagePublished || pinCandidate?.shuffle?.id);
    if (pinAssessment.status === 'unsupported' && ['video', 'story'].includes(pinAssessment.kind)) {
      console.log(`[INFO] ${t(pinAssessment.kind === 'video' ? 'videoPinDetected' : 'storyPinDetected')}`);
    }

    const expectedShuffleId = String(pinCandidate?.shuffle?.id || '');
    if (expectedShuffleId && pendingShuffles.has(expectedShuffleId)) {
      const queued = pendingShuffles.get(expectedShuffleId);
      pendingShuffles.delete(expectedShuffleId);
      settleShuffle(queued.shuffle, queued.sourceUrl);
    }
    return sourceUrl;
  }

  console.log(`[BROWSER] ${t('openingPinterest')}`);
  console.log(`[INFO] ${t('loginHint')}`);
  console.log(`[INFO] ${t('autoHint')}`);

  try {
    context = await chromium.launchPersistentContext(profileDir, { headless: false, viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1.5 });
  } catch (e) {
    const msg = e?.message || String(e);
    if (/Executable doesn't exist|browserType\.launch/i.test(msg)) throw new Error(t('browserMissing'));
    throw e;
  }

  await installPinterestTextCanvasProbe(context).catch(() => {});

  const onFontResponse = response => { rememberFontResponse(response, fontResourceStore).catch(() => {}); };
  context.on('response', onFontResponse);

  const onRuntimeScriptResponse = response => {
    const job = (async () => {
      if (runtimeFontMap) return;
      const req = response.request();
      if (req.resourceType() !== 'script') return;
      const responseUrl = response.url();
      if (!/^https:\/\/s\.pinimg\.com\/webapp\//i.test(responseUrl)) return;
      try {
        if (!response.ok()) return;
        const body = await response.body();
        if (!body?.length || body.length > 8 * 1024 * 1024) return;
        const parsed = parsePinterestFontMapFromScript(body.toString('utf8'));
        if (parsed) runtimeFontMap = parsed;
      } catch {}
    })();
    job.catch(() => {});
  };
  context.on('response', onRuntimeScriptResponse);

  const onResponse = response => {
    const job = (async () => {
      if (settled) return;
      const request = response.request();
      const type = request.resourceType();
      const responseUrl = response.url();
      const interesting = type === 'xhr' || type === 'fetch' || type === 'document' || /shuffles|PinResource|ApiResource/i.test(responseUrl);
      if (!interesting) return;
      responseCount++;
      try {
        const headers = await response.allHeaders().catch(() => ({}));
        const ct = String(headers['content-type'] || '').toLowerCase();
        if (!(ct.includes('json') || ct.includes('text') || ct.includes('html') || type === 'xhr' || type === 'fetch' || type === 'document')) return;
        const body = await response.body();
        if (body.length > 24 * 1024 * 1024) return;
        const text = body.toString('utf8');

        let json = null;
        try { json = JSON.parse(text); } catch {}
        const pin = json ? findPinInJson(json, pinId) : findPinInText(text, pinId);
        if (pin) rememberPin(pin, responseUrl);

        const shuffle = json ? findShuffleInJson(json) : null;
        if (shuffle && Array.isArray(shuffle.items)) settleShuffle(shuffle, responseUrl);
      } catch {}
    })();
    job.catch(() => {});
  };
  context.on('response', onResponse);

  const page = context.pages()[0] || await context.newPage();
  try {
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120_000 });
    const finalUrl = new URL(page.url());
    const finalId = pinIdFromUrl(finalUrl);
    if (finalId !== 'unknown-pin') pinId = finalId;
    const html = await page.content().catch(() => '');
    if (html) {
      rememberPin(findPinInText(html, pinId), page.url());
      if (!pinTitle) pinTitle = findPinTitleInText(html, pinCandidate);
    }
  } catch (e) { console.log(`[WARN] ${e?.message || e}`); }

  let remixOpened = false;
  const probe = async () => {
    if (settled) return;
    const login = await isLoginPage(context).catch(() => false);
    if (login) {
      if (!loginNoticeShown) { console.log(`[WAIT] ${t('waitingLogin')}`); loginNoticeShown = true; }
      return;
    }
    const elapsed = Date.now() - startedAt;

    // Standard static image Pins should never click a Remix control from a related
    // recommendation. Once the exact target PinResource is known, export it directly.
    if (pinCandidate && pinAssessment?.status === 'supported' && pinAssessment.kind === 'image' && !sawCollageMarker && elapsed >= 4_000) {
      console.log(`[DETECTED] ${t('staticImageDetected', { width: pinAssessment.image.width, height: pinAssessment.image.height })}`);
      settle({ kind: 'image', pin: pinCandidate, published: publishedFromPin(pinCandidate), sourceUrl: page.url(), compatibility: pinAssessment });
      return;
    }

    // Give actual Collage Pins a chance to expose Shuffle data. Remix is a fallback.
    // If the main Pin is not known yet, try after a short delay; once a normal static
    // target Pin is known we intentionally do not click unrelated Remix controls.
    if (!remixOpened && ((pinCandidate && sawCollageMarker) || (!pinCandidate && elapsed >= 8_000))) {
      remixOpened = await tryAutoRemix(context).catch(() => false);
    }

    // Some Collage-looking Pins expose only the final flattened image. Prefer Shuffle for ~20 s, then fall back to the published image.
    if (pinCandidate && pinAssessment?.status === 'supported' && pinAssessment.kind === 'flat-collage' && elapsed >= 20_000) {
      console.log(`[WARN] ${t('flatCollageFallback')}`);
      settle({ kind: 'image', pin: pinCandidate, published: publishedFromPin(pinCandidate), sourceUrl: page.url(), compatibility: pinAssessment, flatCollageFallback: true });
      return;
    }

    if (pinAssessment?.status === 'unsupported' && elapsed >= 8_000) {
      if (pinAssessment.kind === 'video') fail(new Error(t('unsupportedVideoPin')));
      else if (pinAssessment.kind === 'story') fail(new Error(t('unsupportedStoryPin')));
      return;
    }

    if (elapsed >= 30_000 && !pinCandidate && !sawCollageMarker && !remixOpened) {
      const hasRemix = await hasRemixControl(context).catch(() => false);
      if (!hasRemix) fail(new Error(t('unsupportedPin')));
    }
  };
  const probeTimer = setInterval(probe, 3000);
  setTimeout(probe, 2000);

  let result;
  try {
    const browserClosedPromise = new Promise((_, reject) => context.once('close', () => { if (!settled) reject(new Error(t('browserClosed'))); }));
    result = await Promise.race([
      detectedPromise,
      browserClosedPromise,
      new Promise((_, reject) => setTimeout(() => reject(new Error(t('detectionTimeout', { seconds: Math.round(timeoutMs / 1000) }))), timeoutMs))
    ]);

    const livePinTitle = await discoverPinTitle(page, result?.pin || pinCandidate).catch(() => null);
    if (livePinTitle) pinTitle = livePinTitle;
    if (pinTitle) console.log(`[TITLE] ${t('pinTitleDetected', { title: pinTitle })}`);

    if (result?.kind === 'collage' && (result.shuffle?.items || []).some(item => item?.item_type === 2 && item?.text?.text)) {
      console.log(`[FONT] ${t('fontInspecting')}`);
      try {
        const opened = await tryAutoRemix(context).catch(() => false);
        if (opened) await new Promise(resolve => setTimeout(resolve, 1800));
        const domStyles = await discoverTextStyles(context, result.shuffle, { timeoutMs: 3_000, fontMap: runtimeFontMap });
        const canvasStyles = await discoverPinterestTextCanvases(context, result.shuffle, { timeoutMs: 8_000, fontMap: runtimeFontMap });
        const canvasById = new Map(canvasStyles.map(x => [String(x.itemId || ''), x]));
        const textStyles = domStyles.map(style => canvasById.get(String(style.itemId || '')) ? { ...style, ...canvasById.get(String(style.itemId || '')) } : style);
        for (const row of canvasStyles) if (!textStyles.some(x => String(x.itemId || '') === String(row.itemId || ''))) textStyles.push(row);
        // Give font requests triggered by Remix a brief bounded settle window.
        await new Promise(resolve => setTimeout(resolve, 800));
        const fontAssets = selectFontAssets(result.shuffle, textStyles, fontResourceStore, runtimeFontMap);
        result.textStyles = textStyles;
        result.fontAssets = fontAssets;
        result.fontMap = runtimeFontMap;
        const high = textStyles.filter(x => x.confidence === 'high').length;
        const exactCanvas = textStyles.filter(x => x.confidence === 'exact-canvas' || x.source === 'pinterest-canvas-probe').length;
        console.log(`[FONT] ${t('fontInspectResultV14', { styles: textStyles.length, high, canvas: exactCanvas, assets: fontAssets.length })}`);
      } catch (e) {
        console.log(`[WARN] ${t('fontInspectFailed', { error: e?.message || e })}`);
      }
    }
    await new Promise(resolve => setTimeout(resolve, 400));
  } finally {
    clearInterval(probeTimer);
    context.off('response', onResponse);
    context.off('response', onFontResponse);
    context.off('response', onRuntimeScriptResponse);
    await context.close().catch(() => {});
  }

  return {
    pinUrl: page.url() || url.href,
    pinId,
    title: pinTitle || bestPinTitle(result.pin || pinCandidate, null),
    kind: result.kind,
    shuffle: result.shuffle || null,
    pin: result.pin || pinCandidate || null,
    published: result.published || published,
    sourceUrl: result.sourceUrl,
    responseCount,
    compatibility: result.compatibility,
    flatCollageFallback: Boolean(result.flatCollageFallback),
    textStyles: result.textStyles || [],
    fontAssets: result.fontAssets || [],
    fontMap: result.fontMap || runtimeFontMap || null
  };
}

// Backwards-compatible alias retained for existing integrations.
export const captureShuffle = capturePinterest;
