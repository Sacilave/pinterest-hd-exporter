# Roadmap

v1.0.0 当前稳定目标包括：

- Pinterest Collage/Shuffle 自定义尺寸 PNG 重建；
- 普通静态 Pin 最高可用源图直接导出；
- 用户明确提供 Pin URL / TXT 的顺序批量队列；
- Pinterest Runtime 字体表捕获 + 当前 Web 文字模型重建；
- 中英文交互 CLI；
- Windows/Linux 便携 Release。

Pinterest Web 内部结构仍属于私有实现，不是稳定公开 API。

## 下一阶段重点

- 扩展 Pinterest Effects 支持，同时保持结果可验证；
- 增加更多 Bezier/向量 Mask；
- 加强文字/背景边缘场景的 Reference Diff；
- 增加更严格的 Runtime Schema 版本识别与回归 Fixture；
- 为大批量任务增加可恢复/重试机制，同时默认仍保持顺序执行；
- 有明确需求时增加 macOS Release；
- 收集更多字体类型和 Collage 布局的真实回归样本。

## 当前明确不做

- 自动爬取整个 Board/Profile/Search；
- 视频/Idea/Story 下载管线；
- 绕过 Pinterest 登录或访问控制；
- 在没有真实源像素时宣称可以无损恢复所有低分素材。
