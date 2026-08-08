# Pinterest HD Exporter

[简体中文](README.md) | [English](README.en.md)

> **恢复 Pinterest Collage 布局与素材，支持批量高清导出 Pinterest 图片。**  
> v1.0.0 · Windows / Linux · 中文 / English · 非官方项目 · **PolyForm Noncommercial 1.0.0（禁止商用）**

Pinterest 的 **Collage（拼贴）Pin** 发布后，正常下载到的成品图往往分辨率不高，画幅也未必适合桌面壁纸；但网页的 Remix/Collage 工作流仍可能加载原始图层、抠图、位置、缩放、遮罩和文字等数据。Pinterest HD Exporter 会尽可能利用这些数据重新合成高清 PNG，而不是把低清成品简单放大。

<table>
  <tr>
    <td align="center">
      Pinterest 官方下载结果 · <strong>低清</strong><br><br>
      <img src="docs/cover1.jpg" alt="原始低清下载" width="600"><br><br>
      来源：
      <a href="https://www.pinterest.com/pin/1058627456181954577/">
        Kawaii PC Wallpaper
      </a>
    </td>
    <td align="center">
      Pinterest HD Exporter 高清恢复结果 · <strong>高清</strong><br><br>
      <img src="docs/cover2.png" alt="高清重建导出" width="600"><br><br>
      来源：
      <a href="https://www.pinterest.com/pin/1058627456181954577/">
        Kawaii PC Wallpaper
      </a>
    </td>
  </tr>
</table>

### ✨ 核心能力

- **Collage 高清重建**：默认自动输出“最大原生分辨率”（保持构图比例、不裁切），也可自定义尺寸；
- **普通静态图片 Pin**：保存 Pinterest 当前真正暴露的最高分辨率源图，不虚假放大；
- **文字字体保真**：直接监听 Pinterest Remix 自己的 Canvas 文字渲染；高清字体重绘必须通过原生文字 bitmap 的像素验证，否则使用 Pinterest 原生文字层；
- **批量导出**：可直接粘贴多行链接，也可读取 UTF‑8 `.txt`（一行一个链接）；同一批次的主图片统一放在同一个批次文件夹内；
- **标题命名**：单张导出优先使用当前 Pin 页面真正的标题；批量导出时每张主图片仍按各自标题命名；同名自动追加 `(2)`、`(3)`；
- **中英文界面**：简体中文 / English；
- **Windows / Linux**：GitHub Release 便携包解压即用。

> [!IMPORTANT]
> **请先确认支持范围：** 本项目不是通用 Pinterest 下载器。视频 Pin、Idea/Story Pin、Board/Profile/Search 页面等仍不属于稳定支持范围。项目与 Pinterest 无隶属、合作或官方授权关系；请只处理你有权使用的内容。

## 📚 目录

