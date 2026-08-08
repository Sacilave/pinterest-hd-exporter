# 参与贡献

[简体中文](CONTRIBUTING.zh-CN.md) | [English](CONTRIBUTING.md)

欢迎对兼容性、可靠性、隐私、跨平台能力和文档进行改进。

## 提交 PR 前

1. 不要提交真实浏览器 Profile、Capture Archive、渲染结果、HAR 或受版权保护的测试素材。
2. 安装依赖并运行：

```bash
npm install
npm run check
npm test
```

3. 行为修改应尽量小而明确，并说明针对哪一种 Pinterest Collage schema / Web 行为。
4. 遇到未支持特性时，应产生明确警告，而不是静默忽略。
5. 除非有充分理由，不要破坏普通用户的单步 `export` 流程。
6. v1.x 的核心范围仍是 Pinterest Collage，不要把项目扩展成通用 Pinterest 批量下载器。

## 代码原则

- ES modules (`.mjs`)；
- 优先 Node 内置能力，减少依赖；
- Capture/Render 保持可从 CLI 复用；
- 禁止硬编码账号 ID、Pin ID 或私人 URL；
- Pinterest 响应和用户提供的 Capture ZIP 都视为不可信输入；
- 优先通过数据/网络结构判断类型，DOM 自动点击只作为 fallback。

## 兼容性 Issue 建议包含

- 项目版本；
- 操作系统；
- 源码模式下的 Node 版本；
- 已脱敏的完整错误/警告；
- 已检查过的 `render_report.json` 片段；
- Pin 是否确实为 Pinterest Collage，是否还能在 Pinterest 打开/Remix。

如需上传 Capture ZIP，请先检查其中内容。绝对不要上传 `data/pinterest-playwright-profile/`、Cookie 或 Token。

## 贡献代码的许可

提交贡献即表示你同意：你的贡献可以作为本项目的一部分，按照仓库当前的 **PolyForm Noncommercial License 1.0.0** 进行分发。该仓库许可不授予商业使用权。
