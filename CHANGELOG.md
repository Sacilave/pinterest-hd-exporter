# Changelog

All notable public changes are documented here. Earlier development builds were consolidated into the first stable public release.

## [1.0.0] - 2026-08-08

### Initial stable release

- Automatic Pinterest Collage detection and high-resolution layer reconstruction.
- Automatic maximum-native-resolution Collage output that preserves the published composition aspect ratio.
- Standard static-image Pin export at the highest Pinterest-exposed source resolution.
- Reliable Pinterest Collage text rendering using the observed Canvas text pipeline, runtime font mapping, captured font resources, and Pinterest-rendered text raster fallback.
- Bitmap Mask, layer order, position, scale, opacity, common rotation/flips, text colors/backgrounds and common text alignment.
- Batch export from pasted URLs or UTF-8 TXT files, with deduplication, sequential processing and per-item failure isolation; all main images from one run are stored together and keep their Pin titles as filenames.
- Chinese and English interactive UI, help screen, diagnostics, reusable Capture archives and main-menu loop.
- Human-readable output naming based on the exact current Pin title area; arbitrary page headings, save-panel labels and board names are excluded, and duplicate titles receive `(2)`, `(3)`, etc. instead of IDs/timestamps.
- Source-available distribution under PolyForm Noncommercial 1.0.0; commercial use is not permitted.
- Windows x64 and Linux x64 portable GitHub Release workflow.
- Privacy/safety limits for Capture archives and renderer network access.

### Known limitations

- Pinterest Collage/Shuffle and Web renderer internals are private implementation details and may change.
- Complex Effects and Bezier/vector masks remain best-effort.
- Video and Idea/Story Pins are not supported.
