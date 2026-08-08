// Pinterest Collage text font map observed in Pinterest Web's current Shuffle renderer.
// Font files are loaded from https://s.pinimg.com/story_pins/fonts/<fontFile>.
// IDs 0, 1 and 9 intentionally have no Pinterest-hosted font file in the observed map.
export const PINTEREST_FONT_MAP = Object.freeze({
  0: { family: 'Helvetica', fontFile: null },
  1: { family: 'Times New Roman', fontFile: null },
  2: { family: 'Courier New', fontFile: 'Courier-New-Bold.ttf' },
  3: { family: 'Roboto Slab', fontFile: 'RobotoSlab-Medium.ttf' },
  4: { family: 'Playfair', fontFile: 'PlayfairDisplay-Bold.ttf' },
  5: { family: 'Shadows Into Light', fontFile: 'ShadowsIntoLight-Regular.ttf' },
  6: { family: 'Yellowtail', fontFile: 'Yellowtail-Regular.ttf' },
  7: { family: 'Bangers', fontFile: 'Bangers-Regular.ttf' },
  8: { family: 'Bungee Shade', fontFile: 'BungeeShade-Regular.ttf' },
  9: { family: 'Brand Hashtag', fontFile: null },
  10: { family: 'Black Letter', fontFile: 'UnifrakturMaguntia-Regular.ttf' },
  11: { family: 'Condensed Bold', fontFile: 'Anton-Regular.ttf' },
  12: { family: 'Osward', fontFile: 'Oswald-VariableFont_wght.ttf' },
  13: { family: 'Slab Serif', fontFile: 'AlfaSlabOne-Regular.ttf' },
  14: { family: 'Art Nouveau', fontFile: 'Amarante-Regular.ttf' },
  15: { family: 'Copied Font', fontFile: 'RubikDistressed-Regular.ttf' },
  16: { family: 'Ornamental', fontFile: 'Sancreek-Regular.ttf' },
  17: { family: 'Spikey Weird', fontFile: 'RubikBeastly-Regular.ttf' },
  18: { family: 'Alex Brush', fontFile: 'AlexBrush-Regular.ttf' },
  19: { family: 'VT323', fontFile: 'VT323-Regular.ttf' },
  20: { family: 'Courier Prime', fontFile: 'CourierPrime-Regular.ttf' },
  21: { family: 'Courier Prime Italic', fontFile: 'CourierPrime-Italic.ttf' },
  22: { family: 'Courier Prime Bold', fontFile: 'CourierPrime-Bold.ttf' },
  23: { family: 'Grandstander', fontFile: 'Grandstander-VariableFont_wght.ttf' },
  24: { family: 'Grandstander Bold', fontFile: 'Grandstander-VariableFont_wght.ttf' },
  25: { family: 'Chakra', fontFile: 'ChakraPetch-Regular.ttf' },
  26: { family: 'Chakra Bold', fontFile: 'ChakraPetch-Bold.ttf' },
  27: { family: 'Hepta Slab', fontFile: 'HeptaSlab-VariableFont_wght.ttf' },
  28: { family: 'Hepta Slab Bold', fontFile: 'HeptaSlab-VariableFont_wght.ttf' },
  29: { family: 'Janitor', fontFile: 'Janitor.ttf' },
  30: { family: 'Lexend Peta', fontFile: 'LexendPeta-Bold.ttf' },
  31: { family: 'Luckiest Guy', fontFile: 'LuckiestGuy-Regular.ttf' },
  32: { family: 'Martian Mono', fontFile: 'MartianMono-VariableFont_wdth,wght.ttf' },
  33: { family: 'Martian Mono Bold', fontFile: 'MartianMono-VariableFont_wdth,wght.ttf' },
  34: { family: 'Meddon', fontFile: 'Meddon.ttf' },
  35: { family: 'Mister Firley', fontFile: 'Mister-Firley.otf' },
  36: { family: 'New Rocker', fontFile: 'NewRocker-Regular.ttf' },
  37: { family: 'Old Standard TT', fontFile: 'OldStandardTT-Regular.ttf' },
  38: { family: 'Old Standard TT Italic', fontFile: 'OldStandardTT-Italic.ttf' },
  39: { family: 'Old Standard TT Bold', fontFile: 'OldStandardTT-Bold.ttf' },
  40: { family: 'Pixel', fontFile: 'Silkscreen-Regular.ttf' },
  41: { family: 'Quicksand', fontFile: 'Quicksand-VariableFont_wght.ttf' },
  42: { family: 'Quicksand Bold', fontFile: 'Quicksand-VariableFont_wght.ttf' },
  43: { family: 'Unbounded', fontFile: 'Unbounded-VariableFont_wght.ttf' },
  44: { family: 'Unbounded Bold', fontFile: 'Unbounded-VariableFont_wght.ttf' },
  45: { family: 'Graphik Bold Italic', fontFile: 'Graphik-Bold-Italic.otf' },
  46: { family: 'Publico Banner Bold', fontFile: 'Publico-Banner-Bold.otf' },
  47: { family: 'Publico Banner Ultra Italic', fontFile: 'Publico-Banner-Ultra-Italic.otf' },
  48: { family: 'Graphik XCondensed Black', fontFile: 'Graphik-XCond-Black.otf' },
  49: { family: 'Lemon Yellow Sun Extra Bold', fontFile: 'Lemon-Yellow-Sun-Extra-Bold.otf' }
});

