# 支持的 Pin 类型

Pinterest HD Exporter v1.0.0 明确提供 **两种不同的渲染/导出模式**。它支持对“用户明确提供的一组具体 Pin URL”执行批量队列，但不是 Board/Profile 抓取器，也不会假装所有 Pin 都存在 Collage 工程数据。

## 1. Collage 图层重建：支持

当 Pinterest Web 能为目标 Pin 提供 Collage/Shuffle 数据（`v3_get_shuffle` 且存在可渲染 `items[]`）时，可以进行完整重建，包括：

- 常规多图层 Pinterest Collage；
- **只有 1 个图片图层的 Collage**；
- 素材来自普通 Pin 的 Collage；
- 包含产品 Pin 抠图的 Collage；
- 包含作者本地上传图片的 Collage；
- 常见文字图层；
- Bitmap Mask / 抠图。

在这个模式里，`3840×2160` 等目标尺寸是真正的重新渲染尺寸：程序会根据图层数据重新组合，并尽量使用 Pinterest 当前暴露的高分辨率素材。

## 2. 普通静态图片 Pin：直接高清导出

如果目标 Pin 本身不是 Collage，而是普通静态图片，并且 Pinterest 为它提供 `images.orig` 或其他最高可用静态图，v1.0.0 会直接保存该源图。

这个模式**不会虚构 Collage 图层，也不会为了写“4K”而把普通图片强行放大**。输出尺寸保持 Pinterest 当前真正能提供的最高源图尺寸。

本质上属于普通静态图片的产品 Pin，也可以走这个模式。

## 3. Collage 仍存在但拿不到 Shuffle：降级模式

少数 Pin 仍会标记为由 Collage/Shuffles 制作器发布，但当前 Pinterest Web 已经不再暴露可重建的 Shuffle items。v1.0.0 会在确认拿不到图层后，降级保存该 Pin 当前最高可用的已发布成品图。

报告会明确标记为 `flat-collage-fallback`，不会把它冒充为图层重建结果。

## 部分支持

当 Collage 中存在以下能力时，Renderer 属于 best-effort：

- 复杂 Effects；
- Bezier / vector mask；
- Pinterest 新增的未知 item type；
- 源素材缺失；
- Pinterest 内部 schema 变化。

这些情况会写入 `render_report.json`，而不是静默宣称 100% 还原。

## v1.0.0 暂不支持

- 视频 Pin；
- Idea / Story Pin；
- Board / Profile / Search URL（必须提供具体 `/pin/...`）；
- 未发布 Collage 草稿作为稳定流程；
- 自动枚举/抓取 Board、Profile、Search 页面中的全部 Pin。

> 批量模式支持用户自己提供多个具体 Pin URL，或 TXT 一行一个具体 Pin URL；这与自动抓取整个 Board/Profile 不同。

## 防止误判

Pinterest 的单个 Pin 页面还会加载相关推荐，其中也可能包含 Collage。v1.0.0 会先锁定**用户真正请求的目标 Pin ID**；如果该 Pin 提供 `pin.shuffle.id`，程序只接受对应 Shuffle ID。这样可以避免“目标其实是普通单图，但页面下方推荐了一个 Collage，于是程序误抓推荐内容”的问题。
