# Agent 安装说明

这个文档是给 `Codex / Cursor / Claude` 这类 agent 用的。

## 非交互安装流程

1. 读取仓库根目录的 `AGENTS.md`
2. 确认以下条件成立：
   - Windows
   - PowerShell 可用
   - `node` 在 `PATH` 中
3. 检测 Cursor 安装目录
4. 执行：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1
```

5. 再执行：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\doctor.ps1
```

6. 最终报告应包含：
   - Cursor 路径
   - Cursor 版本
   - VS Code 内核版本
   - 官方语言包兼容状态
   - 快捷方式是否创建成功
   - 日常启动命令

## 推荐输出格式

- `Cursor path`
- `Cursor version`
- `VS Code core version`
- `Language pack compatibility`
- `Install result`
- `Verify result`
- `Shortcut result`
- `Start command`

## 禁止事项

- 不上传 `cursor/` 安装目录
- 不上传 `state/` 运行时数据
- 不修改用户 profile 数据
- 不把这个仓库描述成 Cursor 官方插件
