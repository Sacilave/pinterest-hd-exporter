# Architecture — v1.0.0

Pinterest HD Exporter is a cross-platform Node.js/Playwright CLI with three user-facing workflows: **single export**, **batch export**, and **re-render from Capture**.

## Main flow

```text
src/cli.mjs
  ├─ export
  │   └─ src/core/capture.mjs
  │       ├─ resolve exact target Pin
  │       ├─ classify static Pin / Collage
  │       ├─ match target Shuffle only
  │       ├─ inspect current Pinterest runtime font table
  │       └─ optionally capture matching Remix font resources
  │            ↓
  │      src/render.mjs
  │       ├─ Collage → layer reconstruction to requested PNG size
  │       └─ static image → highest Pinterest-exposed source
  │
  ├─ batch
  │   ├─ multiline URL input or UTF-8 TXT
  │   ├─ deduplicate
  │   ├─ sequentially run the same export pipeline
  │   └─ write batch_report.json / batch_report.txt
  │
  └─ render <capture>
      └─ reuse normalized Shuffle/Pin/font metadata from a Capture ZIP
```

## Exact target-Pin isolation

Pinterest pages load related recommendations. The capture stage first resolves the **exact requested Pin ID** from PinResource/SSR data. When the target Pin exposes `pin.shuffle.id`, only that matching Shuffle is accepted. An unrelated Collage loaded in recommendations is ignored.

## Automatic capture

The user does not manually press Enter after Pinterest loads. Capture:

1. launches a dedicated persistent Playwright Chromium profile;
2. opens the concrete Pin URL;
3. lets the user finish Pinterest login when required;
4. resolves the target Pin;
5. detects either a static image or the target Collage Shuffle;
6. for text Collages, keeps listening to Pinterest Web scripts/font requests long enough to enrich font metadata;
7. closes the browser automatically;
8. hands normalized data directly to the renderer.

## Text/font enrichment

`src/core/fonts.mjs` contains the built-in compatibility table and a best-effort parser for Pinterest's current Web Collage font table. `src/core/text-style.mjs` tracks actual browser font responses and only accepts DOM computed-family evidence when it agrees with the renderer map.

A reusable v1.0.0 Collage Capture can contain:

- `shuffle.json`;
- `metadata.json`;
- `font_map.json` when the current runtime table was found;
- `text_styles.json` as supporting diagnostics;
- deduplicated `fonts/*` resources plus `fonts/manifest.json` when matching font bytes were observed;
- `README.txt`.

Cookies, the persistent browser profile, full HAR and raw DOM are intentionally excluded from the normal Capture ZIP.

## Collage renderer

`src/render.mjs`:

1. validates Shuffle compatibility;
2. estimates layer geometry and source-resolution quality;
3. launches headless Chromium as the Canvas renderer;
4. obtains the best Pinterest-exposed image resources;
5. applies Bitmap Masks;
6. restores layer order, position, scale, opacity, basic rotation/flips;
7. reconstructs text using the observed Pinterest Web text model and runtime/static font map;
8. emits PNG, `analysis.json`, `render_report.json`, and optional reference diff output.

Observed coordinate model:

```text
k = outputWidth / 375
x = outputWidth/2  + offset.x * k
y = outputHeight/2 + offset.y * k
renderScale = settings.scale * k
```

See `RENDERING_MODEL.md` and `FONTS.md`.

## Static-image path

A standard static-image Pin has no Collage project layers. The tool therefore saves its exact highest Pinterest-exposed static source (`images.orig` or best equivalent) at native dimensions instead of pretending to reconstruct or AI-upscale it to 4K.

## Batch queue

`src/core/batch.mjs` accepts:

- multiple pasted Pin URLs, one per line; or
- a UTF-8 TXT file with one URL per line.

URLs are extracted, normalized and deduplicated. The CLI processes them **sequentially** so one Pinterest profile/session is reused safely and a failure does not terminate the remaining queue. A machine-readable batch report is always written at the end.

## Interactive lifecycle

The no-argument CLI runs a persistent home-menu loop. After a single export, batch export, re-render, diagnostic action or error, it prompts the user to press Enter to return to the home screen. Non-interactive commands remain script-friendly and exit when the requested command completes.

## Portable Releases

GitHub Actions builds Windows x64 and Linux x64 portable archives with:

- Node runtime;
- production dependencies;
- matching Playwright Chromium installed hermetically;
- platform launcher;
- project docs/runtime files.

Release users do not need a globally installed Node.js. Linux can still require compatible OS shared libraries; `INSTALL_LINUX_DEPS.sh` is provided for that case.
