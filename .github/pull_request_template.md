## Summary / 变更摘要

Describe the change and why it is needed. / 说明修改内容及原因。

## Compatibility target / 兼容性目标

- Pinterest Web behavior/schema affected / 涉及的 Pinterest Web 行为或 schema：
- Capture or Render stage / Capture 或 Render 阶段：
- Pin type / Pin 类型（Collage / 单图层 Collage / 普通静态图片 / 其他）：

## Validation / 验证

- [ ] `npm run check`
- [ ] `npm test`
- [ ] No `captures/`, HAR, browser profile or private account data included / 未包含 Capture、HAR、浏览器 Profile 或私人账号数据
- [ ] Unsupported behavior produces an explicit warning instead of silent corruption / 未支持行为会产生明确警告而不是静默错误
- [ ] Change does not accidentally broaden v1.x into a general Pinterest downloader / 未误将 v1.x 扩展成通用 Pinterest 下载器

## Notes / 备注

Include only sanitized logs/data. / 仅提供已脱敏日志与数据。
