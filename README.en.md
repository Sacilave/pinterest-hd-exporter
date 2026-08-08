# Pinterest HD Exporter

[简体中文](README.md) | [English](README.en.md)

> **Recover Pinterest Collage layouts and assets for batch high-quality image export.**  
> v1.0.0 · Windows / Linux · 中文 / English · Unofficial · **PolyForm Noncommercial 1.0.0 (commercial use prohibited)**

Pinterest Collages are often downloadable only as relatively low-resolution published images, even when their Remix workflow still exposes layer data and higher-resolution assets. Pinterest HD Exporter reconstructs supported Collages from the data the Web client actually loads instead of simply enlarging the flattened image.

<table>
  <tr>
    <td align="center">
      Official Pinterest Download · <strong>Low Resolution</strong><br><br>
      <img src="docs/cover1.jpg" alt="Original low-resolution download" width="600"><br><br>
      Demo:
      <a href="https://www.pinterest.com/pin/1058627456181954577/">
        Kawaii PC Wallpaper
      </a>
    </td>
    <td align="center">
      Pinterest HD Exporter Reconstruction · <strong>High Resolution</strong><br><br>
      <img src="docs/cover2.png" alt="High-resolution reconstruction export" width="600"><br><br>
      Demo:
      <a href="https://www.pinterest.com/pin/1058627456181954577/">
        Kawaii PC Wallpaper
      </a>
    </td>
  </tr>
</table>

### ✨ Highlights

- Collage reconstruction at **automatic maximum native resolution** or a custom size;
- direct highest-source export for ordinary static-image Pins;
- **Pinterest-native Canvas text capture + font-byte loading + pixel-verified high-resolution text rendering**;
- batch processing from pasted URLs or UTF-8 TXT files;
- Simplified Chinese / English UI;
- portable Windows and Linux releases.

> [!IMPORTANT]
> **Check the supported scope first:** this is not a universal Pinterest downloader. Video Pins, Idea/Story Pins, Board/Profile/Search pages, and unpublished drafts are outside the stable support scope. This project is not affiliated with or endorsed by Pinterest.

## 📚 Contents

