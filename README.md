# Cursor 中文增强包

这是一个面向 **Windows Cursor** 的第三方汉化增强工具仓库。

它不是 Cursor 官方产品，也不是 Cursor Marketplace 插件，更不是单独的 skill。它的定位是：

- 一个可审查源码的独立工具仓库
- 一个对 `Codex / Cursor / Claude` 等 agent 友好的自动安装仓库
- 一个可持续维护的 Cursor 中文增强方案

## 适用范围

- 已支持：Windows 上的 Cursor
- 已验证版本：
  - Cursor `3.0.12`
  - VS Code 内核 `1.105.1`
  - 官方中文语言包 `1.105.0`

## 仓库包含什么

- 汉化核心脚本
- 翻译词库
- 安装、诊断、卸载、打包脚本
- 面向人类和 agent 的文档
- GitHub Actions 工作流

## 仓库不包含什么

- Cursor 原始安装文件
- 任何用户账号数据、历史对话、配置备份
- 运行时缓存、日志、截图、备份目录

## 快速安装

先把仓库拉到本地，然后在仓库根目录执行：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1
```

安装完成后可执行诊断：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\doctor.ps1
```

## 快速卸载

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\uninstall.ps1
```

## 常用入口

- `node scripts/cursor-zh-tool.js apply`
- `node scripts/cursor-zh-tool.js ensure`
- `node scripts/cursor-zh-tool.js verify`
- `node scripts/cursor-zh-tool.js start`

## 给 agent 的说明

如果你是让 `Codex / Cursor / Claude` 之类的 agent 自动帮你安装，请优先让它读取 [AGENTS.md](AGENTS.md) 和 [docs/install-agent.md](docs/install-agent.md)。

## 文档

- [人工安装说明](docs/install-human.md)
- [Agent 安装说明](docs/install-agent.md)
- [兼容性说明](docs/compatibility.md)
- [常见问题排查](docs/troubleshooting.md)

## 许可证

本仓库脚本、词库和文档使用 [MIT](LICENSE) 许可证。