- [🚀 使用教程](#usage-guide)
- [✅ 支持范围](#supported-inputs)
- [📦 批量导出](#batch-export)
- [🔤 文字与字体还原](#text-fonts)
- [📁 输出文件](#outputs)
- [⌨️ 命令行用法](#cli)
- [⚙️ 工作原理](#how-it-works)
- [⚠️ 可靠性与限制](#limitations)
- [📦 Windows / Linux Release](#portable-releases)
- [🔐 安全与隐私](#security-privacy)
- [🛠️ 开发与测试](#development)
- [🚀 发布 Release](#release)
- [⚖️ 法律与负责任使用](#legal)
- [📜 License](#license)

---

<a id="usage-guide"></a>
# 🚀 使用教程

## 🪟 Windows（Release 便携版）

1. 从 GitHub **Releases** 下载：

```text
Pinterest-HD-Exporter-v1.0.0-windows-x64.zip
```

2. 解压，双击：

```text
Pinterest-HD-Exporter.cmd
```

3. 第一次启动选择：

```text
1. 简体中文
2. English
```

4. 主菜单：

```text
1. 自动导出 Pinterest Pin（Collage → 自动最大原生分辨率；普通图片 → 最高可用原图）
2. 导出 Pinterest Collage（自定义尺寸）/ 普通图片原图
3. 批量导出 Pinterest Pin（逐行粘贴 / TXT）
4. 从已有 Capture 重新渲染
5. 仅保存 Capture（高级）
6. 环境诊断
7. 打开输出目录
8. Language / 语言
9. 功能说明 / Help
0. 退出
```

5. 单张导出选择 `1`，粘贴具体 Pin，例如：

```text
https://www.pinterest.com/pin/1234567890/
```

6. 程序会打开独立 Chromium：

- 如果 Pinterest 要求登录，请正常登录；
- **不需要回控制台按 Enter**；
- 程序会自动判断这是 Collage 还是普通静态图片；
- Collage 中如果存在文字，v1.0.0 会优先使用 Pinterest 当前 Runtime 字体表与字体资源；默认导出则会自动计算最大原生分辨率；
- 识别结束后自动进入导出。

7. 导出完成后会自动打开结果目录，同时控制台显示：

```text
按 Enter 返回主菜单…
```

按 Enter 后可以继续处理下一张，不需要重新运行 `npm start` 或重新双击程序。

## 🐧 Linux（Release 便携版）

下载：

```text
Pinterest-HD-Exporter-v1.0.0-linux-x64.tar.gz
```

解压后：

```bash
chmod +x Pinterest-HD-Exporter.sh
./Pinterest-HD-Exporter.sh
```

如果 Chromium 提示缺少 Linux 系统共享库，再执行：

```bash
chmod +x INSTALL_LINUX_DEPS.sh
./INSTALL_LINUX_DEPS.sh
```


## 🛠️ Git Clone 从源码运行（已安装 Node.js 22+）

如果你本地已经安装 **Node.js 22+、npm 和 Git**，也可以直接 Clone 仓库运行。此方式适合开发、调试，或希望直接使用最新源码的用户。

1. 在 GitHub 仓库页面点击 **Code → HTTPS**，复制仓库地址，然后执行：

```bash
git clone <repository-url>
cd <repository-folder>
```

2. 安装 npm 依赖：

```bash
npm install
```

3. 安装与当前 Playwright 版本匹配的 Chromium：

```bash
npm run setup-browser
```

4. 启动：

```bash
npm start
```

之后再次使用时，通常只需要：

```bash
npm start
```

> [!TIP]
> Windows / Linux 的源码启动器也会在首次运行时尝试自动初始化依赖。若你希望明确控制安装过程，使用上面的命令最直观。

---

<a id="supported-inputs"></a>
# ✅ 支持范围

| Pinterest 输入 | v1.0.0 行为 |
|---|---|
| 多图层 Collage / Remix Pin | ✅ 获取图层并重新渲染 |
| 只有 1 个图片图层的 Collage | ✅ 支持 |
| Collage 中的 Bitmap Mask / 抠图 | ✅ 支持 |
| Collage 中的常见文字层 | ✅ 支持；Runtime 字体表 + Pinterest 文字模型 + 字体资源捕获 |
| 普通静态单图 Pin | ✅ 导出 Pinterest 当前最高可用源图 |
| 普通产品 Pin（本质为静态图片） | ✅ 按普通静态图片处理 |
| Collage 已无 Shuffle 图层、只剩成品图 | ✅ 降级为最高可用成品图 |
| Complex Effects | ⚠️ 尽力处理并产生 warning |
| Bezier / Vector Mask | ⚠️ 尽力处理，暂不能保证完全一致 |
| Pinterest 新增未知图层 | ⚠️ 根据是否仍有可渲染数据决定继续/拒绝 |
| 视频 Pin | ❌ 暂不支持 |
| Idea / Story Pin | ❌ 暂不支持 |
| Board / Profile / Search URL | ❌ 不支持，必须提供具体 Pin URL |
| 未发布 Collage 草稿 | ❌ 不作为稳定工作流支持 |

Pinterest 官方说明 Collage 可以由完整 Pin、Pin 中的抠图、上传图片与文字等内容组合，并具有独立图层；这正是本项目能够进行“图层重建”的基础。普通单图 Pin 没有这些工程图层，所以只能导出实际最高源图，而不能假装进行 Collage 4K 重建。

---

<a id="batch-export"></a>
# 📦 批量导出

v1.0.0 新增批量队列。**默认顺序处理，不同时开启多个 Pinterest 浏览器**，以减少登录会话冲突和不必要的请求压力。

## 方法 A：直接逐行粘贴

主菜单选择：

```text
3. 批量导出 Pinterest Pin（逐行粘贴 / TXT）
```

进入批量模式后会看到：

```text
批量导出

直接粘贴 Pinterest 链接，每行一个。
也可以只粘贴一个 .txt 文件路径（TXT 中每行一个链接）。
粘贴完成后，再按一次 Enter 开始。

>
```

此时直接一次性粘贴多行链接即可：

```text
https://www.pinterest.com/pin/111.../
https://www.pinterest.com/pin/222.../
https://www.pinterest.com/pin/333.../
```

粘贴完成后在新的空行按 **Enter**，程序才开始处理。

程序会自动：

- 提取 Pin URL；
- 去重；
- 逐条处理；
- 某一条失败时继续下一条；
- 最后输出成功/失败汇总。

## 方法 B：TXT 文件

创建 UTF‑8 文本，例如：

```text
links.txt
```

内容：

```text
https://www.pinterest.com/pin/111.../
https://www.pinterest.com/pin/222.../
https://www.pinterest.com/pin/333.../
```

菜单第 3 项直接粘贴 `links.txt` 路径即可。

也可以命令行：

```bash
pinterest-hd-exporter batch links.txt
pinterest-hd-exporter batch links.txt --size 2560x1440
```

批量任务现在会把**这一批的所有主图片放进同一个批次文件夹**。例如：

```text
renders/Batch 2026-08-08 210215/
├─ Kawaii PC Wallpaper.png
├─ Pink Desktop Setup.jpg
├─ Kawaii PC Wallpaper (2).png
├─ batch_report.json
├─ batch_report.txt
└─ _reports/
   ├─ Kawaii PC Wallpaper/
   │  ├─ analysis.json
   │  ├─ render_report.json
   │  └─ README_RESULT.txt
   └─ Pink Desktop Setup/
      └─ render_report.json
```

主图片文件名始终优先使用**各自 Pin 的真实标题**。同一批里标题重复时自动追加 `(2)`、`(3)`，不会覆盖。技术报告放进 `_reports/`，避免把主图片目录弄乱。

---

<a id="text-fonts"></a>
# 🔤 文字与字体还原

## 为什么之前会出现“字号对，但字体像默认字体”？

Pinterest 的 Shuffle 文字层通常只保存 `font_type / font_size / color / alignment` 等工程参数。更关键的是：**Pinterest Web 并不是用普通 DOM 文本来绘制 Collage 文字。** 当前实际捕获到的 Pinterest Web Renderer 会创建独立 Canvas，通过 `FontFace` 加载字体，再用 `CanvasRenderingContext2D.fillText()` 把文字先栅格化成 bitmap，最后把这张 bitmap 当作普通图层放进 Collage。

因此，旧版依赖 `getComputedStyle()` 去找文字 DOM 的思路并不可靠；日志中出现“0 层取得 Remix computed style”并不代表 Pinterest 没有字体，而往往代表**真正的文字根本不在 DOM 文本节点里**。

## v1.0.0：直接监听 Pinterest 自己的文字 Canvas

v1.0.0 在 Remix 打开前就安装文字渲染探针，监听 Pinterest 自己实际执行的 `fillText()`。对每一个可以匹配到的文字层，程序会记录：

- Pinterest 实际使用的 Canvas `font` 字符串；
- 文字颜色、对齐方式、baseline；
- Pinterest 自己生成的文字 Canvas 宽高；
- **Pinterest 自己渲染完成的文字 bitmap**；
- 当次页面实际加载的字体资源；
- 当次 Web Renderer 中的 `font_type → family → fontFile` 表。

这比读取侧栏 DOM 样式更可靠，因为捕获对象就是 Pinterest 最终用于合成 Collage 的文字栅格层。

### 双重渲染策略

v1.0.0 不会再只相信 `FontFace.load()` 成功。

1. 优先使用浏览器已经捕获到的对应字体二进制；没有时才按 Pinterest Runtime 字体表获取对应字体文件。
2. 使用 **FontFace 二进制 ArrayBuffer** 注册到隔离的内部字体 family，避免系统同名字体、Blob URL/CORS 或 family 冲突。
3. 先按照 Pinterest 的原生文字 raster scale 重新绘制一次。
4. 将这个结果与 Remix 中捕获到的 **Pinterest 原生文字 bitmap 做逐像素验证**。
5. 如果匹配，通过相同字体继续进行更高分辨率文字栅格化。
6. 如果不匹配，程序**禁止静默使用默认字体**，直接改用 Pinterest 自己捕获到的文字 bitmap，优先保证字体外观正确。

因此 v1.0.0 的文字策略是：

```text
能证明高清重绘与 Pinterest 原生文字一致
→ 使用高清字体重绘

不能证明一致
→ 使用 Pinterest 自己生成的文字 bitmap

两条都拿不到
→ 才进入 fallback，并明确写入警告
```

> 使用 Pinterest 原生文字 bitmap 的 fallback 可以最大程度保证字形样式一致；如果最终 Collage 输出尺寸远高于 Pinterest 原始文字 raster，它可能会比真正的矢量重绘稍软，但不会再为了“看起来高清”而换成错误的默认字体。

## 如何确认本次到底使用了哪种文字路径？

打开：

```text
render_report.json
```

查看：

```text
render.fontDiagnostics
```

重点看 `renderStrategy`：

```text
verified-highres-font
```

表示：字体二进制成功加载，并且低分辨率复刻结果已经和 Pinterest 自己的文字 bitmap 通过像素验证，因此最终使用高清重绘。

```text
captured-pinterest-raster
```

表示：高清字体重绘没有通过 Pinterest 原生 raster 验证，因此程序直接使用 Pinterest 自己生成的文字层，避免错误默认字体。

```text
unverified-highres-font
fallback-font
```

表示没有取得可用于像素验证的 Pinterest 原生文字 Canvas，或字体加载失败；这时报告中的 warning 值得重点检查。

完整技术说明见 [`docs/FONTS.zh-CN.md`](docs/FONTS.zh-CN.md)。

---

<a id="outputs"></a>
# 📁 输出文件

## Collage

默认使用 Pinterest 页面中显示的 **Pin 标题** 作为输出目录和主图片文件名。以标题 `Kawaii PC Wallpaper` 为例：

```text
renders/Kawaii PC Wallpaper/
└─ Kawaii PC Wallpaper.png
```

标题提取只认**当前 Pin 的标题区域**，优先读取 `data-test-id="pin-title-wrapper"` 中的 `h1`。你提供的长 XPath 也作为兼容性备用，但不会作为唯一规则，因为 Pinterest 的 `div[n]` 层级很容易变化。程序已经明确取消“全页面任意 `h1`”兜底，因此不会再把保存面板或 Board UI 中的 `收藏到 3`、`收藏到 PINK` 之类文字误当成标题。

如果稳定标题区域暂时不可用，才会尝试当前 PinResource 自己的 `closeup_unified_title / grid_title / title / seo_title`，最后才尝试安全过滤后的 `og:title`。`rich_summary.display_name`、任意全局 `h1`、Board/保存按钮文案都不再作为标题来源。

如果标题包含 Windows/Linux 文件名非法字符，程序会安全清理。若同名目录已经存在，则自动使用 `Kawaii PC Wallpaper (2)`、`(3)`，不会覆盖已有结果。

同时包含：

```text
analysis.json
render_report.json
README_RESULT.txt
```

如果启用 `--reference`，还可能出现：

```text
RECONSTRUCTED_REFERENCE_*.png
PUBLISHED_REFERENCE.png
DIFF_REFERENCE_x4.png
```

## 普通静态图片

普通静态 Pin 同样优先使用 Pin 标题。例如标题为 `Kawaii Character`：

```text
renders/Kawaii Character/
└─ Kawaii Character.jpg
```

不会因为你选择“4K”就把它强制插值成假 4K。

## Batch

同一批次不再为每个 Pin 创建独立顶层文件夹。所有主图片直接进入同一个批次目录，并按各自标题命名：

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
# ⌨️ 命令行用法

```bash
pinterest-hd-exporter [command] [options]
```

单张：

```bash
pinterest-hd-exporter export "https://www.pinterest.com/pin/123.../"
```

自定义 Collage 尺寸：

```bash
pinterest-hd-exporter export URL --size 2560x1440
```

批量 TXT：

```bash
pinterest-hd-exporter batch links.txt
```

保留 Capture：

```bash
pinterest-hd-exporter export URL --keep-capture
```

仅 Capture：

```bash
pinterest-hd-exporter capture URL
```

已有 Capture 重新渲染：

```bash
pinterest-hd-exporter render captures/example_CAPTURE.zip --size 3840x2160
```

环境检查：

```bash
pinterest-hd-exporter doctor
```

语言：

```bash
pinterest-hd-exporter export URL --lang zh-CN
pinterest-hd-exporter export URL --lang en
```

---

<a id="how-it-works"></a>
# ⚙️ 工作原理

## Collage 路径

```text
Pin URL
  ↓
锁定目标 Pin ID
  ↓
检测匹配的 Shuffle / Collage 数据
  ↓
如果有文字：进入 Remix 捕获 Pinterest 原生 Canvas 文字 bitmap + ctx.font + 实际字体资源
  ↓
读取图层顺序 / offset / scale / rotation / alpha / mask / text
  ↓
下载 Pinterest 当前暴露的高分辨率素材
  ↓
本地 Canvas 重建
  ↓
自动最大原生分辨率 / 自定义尺寸 PNG
```

当前重建的核心坐标模型仍使用 Pinterest Web 实际观察到的宽度基准：

```text
k = outputWidth / 375
x = outputWidth / 2 + offset.x * k
y = outputHeight / 2 + offset.y * k
```

详细见 [`docs/RENDERING_MODEL.zh-CN.md`](docs/RENDERING_MODEL.zh-CN.md)。

## 普通静态 Pin

```text
Pin URL
  ↓
读取目标 Pin 自己的 PinResource/页面数据
  ↓
选择当前最高可用静态源图
  ↓
Chromium 优先下载，Node fetch 备用
  ↓
原尺寸保存
```

---

<a id="limitations"></a>
# ⚠️ 可靠性与限制

已经实际验证/回归的项目侧能力包括：

- 真实 33 图层 Collage：31 图片层、2 文字层、28 Bitmap Mask，仍识别为 `supported`；
- 3840×2160 Collage 重建核心路径此前已经真实跑通；
- 普通静态 Pin 的 exact-target 识别；
- 单图片层 Collage；
- 页面相关推荐 Shuffle 隔离；
- Batch URL 提取、去重、失败继续和汇总；
- `font_type` fallback 50 项完整性；
- 动态文字样式/字体资源匹配逻辑的自动测试；
- 中文 / English；
- Windows / Linux Release 构建脚本。

仍然受 Pinterest 外部实现影响的部分：

- Remix DOM 结构或按钮名称发生大改；
- Pinterest 更换私有 Shuffle 数据格式；
- 字体资源不再由浏览器暴露，或使用无法关联的内部格式；
- 复杂动画 Effects；
- Bezier/向量 Mask；
- 登录验证、验证码、地区限制或账号限制；
- Pinterest CDN/网络/代理异常。

更多见 [`docs/VALIDATION.zh-CN.md`](docs/VALIDATION.zh-CN.md)。

---

<a id="portable-releases"></a>
# 📦 Windows / Linux Release

GitHub Actions 在 Tag `v*` 时自动构建：

```text
Pinterest-HD-Exporter-v1.0.0-windows-x64.zip
Pinterest-HD-Exporter-v1.0.0-linux-x64.tar.gz
```

便携 Release 包包含：

- Node.js runtime；
- npm dependencies；
- 与当前 Playwright 匹配的 Chromium；
- 程序源码和文档。

因此 Release 用户不需要单独安装 Node/npm/Chromium。

源码用户若已安装 Node.js 22+，也可以直接运行：

```text
Pinterest-HD-Exporter.cmd
```

或：

```bash
./Pinterest-HD-Exporter.sh
```

第一次会自动安装源码依赖与 Chromium。

---

<a id="security-privacy"></a>
# 🔐 安全与隐私

运行数据默认不会提交到 Git：

```text
data/
captures/
renders/
```

`data/pinterest-playwright-profile/` 可能包含 Pinterest 登录会话，**不要上传 GitHub，不要发给别人**。

v1.0.0 Capture ZIP 只保存重复渲染需要的数据；如果成功捕获文字字体，Capture 还可能包含 Pinterest 页面实际加载的对应字体二进制。它不会主动把浏览器 Cookie/Profile 放入 Capture。

Renderer 对 Capture 内的远程素材 URL 仍限制在 Pinterest `*.pinimg.com` HTTPS 资源，且对 ZIP/Entry 大小设置安全上限。

见：

- [`docs/SECURITY_AND_PRIVACY.zh-CN.md`](docs/SECURITY_AND_PRIVACY.zh-CN.md)
- [`SECURITY.zh-CN.md`](SECURITY.zh-CN.md)

---

<a id="development"></a>
# 🛠️ 开发与测试

```bash
npm install
npm run setup-browser
npm run check
npm test
npm start
```

Node.js：

```text
>= 22
```

主要源码：

```text
src/
├─ cli.mjs
├─ i18n.mjs
├─ render.mjs
├─ doctor.mjs
├─ version.mjs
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
# 🚀 发布 Release

```bash
git tag v1.0.0
git push origin v1.0.0
```

`.github/workflows/release.yml` 会在 Windows / Ubuntu runner 分别安装匹配 Chromium、运行 Doctor、构建便携目录，然后创建 GitHub Release。

详细见 [`docs/RELEASE_GUIDE.zh-CN.md`](docs/RELEASE_GUIDE.zh-CN.md)。

---

<a id="legal"></a>
# ⚖️ 法律与负责任使用

本工具是非官方研究/实用项目，依赖 Pinterest 当前网页实际暴露给浏览器的数据。Pinterest 的功能、网页结构和服务条款可能变化。

请：

- 优先处理你自己创建或有权使用的 Pin/Collage；
- 不绕过访问控制；
- 不将本工具用于大规模未经授权采集；
- 不重新分发无权使用的第三方素材；
- 自行确认你的使用符合 Pinterest 当前条款及所在地法律。

见 [`docs/LEGAL_AND_RESPONSIBLE_USE.zh-CN.md`](docs/LEGAL_AND_RESPONSIBLE_USE.zh-CN.md)。

---

<a id="license"></a>
# 📜 License

本项目源码采用 **PolyForm Noncommercial License 1.0.0**：源码公开，但**禁止商业使用**。完整条款见 [`LICENSE`](LICENSE)。

因此本项目更准确地说是“**源码开放 / source-available，非商业许可**”，而不是允许商业使用的 MIT/Apache 类 OSI 开源项目。软件许可只覆盖本仓库代码，不授予 Pinterest 内容、商标或第三方素材的任何权利。
