# 故障排查 — v1.0.0

## 普通单图仍提示不支持

请确认输入的是具体 `/pin/<数字>/`，不是 Board/Profile/Search，并且目标是静态图片而不是视频/Idea/Story。Pinterest 要求登录时，在弹出的 Chromium 正常登录即可。

Pinterest 页面还会加载相关推荐；v1.0.0 会锁定真正的目标 Pin，不会因为推荐区出现 Collage 就误判。

## 只有一张图片的 Collage 提示不支持

真实 Collage 只要 Pinterest 仍提供匹配的 Shuffle，即使只有 1 个图片图层也支持。如果 Pinterest 已经不再暴露图层、只剩已发布扁平成品，程序会降级保存最高可用成品图，不会虚构图层。

## 字体仍然不像 Pinterest

v1.0.0 不再用 DOM computed style 作为主要依据。Pinterest 当前 Collage 文字实际通过 Canvas `fillText()` 生成 bitmap，因此重点看：

```text
render_report.json → render.fontDiagnostics
```

- `pinterestCanvasFont`：Pinterest 自己实际使用的 Canvas font；
- `status: loaded-binary`：字体已经以二进制 FontFace 加载；
- `renderStrategy: verified-highres-font`：高清重绘已通过 Pinterest 原生文字 bitmap 的像素验证；
- `renderStrategy: captured-pinterest-raster`：重绘没有通过验证，因此最终直接使用 Pinterest 自己渲染的文字层，避免默认字体；
- `fallback-font`：没有足够的 Pinterest 原生证据或字体资源，仍可能存在差异。

如果日志显示已捕获 Pinterest Canvas raster，而最终报告仍不是上述两条可靠路径，请提交 `render_report.json`。详见 [`FONTS.zh-CN.md`](FONTS.zh-CN.md)。

## 批量输入没开始

首页“批量导出”支持两种输入：

- 直接粘贴多行 Pinterest Pin URL，一行一个，最后输入空行开始；
- 或者只粘贴一行 TXT 文件路径，程序会自动读取 TXT。

TXT 建议使用 UTF-8，一行一个 Pin 链接。Markdown 形式的链接也会提取，重复 URL 会自动去重。

## 批量中有一条失败

v1.0.0 会继续处理剩余链接，不会因为单条失败终止整批。最后查看：

```text
renders/Batch <date time>/batch_report.json
```

里面会列出每条成功/失败原因和输出位置。

## 导出完成打开文件夹后怎么回首页？

交互式主菜单会在任务结束后显示：

```text
按 Enter 返回主菜单…
```

按 Enter 后回到首页。直接使用 `pinterest-hd-exporter export ...` 这类非交互命令时则会正常退出，不强制暂停，方便脚本化。

## 一直停在 Pinterest 登录页

在项目专用 Chromium 里完成正常登录即可，无需回控制台按 Enter。登录状态保存在：

```text
data/pinterest-playwright-profile/
```

不要把这个目录上传 GitHub 或分享。

## Chromium 缺失

源码用户：

```bash
npm install
npm run setup-browser
```

如果系统已经安装 Node.js 22+，项目根目录启动器也会在第一次运行时自动完成依赖和 Chromium 初始化。Release 用户应下载完整平台 Release 资产，而不是 GitHub 自动生成的 `Source code (zip)`。

## Linux 缺共享库

```bash
./INSTALL_LINUX_DEPS.sh
```

## 普通单图为什么没有强制变成 4K？

这是正确行为。普通 Pin 没有 Collage 工程图层，程序只保存 Pinterest 当前真实暴露的最高源图，不会为了“4K”标签做虚假插值放大。

## 普通图片检测成功后下载失败

v1.0.0 优先使用 Playwright Chromium 下载普通静态图/扁平 Collage，失败才回退 Node `fetch()`。这样可以兼容“浏览器会走系统代理/VPN，但 Node 网络不通”的环境。两条路径都失败时，错误中会分别显示 `chromium:` 与 `node-fetch:` 原因。

## 4K Collage 某些小贴纸仍然偏糊

如果 Pinterest 当前已经只暴露低分辨率 cutout，就无法凭空恢复不存在的像素。`analysis.json` 会记录各图片图层的质量估计，帮助判断是源素材限制还是 Renderer 错误。

## Effects / Bezier Mask 与 Pinterest 不完全一致

复杂 Effects 和 Bezier/向量 Mask 目前仍是 best-effort。`render_report.json` 会明确记录，而不是静默宣称完全支持。
