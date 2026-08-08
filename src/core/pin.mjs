function normalizeHtmlJsonText(value) {
  return String(value || '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\\u002F/gi, '/').replace(/\\\//g, '/');
}

function decodeHtmlEntities(value) {
  return String(value || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

function stripPinterestSuffix(value) {
  return String(value || '')
    .replace(/\s*[|·\-–—]\s*Pinterest\s*$/i, '')
    .replace(/^Pinterest\s*[|·\-–—]\s*/i, '')
    .trim();
}

function looksLikePinterestUiLabel(title) {
  const s = String(title || '').trim();
  if (!s) return true;
  if (/^Pinterest(?:\s+(?:Collage|Image|Pin))?$/i.test(s)) return true;
  if (/^(?:收藏到|保存到|儲存到|Save(?:d)?\s+to|Save\s+to\s+board|Guardar\s+en|Guardar\s+no|Salva\s+in|Enregistrer\s+dans|Speichern\s+in|Opslaan\s+in|Salvar\s+em|保存先|保存するボード|저장(?:할)?\s*(?:보드|위치)?|Сохранить\s+в)\b/i.test(s)) return true;
  if (/^(?:Follow|Following|关注|追蹤|关注者|分享|Share|Remix|Remix collage|重组拼贴|混搭|下载|Download)$/i.test(s)) return true;
  return false;
}

export function cleanPinTitle(value) {
  let title = decodeHtmlEntities(value)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  title = stripPinterestSuffix(title);
  if (!title || looksLikePinterestUiLabel(title)) return null;
  return title;
}

export function bestPinTitle(pin, pageTitle = null) {
  // Only fields that are expected to represent the Pin itself belong here.
  // rich_summary.display_name is deliberately excluded: it can represent a source,
  // board/product label, or other UI-adjacent metadata rather than the Pin title.
  const candidates = [
    pageTitle,
    pin?.closeup_unified_title,
    pin?.grid_title,
    pin?.title,
    pin?.seo_title
  ];
  for (const value of candidates) {
    const cleaned = cleanPinTitle(value);
    if (cleaned) return cleaned;
  }
  return null;
}

export function findPinTitleInText(text, pin = null) {
  const source = String(text || '');

  // Highest-confidence static HTML evidence: Pinterest's semantic Pin title wrapper.
  // Do not fall back to arbitrary <h1> tags: save/board overlays can also contain H1s.
  const wrapper = source.match(/data-test-id=["']pin-title-wrapper["'][^>]*>[\s\S]{0,5000}?<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  if (wrapper) {
    const title = cleanPinTitle(wrapper[1]);
    if (title) return title;
  }

  // PinResource fields are safer than arbitrary page headings.
  const metadataTitle = bestPinTitle(pin, null);
  if (metadataTitle) return metadataTitle;

  // og:title is last-resort page metadata. Generic Pinterest/UI labels are rejected.
  const og = source.match(/<meta\b[^>]*(?:property|name)=["']og:title["'][^>]*content=["']([^"']+)["'][^>]*>/i)
    || source.match(/<meta\b[^>]*content=["']([^"']+)["'][^>]*(?:property|name)=["']og:title["'][^>]*>/i);
  return cleanPinTitle(og?.[1] || null);
}

export function bestPinImage(pin) {
  const images = pin?.images || {};
  const preferred = images.orig || images.originals;
  if (preferred?.url && Number(preferred.width) > 0 && Number(preferred.height) > 0) return { ...preferred, key: images.orig ? 'orig' : 'originals' };
  const candidates = Object.entries(images)
    .filter(([, v]) => v?.url && Number(v.width) > 0 && Number(v.height) > 0)
    .map(([key, v]) => ({ ...v, key }))
    .sort((a, b) => Number(b.width) * Number(b.height) - Number(a.width) * Number(a.height));
  return candidates[0] || null;
}

export function assessPin(pin) {
  if (!pin || typeof pin !== 'object') return { status: 'unsupported', kind: 'unknown', reason: 'missing-pin' };
  const image = bestPinImage(pin);
  const isVideo = Boolean(pin.is_video || pin.is_playable || pin.videos || pin.video_list || pin.video_status);
  const isStory = Boolean(pin.story_pin_data || pin.story_pin_data_id || pin.type === 'story');
  const isCollagePublished = pin.method === 'shuffles_composer' || pin.creative_type === 'COLLAGE';
  if (isVideo) return { status: 'unsupported', kind: 'video', reason: 'video', image, isCollagePublished };
  if (isStory) return { status: 'unsupported', kind: 'story', reason: 'story', image, isCollagePublished };
  if (!image) return { status: 'unsupported', kind: 'unknown', reason: 'no-image', image: null, isCollagePublished };
  return {
    status: 'supported',
    kind: isCollagePublished ? 'flat-collage' : 'image',
    reason: null,
    image,
    isCollagePublished,
    method: pin.method || null
  };
}

function looksLikePinObject(value, pinId) {
  if (!value || typeof value !== 'object') return false;
  const id = String(value.id || '');
  if (pinId && id !== String(pinId)) return false;
  if (!value.images || typeof value.images !== 'object') return false;
  return Boolean(value.type === 'pin' || value.node_id || value.method || value.is_video !== undefined || value.is_playable !== undefined);
}

export function findPinInJson(value, pinId = null, seen = new Set()) {
  if (!value || typeof value !== 'object' || seen.has(value)) return null;
  seen.add(value);
  if (looksLikePinObject(value, pinId)) return value;
  const rr = value?.resource_response;
  if (rr?.endpoint_name === 'v3_get_pin' && looksLikePinObject(rr.data, pinId)) return rr.data;
  if (Array.isArray(value)) {
    for (const child of value) {
      const found = findPinInJson(child, pinId, seen);
      if (found) return found;
    }
  } else {
    for (const child of Object.values(value)) {
      if (child && typeof child === 'object') {
        const found = findPinInJson(child, pinId, seen);
        if (found) return found;
      }
    }
  }
  return null;
}

export function findPinInText(text, pinId = null) {
  const source = normalizeHtmlJsonText(text);
  try {
    const json = JSON.parse(source);
    const found = findPinInJson(json, pinId);
    if (found) return found;
  } catch {}

  const scriptRegex = /<script\b[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptRegex.exec(source))) {
    try {
      const json = JSON.parse(match[1]);
      const found = findPinInJson(json, pinId);
      if (found) return found;
    } catch {}
  }
  return null;
}

export function shuffleMatchesTargetPin(pin, shuffle, pinId = null, sourceUrl = null) {
  if (!pin || !shuffle) return false;
  const expected = String(pin?.shuffle?.id || '');
  const actual = String(shuffle?.id || '');
  if (expected) return Boolean(actual) && actual === expected;
  const assessment = assessPin(pin);
  if (!assessment.isCollagePublished) return false;
  if (!pinId || !sourceUrl) return false;
  let decoded = String(sourceUrl);
  try { decoded = decodeURIComponent(decoded); } catch {}
  return decoded.includes(`/pin/${pinId}/`) || decoded.includes(String(pinId));
}

export function normalizedPinCapture(pin, pinTitle = null) {
  const assessment = assessPin(pin);
  return {
    id: String(pin?.id || ''),
    type: pin?.type || 'pin',
    title: bestPinTitle(pin, pinTitle),
    method: pin?.method || null,
    creative_type: pin?.creative_type || null,
    is_video: Boolean(pin?.is_video),
    is_playable: Boolean(pin?.is_playable),
    story_pin_data: pin?.story_pin_data ? { present: true } : null,
    images: pin?.images || {},
    assessment
  };
}
