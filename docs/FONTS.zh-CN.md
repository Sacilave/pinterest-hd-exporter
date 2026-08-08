# Pinterest Collage 文字与字体 — v1.0.0

## 关键结论

Pinterest Collage 的文字并不是普通 DOM 文本。当前实际捕获到的 Pinterest Web Renderer 会：

1. 根据 `font_type` 选择字体族和字体文件；
2. 通过 `FontFace` 加载字体；
3. 创建独立 `<canvas>`；
4. 使用 `CanvasRenderingContext2D.fillText()` 绘制文字；
5. 把这个文字 Canvas 转成 bitmap；
6. 再把 bitmap 当成 Collage 图层合成。

因此 `getComputedStyle()` 只能作为辅助信息，不能证明 Collage 最终到底用了什么字体。

## v1.0.0 的字体恢复路径

### 1. 监听 Pinterest 自己的 Canvas 文字绘制

Capture 在 Pinterest 页面脚本运行前安装 Canvas probe，监听 `fillText()`。对匹配到的文字层记录：

- 实际 `ctx.font`；
- `fillStyle`、`textAlign`、`textBaseline`；
- Canvas 宽高；
- Pinterest 自己绘制完成的文字 PNG bitmap；
- 页面 URL 与捕获时间。

这个 bitmap 是后续字体验证的“视觉真值”。

### 2. 运行时字体表和真实字体资源

同时继续捕获：

- 当前 `s.pinimg.com/webapp/...` bundle 中的 `font_type → family → fontFile`；
- Remix 实际请求的 TTF/OTF/WOFF；
- 内置 0–49 映射只作为 fallback。

### 3. 使用二进制 FontFace

Renderer 优先使用浏览器已捕获的、与目标字体文件强匹配的字体二进制；否则按照当前 Pinterest Runtime 字体表获取字体文件。

字体通过 `FontFace(family, ArrayBuffer)` 直接注册到隔离的内部 family，不再依赖 Blob URL，也避免同名系统字体覆盖和第二次字体网络请求造成的不确定性。

### 4. 像素验证，而不是只看 `load()`

`FontFace.load()` 成功只能说明浏览器接受了字体数据，并不能证明最终 Canvas 字形一定和 Pinterest 原生文字一致。

v1.0.0 会先按照 Pinterest 的原生文字 raster scale 重画一次，然后和 Remix 中捕获到的 Pinterest 文字 bitmap 做逐像素比较：

```text
匹配
→ verified-highres-font
→ 使用同一字体进行更高分辨率重绘

不匹配
→ captured-pinterest-raster
→ 直接使用 Pinterest 自己生成的文字 bitmap
```

这样就不会再出现“字体加载日志显示成功，但最终其实是默认字体”的静默失败。

## 仍然保留的 Pinterest 文字模型

根据真实 Pinterest Web bundle，Renderer 继续复现：

- family 名称包含 `Bold` 时使用 700，否则 400；
- `font_size`；
- `color_hex` / `background_color_hex`；
- `alignment 0/1/2`；
- `300 × textScale` 自动换行宽度；
- `10 × textScale` 左右 padding；
- `ideographic` baseline；
- 字体 bounding box 行高；
- 连续多行背景块圆角连接；
- `settings.scale / offset / rotation / alpha`。

## 诊断字段

查看：

```text
render_report.json → render.fontDiagnostics
```

重点字段：

- `pinterestCanvasFont`：Pinterest 自己在 Remix 中使用的 Canvas font 字符串；
- `source`：字体二进制来源；
- `status`：字体是否成功以二进制方式加载；
- `nativeRasterComparison`：原生 raster 像素比较结果；
- `renderStrategy`：最终文字渲染策略。

推荐状态：

```text
verified-highres-font
```

或保真 fallback：

```text
captured-pinterest-raster
```

如果出现：

```text
unverified-highres-font
fallback-font
```

说明当前 Pinterest 页面没有暴露足够的原生文字证据，或字体资源加载失败。

## 质量边界

`captured-pinterest-raster` 能优先保证**字体样式与 Pinterest 一致**，但它本质仍是 Pinterest 原生文字 bitmap；如果最终导出尺寸远大于原生 raster，文字可能略软。只有 `verified-highres-font` 才同时具备“字体已验证一致 + 更高分辨率重绘”。

Pinterest Collage/Shuffle 和 Web Renderer 都属于私有 Web 实现，不是稳定公开 API，未来网页结构变化仍可能需要更新。
