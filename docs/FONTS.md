# Pinterest Collage Text and Fonts — v1.0.0

## Key finding

Pinterest Collage text is not ordinary DOM text. In the current Pinterest Web renderer captured by this project, a text layer is processed by selecting a font from `font_type`, loading it through `FontFace`, drawing into a dedicated Canvas with `CanvasRenderingContext2D.fillText()`, converting that Canvas into a bitmap, and finally composing the bitmap as a Collage layer.

Therefore `getComputedStyle()` is only supporting evidence and cannot prove which font actually produced the Collage glyphs.

## v1.0.0 recovery path

### 1. Observe Pinterest's own Canvas text rendering

Before Pinterest page scripts run, Capture installs a Canvas probe that observes `fillText()`. For matching text layers it records:

- the exact `ctx.font` string;
- fill style, alignment and baseline;
- Canvas dimensions;
- the final PNG bitmap produced by Pinterest for that text layer;
- page URL and capture time.

That bitmap becomes the visual ground truth used during rendering.

### 2. Runtime font table and font resources

The project also captures the current `font_type → family → fontFile` table from `s.pinimg.com/webapp/...` bundles and actual TTF/OTF/WOFF responses requested by Remix. The built-in 0–49 table remains a fallback only.

### 3. Binary FontFace loading

The renderer prefers strongly matched font bytes already captured by the live browser session; otherwise it uses the font file named by Pinterest's current runtime map. Bytes are registered using `FontFace(family, ArrayBuffer)` under an isolated internal family, avoiding Blob-URL/CORS ambiguity, second network fetches, and collisions with same-named system fonts.

### 4. Pixel verification, not just `load()`

A successful `FontFace.load()` does not prove that the final Canvas glyphs match Pinterest. v1.0.0 first renders at Pinterest's native text-raster scale and compares that result pixel-by-pixel against the text bitmap captured from Remix.

```text
match
→ verified-highres-font
→ render the same proven font at a higher raster scale

mismatch
→ captured-pinterest-raster
→ use Pinterest's own text bitmap instead of silently accepting a default font
```

This prevents the previous failure mode where logs looked successful while the final output still used visually incorrect fallback glyphs.

## Pinterest text model retained

The renderer also mirrors the current observed Pinterest Web model for:

- weight 700 when the mapped family label contains `Bold`, otherwise 400;
- `font_size`;
- `color_hex` and optional `background_color_hex`;
- alignment 0/1/2;
- `300 × textScale` wrapping width;
- `10 × textScale` horizontal padding;
- Canvas `ideographic` baseline;
- measured font bounding-box line height;
- connected rounded backgrounds;
- outer scale, offset, rotation and alpha transforms.

## Diagnostics

Inspect:

```text
render_report.json → render.fontDiagnostics
```

Important fields include `pinterestCanvasFont`, `source`, `status`, `nativeRasterComparison`, and `renderStrategy`.

Preferred:

```text
verified-highres-font
```

Fidelity fallback:

```text
captured-pinterest-raster
```

Less certain:

```text
unverified-highres-font
fallback-font
```

## Quality boundary

`captured-pinterest-raster` prioritizes exact Pinterest appearance, but it is still a raster captured at Pinterest's own native text scale, so it may become slightly soft when the final Collage is much larger. Only `verified-highres-font` provides both verified glyph parity and higher-resolution re-rasterization.

Pinterest Collage/Shuffle and its Web renderer are private implementation details rather than a stable public API, so future changes may require updates.
