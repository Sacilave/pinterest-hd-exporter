# 安全与隐私

## 登录 Profile

Pinterest 登录状态只保存在：

```text
data/pinterest-playwright-profile/
```

它可能包含已认证 Session，严禁提交或分享。程序不会主动使用你的日常 Chrome Profile。

## Capture ZIP

v1.0.0 的 Capture 仅保存重复导出需要的 Shuffle/Collage 数据或普通静态 Pin 图片元数据，不保存完整 HAR、Cookie、Profile 或页面截图。但其中仍可能包含图片 URL、图层文字、Pin/Shuffle ID；文字捕获成功时还可能包含 `font_map.json`、文字样式诊断和 Pinterest 页面实际加载的字体二进制，因此公开分享前应检查。

## Git

`.gitignore` 默认忽略 `data/`、`captures/`、`renders/`、`node_modules/` 和构建产物。

## 不可信输入与网络

Capture ZIP 属于不可信输入。程序对 ZIP 本体、单 Entry 和总解压量设置上限，并只在内存中读取需要的 JSON/TXT/字体 Entry，不会直接把任意 Archive 路径解压到文件系统。

Renderer 从 Capture 读取的远程素材 URL 只允许 HTTPS Pinterest `*.pinimg.com` 域名。程序会访问 Pinterest Web、`i.pinimg.com`、`s.pinimg.com` 等 Pinterest 当前使用的资源域名，不需要第三方云端中转服务。

英文版：[`SECURITY_AND_PRIVACY.md`](SECURITY_AND_PRIVACY.md)

> v1.0.0 的文字 Capture 还可能包含 Pinterest Remix 自己生成的文字层 PNG bitmap，用于字体像素验证和保真 fallback。它只包含该 Collage 的文字栅格，不包含浏览器截图或 Cookie。
