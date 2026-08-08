# Rendering Model

This document describes the current reconstruction model implemented by `src/render.mjs`.

> The behavior below is based on observed Pinterest Web client data/code and successful real-world captures. It is not an official Pinterest API specification and may change.

## Coordinate system

The observed Web Collage renderer uses a logical width basis of `375`.

For output Canvas size `W × H`:

```text
k = W / 375

centerX = W / 2
centerY = H / 2

x = centerX + settings.offset.x * k
y = centerY + settings.offset.y * k

renderScale = settings.scale * k
```

This is important: both X and Y logical offsets scale from **output width**, not independently from width/height.

## Layer order

The current implementation treats `shuffle.items[]` array order as the compositing order, from earlier/lower layers to later/upper layers.

## Image source selection

Two concepts are separated:

1. **Reference metadata** — used to reproduce Pinterest's logical layout sizing.
2. **HQ source asset** — used for actual pixel data where available.

The renderer prefers high-resolution Pinterest-exposed assets such as `images.originals` for HQ output, while preserving logical geometry derived from smaller variants used by the Web renderer.

## Logical image size

Observed Web behavior normalizes an image/cutout so the logical longest edge is at most approximately 320 units before applying item scale.

The implementation therefore:

1. starts from a compatible reference image variant;
2. applies bitmap mask bounds to the logical width/height;
3. downsizes the logical dimensions so the longest edge is at most 320;
4. multiplies those logical dimensions by `settings.scale × (W/375)`.

This prevents HQ source pixel dimensions from changing the intended layout size.

## Bitmap masks

For `bitmap_mask.mask_bounds`:

```text
mask_bounds[0] = normalized crop offset [x, y]
mask_bounds[1] = normalized crop size   [w, h]
```

The current pipeline:

1. crops the source using those normalized bounds;
2. loads `mask_image` (base64 PNG) or a mask URL where available;
3. composites the mask with `destination-in`;
4. uses the resulting transparent bitmap as the layer source.

The renderer includes a compatibility path for masks encoded as black intensity instead of directly useful alpha.

## Rotation and flip

The current renderer supports:

- Z rotation;
- common X/Y π-radian flip representations;
- opacity via `settings.alpha`.

Complex 3D/perspective transforms are not currently modeled.

## Text

Text reconstruction follows the currently observed Pinterest Web Collage renderer rather than a generic Canvas approximation.

The renderer resolves `font_type` through a captured runtime font map when available, otherwise the built-in compatibility map. It then uses the mapped Pinterest font resource where available. The current observed text model includes:

- family/file selection from `font_type`;
- weight 700 when the mapped family label contains `Bold`, otherwise 400;
- `font_size`, `color_hex`, optional `background_color_hex`;
- left/center/right alignment;
- wrap width of `300 × textScale`;
- horizontal padding of `10 × textScale`;
- Canvas `ideographic` baseline;
- line height from measured font bounding boxes;
- connected rounded backgrounds for adjacent lines.

Reference rendering preserves Pinterest's observed normalized raster model. HQ targets keep the same logical geometry but rasterize text at a higher useful resolution to avoid intentionally carrying low-resolution glyph sampling into 4K output.

See `FONTS.md` for runtime font-table capture and diagnostics.

## Effects and unsupported masks

If an item contains effects that v1.0.0 does not reproduce, the renderer emits a warning and continues.

If an item uses an unsupported Bezier/vector mask, the current fallback uses the source without applying that mask and records a warning.

This behavior is deliberate: it is better to produce a visible result with an explicit warning than silently drop the entire layer.

## Resolution quality

A high output Canvas does not guarantee every source layer is natively large enough.

`analysis.json` estimates a quality ratio for image layers:

```text
qualityRatio = min(effectiveOriginalWidth / displayWidth,
                   effectiveOriginalHeight / displayHeight)
```

Interpretation:

- `>= 1`: source pixels are sufficient for the estimated final display size;
- `< 1`: the layer will be enlarged/interpolated.

## Published reference comparison

When the published Pin image can be found, the renderer can compute:

- mean absolute error (MAE);
- RMSE;
- percentage of pixels whose maximum channel difference is <= 8;
- a visual diff image amplified ×4.

These metrics are useful for validating geometry, but do not imply semantic equivalence for unsupported effects/text rendering.
