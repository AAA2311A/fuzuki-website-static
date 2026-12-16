# Fuzuki 静态站发布演练

此仓库的 Phase 1 仅构建单页占位符。构建产物没有服务端渲染、Node 常驻进程或数据库依赖。使用 Node 24、npm 和 Python 3，在 Linux 上执行 `bash scripts/check.sh`。Windows 可分步执行。

```powershell
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd run ci
python -B -m unittest discover -s tests -p 'test_*.py' -v
```

CI 校验数据契约、类型、静态页面、发布标识和禁收录策略。仅允许空演练数据，打包范围限于 index.html 和 robots.txt。构建版本来自 package.json。构建编号由 Actions 生成。Windows 测试仅在测试夹具内适配目录链接，原子替换由 Linux 验证。

| 工作流 | 入口 | 目标 |
|---|---|---|
| ci.yml | PR 与 push | 检查和本机回归 |
| deploy-staging.yml | staging 分支 push | 受保护的演练站 |
| deploy-prod.yml | main 分支 push，或手动运行 | 经过 production 环境审批的独立回环站 |
| rollback-prod.yml | main 手动选择 previous 或已验证编号 | 同一隔离站，不重新构建 |

生产演练目录仅供本机验证。发布前必须先配置独立目标、分环境 SSH 强制命令、主机指纹和 GitHub 环境审批。未配置好审批时不要向 main 推送。不得将旧站路由或工作台服务接入演练目录。