- [🚀 Usage Guide](#usage-guide)
- [✅ Supported Inputs](#supported-inputs)
- [📦 Batch Export](#batch-export)
- [🔤 Text and Font Reconstruction](#text-fonts)
- [📁 Outputs](#outputs)
- [⌨️ CLI](#cli)
- [⚙️ How It Works](#how-it-works)
- [⚠️ Reliability and Limitations](#limitations)
- [📦 Portable Releases](#portable-releases)
- [🔐 Security and Privacy](#security-privacy)
- [🛠️ Development](#development)
- [🚀 Release](#release)
- [📜 License](#license)

---

<a id="usage-guide"></a>
# 🚀 Usage Guide

## 🪟 Windows (Portable Release)

1. Download from GitHub Releases:

```text
Pinterest-HD-Exporter-v1.0.0-windows-x64.zip
```

2. Extract it and run:

```text
Pinterest-HD-Exporter.cmd
```

3. Choose `English` on first launch.

4. Main menu:

```text
1. Auto-export Pinterest Pin (Collage → automatic maximum native resolution; static image → highest available source)
2. Export a Pinterest Collage (custom size) / static image original
3. Batch export Pinterest Pins (paste lines / TXT)
4. Render an existing capture
5. Save Capture only (advanced)
6. Diagnostics
7. Open output folder
8. Language / 语言
9. Help / 功能说明
0. Exit
```

5. Paste a concrete Pin URL.

6. A separate Chromium window opens. If Pinterest requires login, log in normally. You do **not** need to return to the terminal and press Enter. The app detects the target Pin automatically. If a Collage contains text, v1.0.0 prefers the current Pinterest runtime font table and Pinterest font resources before rendering.

7. When a task finishes the output folder is opened and the console displays:

```text
Press Enter to return to the main menu…
```

You can then process another Pin without restarting the program.

## 🐧 Linux (Portable Release)

```bash
chmod +x Pinterest-HD-Exporter.sh
./Pinterest-HD-Exporter.sh
```

If Chromium reports missing Linux shared libraries:

```bash
chmod +x INSTALL_LINUX_DEPS.sh
./INSTALL_LINUX_DEPS.sh
```


## 🛠️ Run from Source (Node.js 22+ Installed)

If you already have **Node.js 22+, npm, and Git** installed, you can clone the repository and run the latest source directly. This mode is useful for development, debugging, or users who prefer a source checkout.

1. On the GitHub repository page, choose **Code → HTTPS**, copy the repository URL, then run:

```bash
git clone <repository-url>
cd <repository-folder>
```

2. Install npm dependencies:

```bash
npm install
```

3. Install the Chromium build that matches the current Playwright version:

```bash
npm run setup-browser
```

4. Start the app:

```bash
npm start
```

For later runs, you normally only need:

```bash
npm start
```

> [!TIP]
> The Windows / Linux source launchers also try to bootstrap dependencies on first run. The commands above are the clearest option if you want explicit control over setup.

---

<a id="supported-inputs"></a>
# ✅ Supported Inputs

| Input | v1.0.0 behavior |
|---|---|
| Multi-layer Collage / Remix Pin | ✅ reconstruct layers |
| Single-image-layer Collage | ✅ supported |
| Bitmap Mask cutouts | ✅ supported |
| Common Collage text | ✅ runtime font map + Pinterest text model + font-resource capture |
| Standard static-image Pin | ✅ save highest Pinterest-exposed source |
| Static product Pin | ✅ treated as a static image |
| Collage with no reconstructable Shuffle left | ✅ flat published-image fallback |
| Complex Effects | ⚠️ best effort + warning |
| Bezier/vector masks | ⚠️ best effort |
| Unknown future layer types | ⚠️ partial/rejected depending on renderable data |
| Video Pin | ❌ unsupported |
| Idea/Story Pin | ❌ unsupported |
| Board/Profile/Search URL | ❌ unsupported |
| Unpublished Collage draft | ❌ not a stable workflow |

Pinterest documents Collages as layered compositions that can combine full Pins, cutouts, uploads, and text. That layer model is why Collage reconstruction is possible. A normal image Pin does not have that project data, so v1.0.0 saves its actual highest available source instead of pretending to “reconstruct” it.

---

<a id="batch-export"></a>
# 📦 Batch Export

Choose menu option 3. The program shows a clean input area:

```text
Batch export

Paste Pinterest Pin URLs, one per line.
Or paste a single .txt file path (one URL per line inside the TXT).
When finished, press Enter on an empty line to start.

>
```

You can paste many URL lines at once. Press Enter on the next empty line to start. Alternatively, paste only a single UTF-8 `.txt` file path containing one URL per line.

Example `links.txt`:

```text
https://www.pinterest.com/pin/111.../
https://www.pinterest.com/pin/222.../
https://www.pinterest.com/pin/333.../
```

CLI:

```bash
pinterest-hd-exporter batch links.txt
pinterest-hd-exporter batch links.txt --size 2560x1440
```

The queue is processed **sequentially**. URLs are deduplicated and one failure does not abort the remaining queue. All main images from the same run are stored together:

```text
renders/Batch 2026-08-08 210215/
├─ Kawaii PC Wallpaper.png
├─ Pink Desktop Setup.jpg
├─ Kawaii PC Wallpaper (2).png
├─ batch_report.json
├─ batch_report.txt
└─ _reports/
```

`_reports/` contains per-Pin analysis and render reports; the batch root stays focused on the exported images.

---

<a id="text-fonts"></a>
# 🔤 Text and Font Reconstruction

## Why older builds could match size but still look like a default font

Pinterest Shuffle text items normally keep project parameters such as `font_type`, `font_size`, color and alignment. More importantly, **Pinterest Web does not render Collage text as ordinary DOM text**. In the current Web renderer captured from Pinterest, each text layer is drawn into its own Canvas: Pinterest loads a `FontFace`, calls `CanvasRenderingContext2D.fillText()`, converts that Canvas to a bitmap, and then places that bitmap into the Collage scene.

That means `getComputedStyle()` is not a reliable source of truth for the actual Collage text. A log such as “0 layers received Remix computed style” does not necessarily mean the font is unavailable; it often means the real text never existed as a DOM text element in the first place.

## v1.0.0: observe Pinterest's own text Canvas

Before Remix renders the Collage, v1.0.0 installs a text-rendering probe that observes Pinterest's actual `fillText()` calls. For every text layer that can be matched, the capture records:

- the exact Canvas `font` string Pinterest used;
- text color, alignment and baseline;
- the dimensions of Pinterest's own text Canvas;
- **the final text bitmap produced by Pinterest itself**;
- the font resources loaded by the page;
- the current `font_type → family → fontFile` table from the Web renderer.

This is more reliable than reading editor/sidebar DOM styles because it observes the raster layer Pinterest actually composes into the Collage.

### Verified dual-path rendering

v1.0.0 no longer treats a successful `FontFace.load()` as proof that the correct glyphs were used.

1. Prefer font bytes captured by the live Pinterest browser session; otherwise use the font file named by Pinterest's current runtime map.
2. Register those bytes through a **binary `ArrayBuffer` FontFace** under an isolated internal family, avoiding system-family collisions and a second font-network fetch.
3. Re-render the text once at Pinterest's native text-raster scale.
4. Compare that result pixel-by-pixel against the **native text bitmap captured from Remix**.
5. If the comparison passes, render the same verified font at the higher output raster scale.
6. If it does not pass, **never silently accept a default font**: use Pinterest's own captured text bitmap instead.

In short:

```text
high-resolution reconstruction is proven to match Pinterest
→ use verified high-resolution font rendering

proof fails
→ use Pinterest's own captured text bitmap

neither source is available
→ fallback with an explicit warning
```

The captured-bitmap fallback prioritizes visual font fidelity. If the final Collage is much larger than Pinterest's native text raster, that layer can be slightly softer than a true vector re-render, but it will not be replaced with an incorrect default font merely to appear sharper.

## How to verify which path was used

Open:

```text
render_report.json → render.fontDiagnostics
```

Important `renderStrategy` values:

```text
verified-highres-font
```

The font bytes loaded successfully and the native-scale reconstruction passed pixel comparison against Pinterest's own text bitmap, so the final output uses a higher-resolution re-render.

```text
captured-pinterest-raster
```

The reconstructed glyphs did not pass the Pinterest raster comparison, so the exact Pinterest-rendered text layer was used instead of a wrong fallback font.

```text
unverified-highres-font
fallback-font
```

No native Pinterest text raster was available for verification, or the exact font failed to load. Check warnings for that layer.

See [`docs/FONTS.md`](docs/FONTS.md).

---

<a id="outputs"></a>
# 📁 Outputs

The visible Pinterest **Pin title** is now the preferred output folder and primary image filename. For a Pin titled `Kawaii PC Wallpaper`:

```text
renders/Kawaii PC Wallpaper/
├─ Kawaii PC Wallpaper.png
├─ analysis.json
├─ render_report.json
└─ README_RESULT.txt
```

Title extraction is now restricted to the **current Pin’s title area**. The primary source is the `h1` inside `data-test-id="pin-title-wrapper"`. The long XPath supplied during debugging is retained only as a compatibility fallback because Pinterest’s numbered `div[...]` nesting changes frequently. The tool no longer falls back to an arbitrary page-wide `h1`, which prevents save/board UI text such as `收藏到 PINK` from becoming a filename.

If the stable title region is temporarily unavailable, the fallback order is limited to title fields belonging to the exact Pin (`closeup_unified_title`, `grid_title`, `title`, `seo_title`) and finally a filtered `og:title`. `rich_summary.display_name`, arbitrary global headings, board names, and save-panel labels are not title sources anymore.

Invalid Windows/Linux filename characters are sanitized, and duplicate titles become `Kawaii PC Wallpaper (2)`, `(3)`, etc. without overwriting existing results.

Static-image Pins use the same title-first naming rule, for example:

```text
renders/Kawaii Character/
└─ Kawaii Character.jpg
```

Static Pins are not falsely upscaled to 4K.

Batch:

```text
Batch 2026-08-08 210215/
├─ Kawaii PC Wallpaper.png
├─ Pink Desktop Setup.jpg
├─ batch_report.json
├─ batch_report.txt
└─ _reports/
```

---

<a id="cli"></a>
# ⌨️ CLI

```bash
pinterest-hd-exporter export "https://www.pinterest.com/pin/123.../"
pinterest-hd-exporter export URL --size 2560x1440
pinterest-hd-exporter batch links.txt
pinterest-hd-exporter capture URL
pinterest-hd-exporter render captures/example_CAPTURE.zip --size 3840x2160
pinterest-hd-exporter doctor
```

Global language:

```bash
pinterest-hd-exporter export URL --lang en
pinterest-hd-exporter export URL --lang zh-CN
```

---

<a id="how-it-works"></a>
# ⚙️ How It Works

Collage:

```text
Target Pin ID
→ matching Shuffle data
→ optional live Remix font inspection
→ layers / masks / transforms / text
→ highest available Pinterest assets
→ local Canvas reconstruction
→ automatic maximum native resolution / custom-size PNG
```

Observed geometry basis:

```text
k = outputWidth / 375
x = outputWidth / 2 + offset.x * k
y = outputHeight / 2 + offset.y * k
```

Static Pin:

```text
exact target Pin metadata
→ highest available image
→ Chromium-first download
→ preserve native resolution
```

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`docs/RENDERING_MODEL.md`](docs/RENDERING_MODEL.md).

---

<a id="limitations"></a>
# ⚠️ Reliability and Limitations

Project-side regression coverage includes:

- known real 33-item Collage fixture: 31 image layers, 2 text layers, 28 Bitmap Masks;
- previously demonstrated 3840×2160 reconstruction path;
- exact-target static Pin handling;
- single-image-layer Collages;
- rejection of unrelated recommended Shuffles;
- batch parsing/deduplication/failure continuation;
- 50-entry fallback font table;
- dynamic text-style/font-asset matching logic;
- Chinese/English UI;
- Windows/Linux release scripts.

External Pinterest implementation changes can still break or reduce fidelity, especially around Remix DOM, private Shuffle data, font delivery, complex effects, vector masks, login challenges, or CDN access.

See [`docs/VALIDATION.md`](docs/VALIDATION.md).

---

<a id="portable-releases"></a>
# 📦 Portable Releases

Tag pushes build:

```text
Pinterest-HD-Exporter-v1.0.0-windows-x64.zip
Pinterest-HD-Exporter-v1.0.0-linux-x64.tar.gz
```

Portable packages include Node.js, dependencies, and the matching Playwright Chromium.

Source checkouts with Node.js 22+ can also run the platform launcher directly; first source launch bootstraps npm dependencies and Chromium automatically.

---

<a id="security-privacy"></a>
# 🔐 Security and Privacy

Runtime folders are Git-ignored:

```text
data/
captures/
renders/
```

Never publish `data/pinterest-playwright-profile/`; it may contain an authenticated Pinterest session.

A v1.0.0 Capture may contain layer text, image URLs, IDs, and matched font binaries, but intentionally excludes browser cookies/profile/HAR by default. Capture ZIP sizes are bounded and remote renderer URLs remain restricted to HTTPS `*.pinimg.com` assets.

See [`docs/SECURITY_AND_PRIVACY.md`](docs/SECURITY_AND_PRIVACY.md).

---

<a id="development"></a>
# 🛠️ Development

```bash
npm install
npm run setup-browser
npm run check
npm test
npm start
```

Node.js 22+.

Core source:

```text
src/
├─ cli.mjs
├─ i18n.mjs
├─ render.mjs
└─ core/
   ├─ batch.mjs
   ├─ capture.mjs
   ├─ fonts.mjs
   ├─ pin.mjs
   ├─ shuffle.mjs
   └─ text-style.mjs
```

---

<a id="release"></a>
# 🚀 Release

```bash
git tag v1.0.0
git push origin v1.0.0
```

See [`docs/RELEASE_GUIDE.md`](docs/RELEASE_GUIDE.md).

<a id="license"></a>
# 📜 License

The source is made available under the **PolyForm Noncommercial License 1.0.0**. **Commercial use is not permitted.** See [`LICENSE`](LICENSE) for the governing terms.

For accuracy, this project is **source-available under a noncommercial license**, not MIT/Apache-style OSI open source that permits commercial use. The software license applies only to repository code and grants no rights to Pinterest content, trademarks, or third-party media.
