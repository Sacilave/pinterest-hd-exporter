export function findShuffleInJson(value) {
  if (!value || typeof value !== 'object') return null;
  if (value?.resource_response?.endpoint_name === 'v3_get_shuffle' && Array.isArray(value?.resource_response?.data?.items)) {
    return value.resource_response.data;
  }
  if (value?.endpoint_name === 'v3_get_shuffle' && Array.isArray(value?.data?.items)) return value.data;
  if (Array.isArray(value?.items) && value?.id && (value?.version || value?.effect_data)) return value;
  if (Array.isArray(value)) {
    for (const entry of value) {
      const found = findShuffleInJson(entry);
      if (found) return found;
    }
  } else {
    for (const child of Object.values(value)) {
      if (child && typeof child === 'object') {
        const found = findShuffleInJson(child);
        if (found) return found;
      }
    }
  }
  return null;
}

export function assessShuffleCompatibility(shuffle) {
  if (!shuffle || !Array.isArray(shuffle.items)) {
    return { status: 'unsupported', reason: 'missing-items', totalItems: 0, imageLayers: 0, textLayers: 0, unknownLayers: 0, bitmapMasks: 0, bezierMasks: 0, effects: 0, missingImages: 0, singleImageLayer: false };
  }
  let imageLayers = 0, textLayers = 0, unknownLayers = 0, bitmapMasks = 0, bezierMasks = 0, effects = 0, missingImages = 0;
  for (const item of shuffle.items) {
    const s = item?.settings || {};
    if (item?.item_type === 1 || item?.item_type === 3) {
      imageLayers++;
      if (item?.bitmap_mask?.mask_bounds) bitmapMasks++;
      if (item?.mask) bezierMasks++;
      const hasImage = Boolean(item?.images && Object.keys(item.images).length) || Boolean(item?.shuffle_asset?.cutout_images) || Boolean(item?.shuffle_asset?.source_images);
      if (!hasImage) missingImages++;
    } else if (item?.item_type === 2) {
      textLayers++;
    } else {
      unknownLayers++;
    }
    effects += Array.isArray(s.effects) ? s.effects.length : 0;
  }
  let status = 'supported';
  let reason = null;
  if (imageLayers === 0) { status = 'unsupported'; reason = 'no-image-layers'; }
  else if (unknownLayers > 0 || bezierMasks > 0 || effects > 0 || missingImages > 0) status = 'partial';
  return {
    status, reason, totalItems: shuffle.items.length, imageLayers, textLayers, unknownLayers,
    bitmapMasks, bezierMasks, effects, missingImages,
    singleImageLayer: imageLayers === 1 && textLayers === 0 && unknownLayers === 0
  };
}
