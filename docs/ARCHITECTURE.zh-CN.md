# 架构 — v1.0.0

Pinterest HD Exporter 是一个基于 Node.js + Playwright 的跨平台 CLI，面向用户提供三条主流程：**单个导出、批量导出、从 Capture 重渲染**。

## 主流程

```text
src/cli.mjs
  ├─ export
  │   └─ src/core/capture.mjs
  │       ├─ 锁定目标 Pin
  │       ├─ 判断普通静态图 / Collage
  │       ├─ 只接受目标 Pin 对应 Shuffle
  │       ├─ 捕获 Pinterest 当前 Runtime 字体表
  │       └─ 尝试捕获 Remix 实际字体资源
  │            ↓
  │      src/render.mjs
  │       ├─ Collage → 按图层重建到指定 PNG 尺寸
  │       └─ 普通静态图 → 保存 Pinterest 当前最高源图
  │
  ├─ batch
  │   ├─ 多行 URL 或 UTF-8 TXT
  │   ├─ 自动去重
  │   ├─ 顺序执行同一 export 流程
  │   └─ batch_report.json / batch_report.txt
  │
  └─ render <capture>
      └─ 使用 Capture 内的 Shuffle/Pin/字体数据再次渲染
```

## 目标 Pin 隔离

Pinterest 页面会同时加载相关推荐。程序先解析**用户真正请求的 Pin ID**；目标 Pin 如果提供 `pin.shuffle.id`，只接受这个 Shuffle。相关推荐中的其他 Collage 不会被误认为当前目标。

## 自动捕获

用户不需要再手动回控制台按 Enter。Capture 会：

1. 启动项目专用持久化 Chromium Profile；
2. 打开具体 Pin URL；
3. Pinterest 要求登录时由用户在浏览器正常完成；
4. 自动解析目标 Pin；
5. 判断普通静态图或目标 Collage Shuffle；
6. Collage 含文字时继续监听 Pinterest Web 字体表与实际字体请求；
7. 自动关闭浏览器；
8. 直接把标准化数据交给 Renderer。

## 文字/字体增强

`src/core/fonts.mjs` 维护内置兼容表并可从 Pinterest 当前 Web Collage JavaScript 中提取 `font_type → family → fontFile` 运行时表。`src/core/text-style.mjs` 在 Remix 运行前安装 Canvas probe，捕获 Pinterest 自己的 `fillText()`、文字 bitmap 与真实字体请求；DOM computed style 只保留为辅助诊断。

v1.0.0 的 Collage Capture 可包含：

- `shuffle.json`；
- `metadata.json`；
- `font_map.json`（成功捕获当前 Runtime 字体表时）；
- `text_styles.json`（辅助诊断）；
- 去重后的 `fonts/*` 与 `fonts/manifest.json`；
- `README.txt`。

正常 Capture 不包含 Cookie、浏览器 Profile、完整 HAR 或原始 DOM。

## Collage Renderer

`src/render.mjs` 负责：

1. 检查 Shuffle 兼容性；
2. 估算图层几何和素材分辨率；
3. 使用 Headless Chromium Canvas；
4. 获取 Pinterest 当前最高可用素材；
5. 应用 Bitmap Mask；
6. 恢复图层顺序、位置、缩放、透明度、基础旋转/翻转；
7. 使用 Pinterest 当前 Web 文字模型 + Runtime/静态字体表恢复文字；
8. 输出 PNG、`analysis.json`、`render_report.json`，以及可选参考 Diff。

当前观察到的坐标模型：

```text
k = outputWidth / 375
x = outputWidth/2  + offset.x * k
y = outputHeight/2 + offset.y * k
renderScale = settings.scale * k
```

详见 `RENDERING_MODEL.zh-CN.md` 与 `FONTS.zh-CN.md`。

## 普通静态图片

普通静态 Pin 没有 Collage 图层工程数据，因此直接保存 Pinterest 当前暴露的最高静态源图，并保持原始尺寸；不会为了“4K”标签虚构图层或强制 AI/插值放大。

## 批量队列

支持：

- 控制台逐行粘贴多个 Pin URL，空行结束；
- UTF-8 TXT，一行一个 URL。

程序自动提取并去重，默认**顺序处理**，复用同一个 Pinterest 登录 Profile；单条失败不会终止后面的任务，最后写入批量报告。

## 首页交互闭环

无参数启动时 CLI 会持续运行主菜单。单个导出、批量导出、重渲染、环境诊断或错误结束后，都会提示**按 Enter 返回主菜单**。直接命令行调用仍保持执行完成后退出，方便脚本化。

## Release

GitHub Actions 会分别构建 Windows x64 / Linux x64 便携包，包含 Node Runtime、生产依赖和与 Playwright 匹配的 Chromium。Release 用户无需单独安装 Node。Linux 仍可能需要系统共享库，可运行 `INSTALL_LINUX_DEPS.sh`。
