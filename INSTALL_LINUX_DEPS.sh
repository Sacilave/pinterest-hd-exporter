#!/usr/bin/env sh
set -eu
DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$DIR"
if [ -x "$DIR/runtime/node" ]; then NODE="$DIR/runtime/node"; else NODE=node; fi
if [ ! -f "$DIR/node_modules/playwright/cli.js" ]; then
  echo "Playwright is not installed. Source users: npm ci"
  echo "未安装 Playwright。源码用户请运行：npm ci"
  exit 1
fi
echo "Installing Linux system libraries required by Playwright Chromium..."
echo "正在安装 Playwright Chromium 所需的 Linux 系统依赖，可能会要求 sudo/root 权限。"
sudo "$NODE" "$DIR/node_modules/playwright/cli.js" install-deps chromium
