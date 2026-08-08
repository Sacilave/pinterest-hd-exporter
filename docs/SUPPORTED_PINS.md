# Supported Pin Types

Pinterest HD Exporter v1.0.0 has **two intentionally different render/export modes**. It can process a user-supplied batch of explicit Pin URLs, but it is not a Board/Profile scraper and it does not pretend that every Pin contains Collage project data.

## 1. Collage reconstruction — supported

A Pin is eligible for full reconstruction when Pinterest Web exposes its Collage/Shuffle data (`v3_get_shuffle` with renderable `items[]`). This includes:

- normal multi-layer Pinterest Collages;
- a Collage containing only **one image layer**;
- Collages built from normal Pin images;
- Collages containing product-Pin cutouts;
- Collages containing locally uploaded images;
- common text layers;
- Bitmap Masks/cutouts.

For this mode, the requested output size such as `3840×2160` is meaningful: the program re-renders the composition from layer data and higher-resolution assets where available.

## 2. Standard static-image Pin — supported by direct export

If the exact target Pin is a normal static image and Pinterest exposes `images.orig` (or another best available static image), v1.0.0 saves that image directly.

This mode intentionally does **not** invent Collage layers and does **not** upscale the image merely to claim a 4K result. The output keeps the dimensions of the highest source Pinterest currently exposes.

Static product/image Pins can use this path when they are fundamentally ordinary static-image Pins.

## 3. Published Collage without accessible Shuffle — fallback

Sometimes a Pin is still marked as having been created by the Collage/Shuffles composer but Pinterest Web no longer exposes reconstructable Shuffle items. In that case v1.0.0 can fall back to the Pin's highest available published image.

The result is clearly marked as `flat-collage-fallback`; it is **not** claimed to be a layer reconstruction.

## Partial support

The Collage renderer is best-effort when a Shuffle includes:

- complex Effects;
- Bezier/vector masks;
- newly introduced/unknown item types;
- missing source assets;
- Pinterest-side schema changes.

These conditions are reported in `render_report.json` rather than silently presented as perfect parity.

## Not supported in v1.0.0

- video Pins;
- Idea/Story Pins;
- Board/Profile/Search URLs (provide a concrete `/pin/...` URL);
- unpublished Collage drafts as a stable workflow;
- bulk crawling/downloading of boards or profiles.

## Detection safety

Pinterest pages can load related Pins and related Collages. v1.0.0 identifies the **exact requested Pin ID** from PinResource/SSR data. If the target Pin exposes `pin.shuffle.id`, only the matching Shuffle is accepted. This is specifically intended to prevent a normal image Pin from being misclassified because a recommended Collage happened to load on the same page.
