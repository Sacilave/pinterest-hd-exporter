#!/usr/bin/env sh
set -eu
SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$SCRIPT_DIR"

# Portable GitHub Release.
if [ -x "$SCRIPT_DIR/runtime/node" ]; then
  if [ -d "$SCRIPT_DIR/node_modules/playwright-core/.local-browsers" ]; then export PLAYWRIGHT_BROWSERS_PATH=0; fi
  exec "$SCRIPT_DIR/runtime/node" "$SCRIPT_DIR/src/cli.mjs" "$@"
fi

# Source checkout: one-command bootstrap when system Node.js/npm are available.
if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js 22+ was not found. / 未检测到 Node.js 22+。" >&2
  echo "Use the portable GitHub Release, or install Node.js 22+ first. / 请使用 GitHub Release 便携包，或先安装 Node.js 22+。" >&2
  exit 1
fi
if ! command -v npm >/dev/null 2>&1; then
  echo "[ERROR] npm was not found. / 未检测到 npm。" >&2
  exit 1
fi

mkdir -p "$SCRIPT_DIR/data"
SETUP_MARKER="$SCRIPT_DIR/data/.source-setup-v1.0.0"
if [ ! -f "$SETUP_MARKER" ]; then
  echo "[SETUP] First source run: installing dependencies..."
  echo "[初始化] 首次源码运行：正在安装依赖..."
  npm install
  echo "[SETUP] Installing the matching Playwright Chromium..."
  echo "[初始化] 正在安装匹配版本的 Playwright Chromium..."
  npx playwright install chromium
  printf '%s\n' 'Pinterest HD Exporter v1.0.0 source setup complete' > "$SETUP_MARKER"
fi

exec node "$SCRIPT_DIR/src/cli.mjs" "$@"
