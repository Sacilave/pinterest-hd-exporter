# Release Guide

This repository is prepared to build Windows x64 and Linux x64 portable GitHub Release assets automatically.

## What the maintainer must do

These actions require repository-owner permissions and therefore cannot be performed by the source package itself.

### 1. Create/push the GitHub repository

Recommended repository name:

```text
pinterest-hd-exporter
```

Recommended description:

```text
Reconstruct Pinterest Collages as 4K/custom-size images and export the highest available source from standard static-image Pins.
```

### 2. Confirm GitHub Actions is enabled

Open the repository's **Actions** tab. If GitHub asks you to enable workflows, enable them.

The repository contains:

```text
.github/workflows/ci.yml
.github/workflows/release.yml
```

### 3. Push the release tag

After the repository source is on the desired commit:

```bash
git tag v1.0.0
git push origin v1.0.0
```

That tag automatically starts the Release workflow.

### 4. Wait for both platform builds to pass

The workflow builds and tests:

- Windows x64 portable package;
- Linux x64 portable package.

A publish job then runs:

```text
gh release create
```

with the generated assets.

### 5. Check the Release page

Expected assets:

```text
Pinterest-HD-Exporter-v1.0.0-windows-x64.zip
Pinterest-HD-Exporter-v1.0.0-linux-x64.tar.gz
```

GitHub will also display its automatically generated source archives. For normal users, recommend the platform-specific assets rather than `Source code (zip)`.

## If Release publishing returns HTTP 403

The workflow declares:

```yaml
permissions:
  contents: write
```

If an organization/repository policy still blocks release creation, check:

```text
Repository Settings
→ Actions
→ General
→ Workflow permissions
```

and confirm repository/organization policy allows the workflow token to write repository contents/releases.

## What users may still need to do

### Pinterest login

Pinterest may require the user to log in in the browser window opened by the tool. The tool cannot and should not bypass Pinterest authentication.

After login, automatic detection continues without requiring the user to return to the terminal and press Enter.

### Linux system libraries

The Linux Release includes Chromium itself, but Linux Chromium also relies on system shared libraries. If those are missing, the user runs:

```bash
./INSTALL_LINUX_DEPS.sh
```

This can request sudo/root permission.

## Before changing dependency versions

Playwright browser binaries are version-coupled to Playwright. When updating the pinned Playwright version, keep the Release workflow's browser-install step and re-run the full platform builds.
