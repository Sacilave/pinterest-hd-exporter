# 渲染模型

本文记录 v1.0.0 当前采用的 Pinterest Web Collage 重建模型。它来自实际网页行为/数据观察，不是 Pinterest 官方 API 规范。

## 坐标

观察到的 Web Collage 使用逻辑宽度 `375`。对于输出画布 `W × H`：

```text
k = W / 375
x = W/2 + offset.x * k
y = H/2 + offset.y * k
renderScale = settings.scale * k
```

`items[]` 顺序作为图层顺序。支持基础 `alpha`、Z 旋转以及常见水平/垂直翻转。

## 图片与 Bitmap Mask

Renderer 优先选择 Pinterest 当前暴露的高分辨率/original 资源。Bitmap Mask 会按 `mask_bounds` 裁剪源图，再使用 mask alpha 合成。逻辑尺寸遵循当前观察到的 Collage 行为，最长边按约 320 逻辑单位归一化后再应用 scale。

## 文字

v1.0.0 的文字恢复不再使用通用 Canvas 估算，而是跟随当前实际观察到的 Pinterest Web Collage Renderer。

优先使用当次捕获的 Runtime `font_type → family → fontFile` 字体表；拿不到时才使用内置兼容表。当前模型处理：

- `font_type` 字体族/文件；
- family 名称包含 `Bold` 时 weight 700，否则 400；
- `font_size`、`color_hex`、`background_color_hex`；
- 左/中/右对齐；
- `300 × textScale` 换行宽度；
- 左右 `10 × textScale` padding；
- Canvas `ideographic` baseline；
- 通过真实字体 bounding box 计算行高；
- 连续多行背景块连接。

参考尺寸尽量保持 Pinterest 当前标准化 Raster 模型；HQ/4K 在保持同一逻辑几何的前提下提高字形栅格化分辨率。详见 `FONTS.zh-CN.md`。

## 未完整支持

- complex `effects` / motion filters；
- Bezier / vector masks；
- Pinterest 新增或未知 item type；
- 未公开的特殊混合/动画行为。

这些情况会进入 `render_report.json` 警告。

英文版：[`RENDERING_MODEL.md`](RENDERING_MODEL.md)
