# Query Fan-Out Generator

Query Fan-Out Generator 是一个 Cloudflare-first 的单点工具：输入一个核心问题、主题词或搜索意图短语，返回一组结构化的“可能子查询 / 扩展问题”，帮助 SEO / GEO、内容团队与独立站运营者判断 AI 搜索下的内容覆盖面。

## 产品定位
- **正式名称：** Query Fan-Out Generator
- **目标域名：** `https://queryfanout.toolchapter.com/`
- **架构：** Worker + Static Assets
- **运行时：** Cloudflare Worker
- **核心交互：** 单一输入框 → 单次生成 → 结构化结果 → 一键复制

## V1 包含内容
- 单一输入框：输入核心问题、主题词或查询短语
- 返回 4 组结构化 fan-out 子查询
- 明确区分工具用途、输出含义与适用场景
- 原生 HTML + CSS + JS 前端
- Worker 提供同源 `POST /api/generate` 与 `GET /health`
- 未配置模型密钥时，仍可使用 deterministic fallback 结果完成演示与 QA

## 非目标
- 不做通用 AI 聊天
- 不做关键词搜索量/难度平台
- 不做 SERP 抓取或排名监控
- 不做账号、历史记录、团队协作

## 本地开发
```bash
npm install
npm run check
npm run preview
```

## 环境变量
可选：
- `OPENROUTER_API_KEY`
- `OPENAI_API_KEY`
- `AI_MODEL`
- `PUBLIC_BASE_URL`

如果未配置模型密钥，Worker 会自动降级为 deterministic fallback fan-out 生成逻辑。

## 验证
- `npm run check`
- `npm run deploy:dry-run`
- `npx wrangler deploy`
- 部署后验证：
  - `GET /health`
  - `POST /api/generate`

## 部署
标准生产部署：
```bash
npm run deploy
```

也可直接使用：
```bash
bash scripts/deploy.sh
```

Worker 通过 `wrangler.toml` 将 `queryfanout.toolchapter.com/*` 绑定到同一项目，首页与 API 同源提供。