function inferredFace(entry = {}) {
  const label = `${entry.family || ''} ${entry.fontFile || ''}`;
  const style = /italic/i.test(label) ? 'italic' : 'normal';
  let weight = '400';
  if (/black|ultra|extra[- ]?bold/i.test(label)) weight = '900';
  else if (/bold/i.test(label)) weight = '700';
  else if (/medium/i.test(label)) weight = '500';
  const variable = /VariableFont/i.test(entry.fontFile || '');
  return { weight, style, variable };
}

export function getPinterestFont(fontType) {
  const id = Number(fontType ?? 0);
  const entry = PINTEREST_FONT_MAP[id];
  const base = entry || PINTEREST_FONT_MAP[0];
  return { id, ...base, ...inferredFace(base), known: Boolean(entry) };
}

export function analyzeTextFonts(shuffle, runtimeMap = null) {
  const fonts = [];
  for (const [index, item] of (shuffle?.items || []).entries()) {
    if (item?.item_type !== 2 || !item?.text) continue;
    const font = getPinterestFontFromMap(item.text.font_type, runtimeMap);
    fonts.push({
      index,
      itemId: item.id || null,
      text: String(item.text.text || ''),
      fontType: font.id,
      family: font.family,
      fontFile: font.fontFile,
      known: font.known,
      colorHex: item.text.color_hex || null,
      backgroundColorHex: item.text.background_color_hex || null,
      fontSize: item.text.font_size ?? null,
      alignment: item.text.alignment ?? null
    });
  }
  return fonts;
}

function decodeJsString(raw) {
  try { return JSON.parse(`"${String(raw).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`); }
  catch { return String(raw).replace(/\\"/g, '"').replace(/\\\\/g, '\\'); }
}

/**
 * Extract the font table from Pinterest's currently loaded Web Collage renderer.
 * The observed bundle encodes entries as:
 *   20:{family:"Courier Prime",fontFile:"CourierPrime-Regular.ttf"}
 * This is best-effort runtime introspection, not a public Pinterest API contract.
 */
export function parsePinterestFontMapFromScript(text) {
  const s = String(text || '');
  if (!s || !/CourierPrime-Regular\.ttf|story_pins\/fonts|fontFile/.test(s)) return null;
  const map = {};
  const re = /(\d{1,3}):\{family:"((?:\\.|[^"\\])*)",fontFile:(null|"((?:\\.|[^"\\])*)")\}/g;
  let m;
  while ((m = re.exec(s))) {
    const id = Number(m[1]);
    if (!Number.isInteger(id) || id < 0 || id > 999) continue;
    const family = decodeJsString(m[2]);
    const fontFile = m[3] === 'null' ? null : decodeJsString(m[4]);
    if (!family) continue;
    map[id] = { family, fontFile };
  }
  return Object.keys(map).length >= 10 ? map : null;
}

export function normalizePinterestFontMap(runtimeMap = null) {
  const source = runtimeMap && typeof runtimeMap === 'object' ? runtimeMap : {};
  const merged = {};
  for (const [id, entry] of Object.entries(PINTEREST_FONT_MAP)) merged[id] = { ...entry, source: 'static-font-map' };
  for (const [id, entry] of Object.entries(source)) {
    if (!entry || typeof entry !== 'object' || !entry.family) continue;
    merged[String(Number(id))] = { family: String(entry.family), fontFile: entry.fontFile ? String(entry.fontFile) : null, source: 'captured-runtime-font-map' };
  }
  return merged;
}

export function getPinterestFontFromMap(fontType, runtimeMap = null) {
  const id = Number(fontType ?? 0);
  const map = normalizePinterestFontMap(runtimeMap);
  const entry = map[id] || map[0] || PINTEREST_FONT_MAP[0];
  return { id, ...entry, ...inferredFace(entry), known: Boolean(map[id]), source: entry.source || (runtimeMap?.[id] ? 'captured-runtime-font-map' : 'static-font-map') };
}
