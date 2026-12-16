# FUZUKI 静态官网

使用 Astro 静态构建和 React 交互组件。产品、选型证据与价格只取自已发布的公开数据。构建时生成中文和英文索引，浏览器本地完成检索、条件筛选、规则匹配和清单整理。测试站禁止提交真实询价。

## 构建

需要 Node 24 和 npm。使用 `npm ci --ignore-scripts --no-audit --no-fund` 安装锁文件指定的依赖，再执行 `npm run ci`。Linux 上可执行 `bash scripts/check.sh` 复核完整流程。设置 `PUBLIC_PREVIEW=1` 开启预览标识和提交限制。

- `data/public-catalog.json` 为本次发布的公开产品、规格和价格快照。`data/catalog-sha256.json` 列出图册文件名、字节数和摘要。
- `src/views` 和 `src/pages` 负责中英文静态构建。`src/features` 提供页面、目录与选型交互。`public/crossref`、`public/export`、`public/drawings` 是独立专题。
- `dist/` 仅为静态产物。图册 PDF、公开产品媒体和下载包由独立只读存储提供，均通过同站 URL 访问。完整预览依赖该挂载和查询参数到静态文件的路由配置。
- `staging` 推送后自动构建并校验测试站。正式包只能从 main 经 production 环境人工审批后发布。

## 发布检查

默认使用预览构建。生产作业执行 `bash scripts/check.sh production`，设置 PUBLIC_PREVIEW=0 并使用公开 robots 策略。完整静态包通过受限命令安装并在服务器内部验证。生产旧版本回滚只接受已验证的正式静态包，拒绝占位演练版。切流后设置 FUZUKI_RELEASE_ID 为实际构建编号，执行 `node scripts/smoke-check.mjs --production` 检查公开域名、页面、专题和图册。
