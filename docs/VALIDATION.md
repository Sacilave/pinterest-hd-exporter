# Validation Status — v1.0.0

This document distinguishes demonstrated behavior from live Pinterest behavior that still depends on the user's account/session and Pinterest's private Web implementation.

## Previously demonstrated real Collage path

A real captured Pinterest Collage containing **33 items** has already been used to produce a **3840×2160 PNG** successfully. The fixture characteristics were:

```text
status: supported
totalItems: 33
imageLayers: 31
textLayers: 2
bitmapMasks: 28
bezierMasks: 0
effects: 0
unknownLayers: 0
missingImages: 0
```

v1.0.0 keeps the validated layer geometry/Bitmap-Mask path and extends text, batch and interactive behavior around it.

## v1.0.0 repository checks

Completed checks include:

- Node syntax checks for CLI, i18n, Pin/Shuffle/font/text/batch/capture modules, renderer, Doctor and portable packager;
- repository Smoke Test;
- single-image Collage acceptance;
- standard static-image Pin classification;
- video Pin rejection;
- exact target Pin/Shuffle association and unrelated-Carousel/related-Collage rejection;
- batch URL extraction, markdown URL extraction, deduplication and result summary;
- 50-entry fallback font table;
- extraction of the current 50-entry font table from a previously captured real Pinterest Web renderer bundle;
- runtime font-map precedence over the built-in compatibility table;
- reuse of one captured font resource by multiple text layers;
- Chinese/English UI strings;
- README/document local-link checks;
- GitHub Actions / issue-template YAML parsing;
- `.gitignore` checks for runtime/private data;
- portable packaging smoke checks;
- final archive integrity checks before release packaging.

## Font-model validation

The real Pinterest Web bundle shows that Collage text is rasterized into a bitmap through Canvas `fillText()` rather than ordinary DOM text. v1.0.0 therefore adds a Remix Canvas probe that captures Pinterest's own `ctx.font` string and final text bitmap and uses it as visual ground truth.

The known real fixture uses `font_type 20`, mapped by the captured Pinterest bundle to:

```text
Courier Prime → CourierPrime-Regular.ttf
```

The renderer now loads font bytes through binary `FontFace(ArrayBuffer)`, re-renders at Pinterest's native text-raster scale, and performs a pixel comparison against the captured Pinterest bitmap. High-resolution re-rendering is used only after this verification; otherwise the exact Pinterest text bitmap is used to avoid a silent default-font fallback.

## Live validation that cannot be completed without a real Pinterest session

### Runtime font-map/font-resource capture

The capture process now listens to the actual Pinterest Web JavaScript and font requests. This requires a live Pinterest page, and login/account experiments can influence which bundle/editor path is served. Users should test at least one Collage containing a distinctive non-system font and inspect:

```text
render_report.json → render.fontDiagnostics
```

Preferred result:

```text
mapSource: captured-runtime-font-map
source: captured-remix-font   (or runtime-map-pinterest-font)
status: loaded
```

### Automatic detection

The normal user flow should not require a terminal Enter during browser capture:

```text
[BROWSER] Opening Pinterest...
[DETECTED] ...
[AUTO] ...
```

If Pinterest requires login, the user completes login in the opened browser and the app continues automatically.

### Batch queue

Batch behavior is unit/smoke-tested at the queue/parser/report level. End-to-end batches still depend on Pinterest rate limits, account state and network/CDN behavior. v1.0.0 intentionally processes sequentially and keeps per-item failures isolated.

### Windows/Linux portable Releases

The Release workflow validates each platform on its native GitHub runner, installs the matching hermetic Chromium, runs Doctor, and packages the portable artifact. End-user Linux machines can still require compatible shared libraries.

## External compatibility risk

Pinterest Collage/Shuffle and its Web renderer are private implementation details, not a stable public API. The runtime-font-map capture in v1.0.0 reduces the risk of hard-coded mapping drift, but Pinterest can still change payloads, bundle syntax, resource paths or editor structure.

## Pin-title naming regression

The final release uses the visible Pin title for output naming. Against a real Pinterest Pin-page HTML snapshot saved during development, the target Pin had empty `grid_title` / `closeup_unified_title` API fields while the `h1` inside `data-test-id="pin-title-wrapper"` correctly resolved to `Kawaii PC Wallpaper`. Live capture therefore prefers the title DOM without depending on unstable CSS classes, and Capture metadata stores `pinTitle` for later re-rendering.
