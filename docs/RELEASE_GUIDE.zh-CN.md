# Release 发布指南

推荐 GitHub 仓库名：

```text
pinterest-hd-exporter
```

推荐 Description：

```text
Reconstruct Pinterest Collages as 4K/custom-size images and export the highest available source from standard static-image Pins.
```

## 发布 v1.0.0

仓库所有者执行：

```bash
git tag v1.0.0
git push origin v1.0.0
```

GitHub Actions 会分别在 Windows 与 Ubuntu runner 上：

1. `npm install` 安装锁定依赖；
2. 安装与 Playwright 版本匹配的 Chromium；
3. 运行 Environment Doctor；
4. 构建便携目录；
5. 打包 Windows x64 ZIP / Linux x64 tar.gz；
6. 自动创建 GitHub Release。

预期资产：

```text
Pinterest-HD-Exporter-v1.0.0-windows-x64.zip
Pinterest-HD-Exporter-v1.0.0-linux-x64.tar.gz
```

如果发布 Job 返回 403，请检查 Repository Settings → Actions → General → Workflow permissions 是否允许写入 Contents。

英文版：[`RELEASE_GUIDE.md`](RELEASE_GUIDE.md)
