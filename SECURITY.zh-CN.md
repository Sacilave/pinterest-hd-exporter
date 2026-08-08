# 安全策略

[简体中文](SECURITY.zh-CN.md) | [English](SECURITY.md)

## 支持版本

安全修复优先针对最新稳定版本。

## 报告问题

不要在公开 Issue 中上传：

- Cookie；
- Session Token；
- 完整 HAR；
- 浏览器 Profile；
- 私有 Pinterest 内容；
- 与复现无关的个人信息。

如果仓库未配置私密漏洞报告渠道，请只创建不含敏感数据的最小公开 Issue，并向维护者询问安全联系方式。

## 安全重点

- Capture 数据泄漏；
- Release 意外打包私人运行数据；
- 路径处理与任意文件覆盖；
- 非预期 Credential/Profile 复用；
- 恶意/异常 Capture ZIP；
- 非 Pinterest 资源 URL 请求；
- 不可信 Pinterest 响应解析。
