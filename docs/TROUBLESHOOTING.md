# Troubleshooting — v1.0.0

## Static image is reported unsupported

Confirm the input is a concrete Pinterest Pin URL (`/pin/<digits>/`), not a Board/Profile/Search page, and that the target is a static image rather than video/Idea/Story content. Complete Pinterest login in the opened Chromium when requested.

Pinterest pages also load recommendations; v1.0.0 resolves the exact target Pin and does not classify it from a recommended Collage.

## One-image-layer Collage is reported unsupported

A genuine Collage with one renderable image layer is supported when Pinterest still exposes its matching Shuffle. If the target is marked as a Collage but only the published flat image remains available, the tool falls back to that highest available published image rather than inventing missing layers.

## Font family still looks wrong

v1.0.0 no longer treats DOM computed style as the primary source. Pinterest Collage text is rasterized through Canvas `fillText()`. Inspect:

```text
render_report.json → render.fontDiagnostics
```

- `pinterestCanvasFont`: the Canvas font Pinterest actually used;
- `status: loaded-binary`: the font was registered from binary bytes;
- `renderStrategy: verified-highres-font`: high-resolution rendering passed pixel comparison with Pinterest's native text bitmap;
- `renderStrategy: captured-pinterest-raster`: reconstruction did not pass, so Pinterest's own text layer was used rather than a default font;
- `fallback-font`: exact parity could not be verified.

See [`FONTS.md`](FONTS.md).

## Batch input does not start

Interactive batch accepts either:

1. a TXT file path; or
2. the first Pinterest Pin URL, followed by additional URLs one per line. Submit a blank line to start the queue.

TXT should be UTF-8 and contain one Pin URL per line. Markdown-form links are also extracted. Duplicate URLs are removed automatically.

## One batch item fails and the rest stop

They should not. v1.0.0 isolates per-item failures and processes the remaining queue. Check the final:

```text
renders/Batch <date time>/batch_report.json
```

If the whole program stops, preserve the full console output and run with `DEBUG=1` for a stack trace.

## Export finished but I cannot get back to the home screen

The interactive menu now opens the result folder and then prompts:

```text
Press Enter to return to the home menu...
```

Direct commands such as `pinterest-hd-exporter export ...` intentionally exit after completion so scripts/automation are not blocked by an interactive pause.

## Pinterest login page stays open

Complete login in the dedicated Chromium window. No terminal Enter is required. Login state is stored under:

```text
data/pinterest-playwright-profile/
```

Do not publish that folder.

## Chromium is missing

Source checkout:

```bash
npm install
npm run setup-browser
```

The normal source launcher can perform this setup automatically when Node.js 22+ is already installed. Release users should download the full platform asset rather than GitHub's auto-generated `Source code (zip)`.

## Linux shared libraries are missing

```bash
./INSTALL_LINUX_DEPS.sh
```

## Static image was not resized to 4K

Expected. A normal image Pin has no Collage layer data. The tool saves Pinterest's highest real static source at native dimensions rather than artificially resizing it just to claim 4K.

## Static image detection succeeds but download fails

v1.0.0 prefers Playwright Chromium for static/flat-image downloads, then falls back to Node `fetch()`. This helps environments where the browser follows a system proxy/VPN but Node networking does not. If both paths fail, the error includes separate `chromium:` and `node-fetch:` causes.

## Some small Collage stickers are still soft in 4K

HQ mode cannot invent source pixels that Pinterest no longer exposes. `analysis.json` includes quality estimates for image layers so genuine source-resolution limits can be distinguished from renderer errors.

## Collage differs from Pinterest by effects or masks

Complex Effects and Bezier/vector masks remain best-effort. `render_report.json` reports these limitations rather than silently claiming full parity.
