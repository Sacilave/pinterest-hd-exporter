# Contributing

[English](CONTRIBUTING.md) | [简体中文](CONTRIBUTING.zh-CN.md)

Contributions are welcome when they improve compatibility, reliability, privacy, portability or documentation.

## Before opening a PR

1. Do not commit real browser profiles, capture archives, render outputs, HAR files or copyrighted sample assets.
2. Install dependencies and run:

```bash
npm install
npm run check
npm test
```

3. Keep behavior changes narrow and explain which Pinterest schema/client behavior they target.
4. Add explicit warnings rather than silently ignoring unsupported item features.
5. Preserve the one-step `export` workflow unless a breaking UX change is clearly justified.

## Code style

- ES modules (`.mjs`).
- Prefer Node built-ins and minimal dependencies.
- Keep capture and render logic reusable from the CLI.
- Do not hard-code account-specific IDs or URLs.
- Treat Pinterest response data and user-supplied ZIPs as untrusted input.
- Prefer network/data detection over fragile Pinterest DOM selectors.
- DOM automation should be a fallback, not the primary source of truth.

## Compatibility reports

A useful compatibility issue includes:

- project version;
- operating system;
- Node version when using source mode;
- exact warning/error text;
- sanitized `render_report.json` excerpts;
- whether the Collage can still be opened/remixed on Pinterest.

If needed, attach a **carefully reviewed** v1.0.0 capture ZIP. Do not attach `data/pinterest-playwright-profile/` or cookies.

## Contribution license

By submitting a contribution, you agree that your contribution may be distributed as part of this project under the repository's **PolyForm Noncommercial License 1.0.0**. Commercial use is not granted by the repository license.
