# 验证状态 — v1.0.0

本文区分“已经通过真实数据证明的能力”和“必须依赖用户真实 Pinterest 会话才能最终验证的能力”。

## 已验证的真实 Collage 主路径

之前已经使用一份真实 Pinterest Collage Capture 成功输出 **3840×2160 PNG**。该工程包含：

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

v1.0.0 保留已经跑通的图层几何/Bitmap Mask 核心，在其上增加文字模型、批量任务和首页交互闭环。

## v1.0.0 已完成的仓库级检查

包括：

- CLI、i18n、Pin/Shuffle/字体/文字/批量/Capture、Renderer、Doctor、Release Packager 的 Node 语法检查；
- Repository Smoke Test；
- 单图片图层 Collage 支持；
- 普通静态 Pin 识别；
- 视频 Pin 拒绝；
- 目标 Pin/Shuffle 精确关联与相关推荐 Shuffle 隔离；
- 批量 URL/Markdown 链接提取、去重、结果汇总；
- 0–49 共 50 个内置 fallback 字体；
- 从之前真实捕获的 Pinterest Web Renderer JS 中成功解析出 50 项运行时字体表；
- Runtime 字体表优先于静态兼容表；
- 同一个实际字体资源可供多个文字层复用；
- 中英文 UI；
- README/Docs 本地链接；
- GitHub Actions / Issue Template YAML；
- `.gitignore` 运行时/隐私数据；
- Portable Packaging Smoke；
- 最终 ZIP 完整性检查。

## 文字模型验证

真实 Pinterest Web bundle 证明 Collage 文字由 Canvas `fillText()` 先栅格化成 bitmap，而不是普通 DOM 文本。v1.0.0 因此新增 Remix Canvas probe，直接捕获 Pinterest 自己的 `ctx.font` 与文字 bitmap，并把它作为字体重绘的视觉真值。

已知真实工程中的两个文字层都是 `font_type 20`，真实 bundle 映射为：

```text
Courier Prime → CourierPrime-Regular.ttf
```

Renderer 现在使用二进制 `FontFace(ArrayBuffer)` 加载字体，并在 Pinterest 原生文字 raster scale 上重绘，再与捕获到的 Pinterest 文字 bitmap 做逐像素比较。只有验证通过才使用高清字体重绘；否则使用 Pinterest 原生文字 bitmap，避免静默默认字体。

## 必须由真实 Pinterest 会话进一步验证的部分

### 运行时字体表 / 字体资源捕获

v1.0.0 会监听用户当次 Pinterest 页面实际加载的 Web JS 和字体请求。Pinterest 登录状态、A/B 实验或页面版本可能改变所加载 bundle，因此最好使用一个带有明显特殊字体的 Collage 实测，并查看：

```text
render_report.json → render.fontDiagnostics
```

理想状态：

```text
mapSource: captured-runtime-font-map
source: captured-remix-font
status: loaded
```

或者：

```text
source: runtime-map-pinterest-font
status: loaded
```

### 自动检测

正常用户流程中，浏览器打开后不应再要求控制台手动 Enter。Pinterest 要求登录时，只需要在浏览器里正常登录，程序应自动继续。

### 批量任务

批量队列的解析/去重/报告逻辑已经测试；真实批量端到端仍会受到 Pinterest 账号状态、请求限制和网络/CDN 状况影响。因此 v1.0.0 默认顺序处理，并保证单条失败不终止整个队列。

### Windows/Linux Release

GitHub Release Workflow 会在各自原生 Runner 上安装匹配 Chromium、运行 Doctor 并打包。Linux 最终用户机器仍可能缺少系统共享库。

## 外部兼容风险

Pinterest Collage/Shuffle 与 Web Renderer 都属于私有 Web 实现，而不是稳定公开 API。v1.0.0 的 Runtime 字体表捕获可以降低硬编码过期风险，但 Pinterest 仍可能修改 Payload、Bundle 语法、资源路径或 Remix 结构。

## Pin 标题命名回归

最终版新增 Pin 标题优先命名。使用开发期间保存的真实 Pinterest Pin 页面 HTML 回归时，目标 Pin 的 API 字段 `grid_title` / `closeup_unified_title` 为空，但页面 `data-test-id="pin-title-wrapper"` 内的 `h1` 成功解析为 `Kawaii PC Wallpaper`。因此实时导出优先读取页面标题 DOM，不依赖动态 CSS class；Capture 同时保存 `pinTitle` 供以后重渲染。
