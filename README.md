# dotwellknown

DotWellKnown 的站点源码 —— [dotwellknown.io](https://dotwellknown.io)

一句话定位：**面向全球品牌的 Agent 可发现性审计与 Agent Card 托管。让每一个 Agent 都知道你。**

**语言主轴：根站是英文**（`/`），中文在 `/zh/`，繁体在 `/zh-tw/`，其余七个语种各有本地化落地页并导流到英文长文。这个顺序不是审美选择——卖的是海外可见性，根路径的语言就是最直白的自我声明。

这个仓库同时是内容站和技术样本：所有文章用 Markdown 写，构建成静态 HTML（保证 AI 爬虫能直接读到正文），在 `/.well-known/agent-card.json` 上部署一份符合 A2A 规范的服务契约，并带一个真的能跑的诊断接口。

---

## 技术栈

| 部分 | 选型 |
| --- | --- |
| 站点框架 | [VitePress](https://vitepress.dev/) 1.x |
| 运行时 | Node.js >= 20 |
| 托管 | Cloudflare Pages |
| 域名 | dotwellknown.io |
| 内容格式 | Markdown（含 frontmatter） |

**刻意不使用 SSR / SPA。** 静态生成能保证正文出现在第一次 HTML 响应里——这是 GEO 的地基，因为主流 AI 爬虫不执行 JavaScript。

---

## 本地开发

```bash
npm install
npm run docs:dev        # http://localhost:5173
npm run docs:build      # 产物在 docs/.vitepress/dist
npm run docs:preview    # 预览构建产物
```

---

## 部署到 Cloudflare Pages

在 Cloudflare 后台的 Pages 项目 `dotwellknown` 里，连接本仓库的 `main` 分支，配置如下：

| 配置项 | 值 |
| --- | --- |
| Framework preset | VitePress |
| Build command | `npm run docs:build` |
| Build output directory | `docs/.vitepress/dist` |
| Node version | `20` 或更高（环境变量 `NODE_VERSION=22`） |

每次 push 到 `main` 会触发一次自动构建与部署。

> 线上 `https://dotwellknown.io` 的自定义域现在绑定的是 Worker `dotwellknown`（`npx wrangler deploy`，见下方「Agent 同源入口」的 `npm run deploy`）；上面的 Pages 项目仍可访问 `dotwellknown.pages.dev`，但自定义域不指向它，且 Pages 的构建里没有 `/agent/`。

**不要关闭 Bot Fight Mode 之外的 AI 爬虫访问。** 具体说：Cloudflare 的 Bot Fight Mode 必须保持关闭，否则 GPTBot、ClaudeBot、PerplexityBot 会被一并拦截，整站的 GEO 目标失效。

---

## Agent 同源入口（/agent/）

WellKnown Agent（Vue SPA + 后端 API，源仓库 `wellknown-agent`）同源挂在 `https://dotwellknown.io/agent/`，与 `https://ai.boraydata.com/agent/` 等价，导航栏各语种的「Agents / 智能体」入口直接指向它（`config.mts` 的 `transformHtml` 自动补 `?lang=`）。

- **静态**：`wellknown-agent/frontend/dist` 在构建时由 `scripts/sync-agent-dist.mjs` 拷进 `docs/.vitepress/dist/agent/`（产物目录，已在 `.gitignore`，不进仓库）；`wellknown-agent/assets` 的 4 个发现文件拷到 `dist/agent/` 根，由 Worker 应答 `/agent/.well-known/agent-card.json`、`/agent/.well-known/agent.json`、`/agent/agent-card.json`、`/agent/llms.txt`、`/agent/.well-known/llms.txt`、`/agent/robots.txt`、`/agent/sitemap.xml`。
- **动态**：`/agent/api/*`、`/agent/files`、`/agent/r/*`、`/agent/mcp/*`、`/agent/healthz` 由 Worker 原路径、原方法流式透传到 `https://ai.boraydata.com`（208 nginx → 206 后端），SSE 与上传不缓冲；沙箱终端/桌面的 WebSocket 升级请求同样透传；上游 `Location` 改回同源相对路径，`Set-Cookie` 去掉 `Domain` 属性。
- **SPA 兜底**：`/agent/*` 下无扩展名且不是静态文件的路径回 `dist/agent/index.html`；`/agent`（无斜杠）301 到 `/agent/` 并保留 query；`?lang=` 写 `localStorage.locale` 后 `replace` 回同一路径（`server.py` 的 `login_page` 等价物）；`/agent/` 在 `Accept` 不含 `text/html` 时回服务索引 JSON。
- **文档站**：`dist/agent/docs/` 的页面以 `/docs/` 为资源前缀（与 `ai.boraydata.com/docs/` 对齐），Worker 把 `/docs/*` 映射到 `/agent/docs/*`，所以 `/agent/docs/` 的样式与脚本在 dotwellknown.io 上也能加载。
- **静态路由排除**：`wrangler.jsonc` 的 `run_worker_first` 只排除站点自身的 `!/assets/*`（由 ASSETS 直接发）；`/agent/*` 全部先经 Worker，这样 ASSETS 缺 `/agent` 产物时（见下条）还能回落源站。
- **兜底**：`ASSETS` 里找不到 `/agent` 静态文件（含 `config.js`、chunk、`docs/`、发现文件）时，Worker 把同一路径透传到 `https://ai.boraydata.com`，`/agent/*` 不会出现 404。
- **发布**：`npm run deploy` = `docs:build` → `sync:agent` → `wrangler deploy`。本机需有同级 `wellknown-agent` 仓库（`WELLKNOWN_AGENT_DIR` / `AGENT_DIST` 可覆盖路径）。⚠️ 仓库已连 **Cloudflare Workers Builds**：推送 `main` 后自动构建只跑站点构建、不带 wellknown-agent 产物，会把本地部署的 `/agent` 静态文件覆盖掉（此时 `/agent` 走源站兜底，功能可用但变慢）。要么在 Dashboard → Workers & Pages → dotwellknown → Settings → Builds 关闭自动部署（推荐，保持本地 `npm run deploy`），要么让构建机也产出 agent 产物。

已知限制：

| 项 | 说明 |
| --- | --- |
| 请求体上限 | Cloudflare Free 代理上限 100 MB；经 `/agent/` 上传超过 100 MB 的文件会被 Cloudflare 拒绝（后端上限 500 MB），大文件仍走 `https://ai.boraydata.com/agent/` |
| 回源延迟 | Worker 到中国源站跨境回源：`/agent/healthz` 实测 1.1–2.8 s，直连 `ai.boraydata.com` 约 0.07 s；静态页走 CF 边缘缓存不受影响，API 调用会多这 1–3 秒 |
| 自动部署覆盖 | Workers Builds 推送 `main` 自动部署不含 `/agent` 静态产物；Worker 兜底回落源站保证可用，但静态资源会变慢。校验命令：`npm run verify:agent`（13 项） |
| 客户端 IP | 后端看到的是 Cloudflare 出口 IP，按 IP 的公共限流桶（如邀请查询 30 次/分）对所有经 dotwellknown.io 的访客共享 |
| 维护耦合 | 前端改版要先在 `wellknown-agent` 构建 `frontend/dist`，再在本仓库 `npm run deploy` |

---

## Edge API v2（/api/v2/，Cloudflare 原生轻后台 PoC）

站点自有轻数据（订阅 leads、诊断结果缓存、公开目录、KV 限流）放在 Cloudflare D1 + KV + Worker 上，不经过国内源站。wellknown-agent 的重业务后台（账号/租户/知识库/文档解析/向量检索/聊天）仍在 206 Go 后端，不在此范围。

**绑定**（`wrangler.jsonc`）：

| 绑定 | 类型 | 资源 | 说明 |
| --- | --- | --- | --- |
| `EDGE_DB` | D1 | `wellknown-edge`（`cc730516-9c9b-4458-a8f8-8c73192a6997`，APAC 主库） | 表 `leads` / `diagnose_cache` / `catalog`，迁移在 `migrations/edge/0001_init.sql` |
| `EDGE_RATE_LIMIT` | KV | `EDGE_RATE_LIMIT`（`1cab0583bcec4c449c11c0bd7e11da15`） | 分钟级粗限流计数（`rl:<bucket>:<window>:<ip_hash>`，非原子） |
| `EDGE_ADMIN_TOKEN` | Secret（可选） | — | 配置后才允许 `POST /api/v2/catalog`；未配置返回 503 |

**接口**（入口 `src/edge-api.mjs`，`src/index.ts` 在 `/agent`、`/mcp` 之前分发）：

| 方法与路径 | 作用 |
| --- | --- |
| `GET /api/v2` | 服务索引与端点清单 |
| `GET /api/v2/health` | D1（`SELECT 1`）与 KV 连通性 |
| `POST /api/v2/leads` | 订阅登记写 `leads`（与 `/api/subscribe` 同构：邮箱+域名去重、退订令牌沿用；带 `hp` 蜜罐字段；10 次/分/IP） |
| `GET\|POST /api/v2/unsubscribe?t=<token>` | 退订（把 `leads.status` 置 `unsubscribed`） |
| `GET\|POST /api/v2/diagnose?url=example.com&lang=zh` | 先查 `diagnose_cache`（24h TTL，按域名+语言），未命中再调 `diagnose()` 并回写 D1；20 次/分/IP |
| `GET /api/v2/diagnose-cache?domain=example.com&lang=en` | 只读缓存 |
| `GET /api/v2/catalog?kind=agent&limit=20` | 公开目录（种子 3 条） |
| `POST /api/v2/catalog` | 目录 upsert（`Authorization: Bearer <EDGE_ADMIN_TOKEN>`） |
| `GET /api/v2/stats` | 各表行数（leads / pendingLeads / cachedDomains / catalog） |

**迁移与校验**：

```bash
npx wrangler d1 migrations apply EDGE_DB --remote   # 执行 migrations/edge/*.sql
npm run verify:v2                                    # 只读冒烟，9 项
```

E2E 实测（2026-12-29，线上 `https://dotwellknown.io`）：leads 写入/去重/退订、蜜罐、非法输入 400、限流 429、诊断缓存 miss→hit、`diagnose-cache` 读取、无 token 的 catalog 写入 503、未知路径 JSON 404、CORS 预检 204 全部通过；既有 `/api/unsubscribe`、`/api/diagnose`、`/.well-known/x402`、`/agent/healthz` 与首页回归通过。

---

## 目录结构

```
.
├── docs/
│   ├── .vitepress/
│   │   ├── config.mts           # 站点配置：语言主轴、sitemap、导航、JSON-LD
│   │   └── theme/
│   │       ├── index.ts          # 主题入口，注册 Diagnose 组件
│   │       ├── Diagnose.vue      # 诊断页前端组件
│   │       └── custom.css        # 品牌色与排版微调
│   ├── index.md                  # 英文首页（根站）
│   ├── writing/                  # 英文文章区
│   │   ├── index.md
│   │   ├── what-is-geo.md
│   │   ├── agent-card.md
│   │   └── a2a-vs-mcp.md
│   ├── diagnostic.md             # 英文诊断页（内嵌 Diagnose 组件）
│   ├── report.md                 # 英文基准报告页
│   ├── video/index.md            # 视频页（嵌入 B 站，不存视频文件）
│   ├── agent-card.md             # 本站 Agent Card 的说明页
│   ├── about.md
│   ├── a2a-channel.md
│   ├── zh/                       # 简体中文整站（结构同上）
│   ├── zh-tw/ ja/ ko/ de/ fr/ es/ pt/ ru/ ar/   # 各语种本地化首页
│   └── public/                   # 原样复制到站点根目录
│       ├── robots.txt
│       ├── llms.txt
│       ├── favicon.svg
│       ├── 19aafd6d…b8b4.txt     # IndexNow 密钥文件
│       └── .well-known/
│           └── agent-card.json   # 对外公开的服务契约
├── data/benchmark/
│   ├── brands.json               # 50 个出海品牌样本
│   └── queries.json              # 20 条商业发现型 query
├── scripts/
│   ├── indexnow.mjs              # 主动推送
│   ├── sync-agent-dist.mjs       # 把 wellknown-agent 的 dist/assets 拷进 dist/agent/（/agent/ 入口）
│   ├── verify-schema.mjs         # JSON-LD / llms.txt 校验
│   ├── verify-mcp.mjs            # MCP 协议与工具校验
│   └── benchmark/collect.mjs     # 基准采集与计分
├── src/
│   ├── index.ts                  # Cloudflare Worker 入口（MCP + A2A + 诊断）
│   ├── mcp.mjs                   # MCP Streamable HTTP 端点与工具
│   ├── diagnose.mjs              # 诊断核心，Worker 与 Node 共用
│   └── server.mjs                # 31.208 兜底服务
├── server.json                   # MCP 官方 Registry 的发布清单
├── package.json
└── README.md
```

---

## 写一篇新文章

1. 英文版：`docs/writing/xxx.md`；中文版：`docs/zh/writing/xxx.md`（两边的 slug 保持一致，hreflang 靠这个配对）
2. 写 frontmatter：

```yaml
---
title: 文章标题
description: 一句话摘要，会进 SEO description 和 og:description
date: 2026-12-09
---
```

3. 在对应的 `writing/index.md` 里加一条链接
4. 在 `docs/.vitepress/config.mts` 的 `sidebar` 里加一项（英文在 root，中文在 zh）

**写作约定：**

- 正文第一段就要给定义或结论，不要铺垫
- 用二级标题切分，每节只讲一件事
- 数据必须带来源，不确定的数字不要写
- 代码块用真实可跑的命令，不要写 `your-domain` 之外的空壳

---

## 关键路径

| 路径 | 说明 |
| --- | --- |
| `/.well-known/agent-card.json` | Agent 服务契约，A2A 规范路径 |
| `/robots.txt` | 明确放行各类 AI 爬虫 |
| `/sitemap.xml` | 由 VitePress 自动生成 |
| `/llms.txt` | 给 Agent 与 coding agent 的纯文本站点索引 |
| `/<KEY>.txt` | IndexNow 密钥文件，内容必须正好等于文件名（去掉 `.txt`） |
| `/agent-card` | 卡片的人类可读说明页 |
| `/diagnostic` | 诊断页，中英各一份（`/zh/diagnostic`） |
| `/api/diagnose` | 诊断接口，`GET ?url=&lang=zh\|en` |
| `/mcp` | MCP Streamable HTTP 端点，工具：`diagnose_site` / `get_agent_card` |
| `/reports/` | 报告中心（多报告入口），中英各一份（`/zh/reports/`） |
| `/reports/avi-2026-12` | 指数报告第一版，旧 `/report` 由 Worker 301 到此 |
| `/reports.json` | 报告目录，构建时从 `data/reports/catalog.json` 生成 |
| `/reports/feed.xml` | Atom 订阅源，同上，构建产物 |
| `/writing/what-is-geo.md` | 任何页面的 Markdown 版本，构建时从源文件复制 |
| 任意 HTML URL + `Accept: text/markdown` | Worker 直接回 Markdown，不回 HTML |
| `/agent/` | WellKnown Agent 前端（同源入口，见「Agent 同源入口」） |
| `/agent/api/*`、`/agent/files`、`/agent/r/*`、`/agent/mcp/*`、`/agent/healthz` | Worker 透传到 `https://ai.boraydata.com` |
| `/agent/.well-known/agent-card.json`、`/agent/llms.txt` 等 | WellKnown Agent 的发现文件（与根路径 DotWellKnown 自己的卡片互不覆盖） |

## 内容协商：给爬虫的 Markdown

页面默认是 HTML（22–35 KB，带导航、目录、脚本）。同一页的 Markdown 通常只有几 KB：

```bash
curl -H "Accept: text/markdown" https://dotwellknown.io/reports/avi-2026-12
curl https://dotwellknown.io/reports/avi-2026-12.md
# 两条都返回 text/markdown; charset=utf-8
```

实现分两半，都在构建与 Worker 里，不靠 CDN：

- `config.mts` 的 `emitMarkdown()` 把 `docs/**/*.md` 去掉 frontmatter 后按 URL 路径写进 `dist/`；正文没有 H1 的（首页这种 hero 布局）用 frontmatter 的 `title` 补一行。
- `src/index.ts` 的 `acceptsMarkdown()` / `serveMarkdown()`：只在 GET/HEAD、且 `Accept` 里 `text/markdown` 的权重不低于 `text/html` 时生效；找不到对应 `.md` 就原样回落 HTML。响应带 `Vary: Accept` 与 `x-content-negotiated: markdown`。

注意：Markdown 响应是 `cache-control: no-store`，避免边缘缓存把 Markdown 发给浏览器；`.md` 文件本身照常走静态资源缓存。

## 结构化数据（JSON-LD）

每个页面都会带一个 `application/ld+json` 块，由 `docs/.vitepress/config.mts` 的 `transformHead` 生成，包含三个节点：

- `Organization` —— `@id` 固定为 `https://dotwellknown.io/#organization`，`sameAs` 指向 GitHub 仓库。以后加了 Wikidata、npm、X，就往这个数组里追加。
- `WebSite` —— 站级节点，声明 11 个语种。
- 本页节点 —— 文章页是 `TechArticle`（带 `datePublished` / `dateModified`），关于页是 `AboutPage`，文章列表是 `CollectionPage`，其余是 `WebPage`。

两条约定：日期只写 `YYYY-MM-DD`（带时分和时区的字符串会被 VitePress 的 head 管线改写，实测会坏掉）；`@id` 一旦发布就不要改。

## 主动推送（IndexNow）

IndexNow 是全链路里唯一一个「站点主动推、引擎立刻收」的接口。Google 没有对等入口，GPTBot 这类训练爬虫也没有提交入口。

```bash
npm run docs:build                 # 脚本读 dist/sitemap.xml
npm run indexnow -- --dry-run      # 先看要推哪些
npm run indexnow                   # 真推
npm run indexnow -- --since=2026-12-01        # 只推这段时间改过的
npm run indexnow -- --urls=https://dotwellknown.io/about
```

前提是 `docs/public/<KEY>.txt` 已经随站点部署，线上 `https://dotwellknown.io/<KEY>.txt` 返回 200 且内容等于密钥。密钥没上线时提交会返回 403 —— 这不是脚本的问题。

另外把 Cloudflare 的 **Crawler Hints** 打开（免费版可用），它会在缓存 MISS 时自动向 IndexNow 发信号，相当于常驻的被动版本。

## 校验

```bash
node scripts/verify-schema.mjs     # JSON-LD 是否可解析、@id 是否唯一、llms.txt 链接是否都在 sitemap 里
```

---

## 验证站点是否对 AI 可读

```bash
# 1. 正文是否在原始 HTML 里（不是靠 JS 渲染）
curl -s https://dotwellknown.io/writing/what-is-geo | grep -c "GEO"

# 2. Agent Card 是否可访问且是 JSON
curl -i https://dotwellknown.io/.well-known/agent-card.json

# 3. sitemap 是否存在
curl -s -o /dev/null -w "%{http_code}\n" https://dotwellknown.io/sitemap.xml
```

第一条返回 0，说明内容没有预渲染进 HTML，需要检查构建配置。

## 语言主轴

- 根站英文（`/`），简体 `/zh/`，繁体 `/zh-tw/`，其余七语种只有本地化落地页。
- 三处配置决定一切：`locales`（导航与文案）、`PAGE_ALT`（hreflang 配对）、`LANG_BY_PREFIX`（`inLanguage` 与 `og:locale`）。加语种要同时改这三处。
- 2026-12-09 做过一次翻转：原本中文在根、英文在 `/en`，现在反过来。`docs/en/` 已不存在，任何指向 `/en/` 的链接都是 bug。

## 诊断接口

```
GET /api/diagnose?url=example.com&lang=zh
```

六维权重：可读性 30 / robots 20 / JSON-LD 20 / sitemap 10 / llms.txt 5 / Agent Card 15。

只发 GET、8 秒超时、不执行 JavaScript、以 GPTBot 的 UA 请求——就是爬虫的视角。拒绝私网地址和非 80/443 端口。

Cloudflare Workers 能出站 fetch 任意公网地址，`wrangler deploy --dry-run` 已验证打包通过（Worker 约 30 KiB），所以默认跑在 Worker 上。

**31.208 兜底**：同一份 `src/diagnose.mjs` 也能当普通 Node 服务跑。

```bash
PORT=8787 STATIC_DIR=docs/.vitepress/dist node src/server.mjs
```

nginx 把 80/443 反代到 8787 即可。需要固定出口 IP，或者目标站对 Cloudflare 出口有地域限制时走这条；两边的判定逻辑是同一份代码，结果应当一致。

```ini
# /etc/systemd/system/dotwellknown-diagnose.service
[Unit]
Description=DotWellKnown diagnostic
After=network.target

[Service]
WorkingDirectory=/srv/dotwellknown
Environment=PORT=8787
Environment=STATIC_DIR=/srv/dotwellknown/docs/.vitepress/dist
ExecStart=/usr/bin/node src/server.mjs
Restart=always

[Install]
WantedBy=multi-user.target
```

## MCP 端点

`POST /mcp` 是一个远程 MCP server（Streamable HTTP），Claude、ChatGPT、Cursor、MCP Inspector 这类客户端可以直接连。只读、无鉴权、无 session；工具背后的判定逻辑和 `/api/diagnose` 是同一份 `src/diagnose.mjs`，两个入口不会给出两套结论。

| 工具 | 作用 |
| --- | --- |
| `diagnose_site` | 输入 `url`（可选 `lang=zh\|en`），返回 0–100 分、等级、六个维度、证据和修复顺序 |
| `get_agent_card` | 返回本站 `/.well-known/agent-card.json`，作为 A2A 服务契约的可用样例 |

协议层同时兼容两代 MCP：`initialize` 握手（2025-11-25 及更早）和 `_meta` 无状态请求（2026-07-28）。`server/discover`、`tools/list`、`tools/call` 都已实现；`GET` / `DELETE` 返回 405，因为没有 SSE 流和 session 可终止。CORS 只回显白名单内的 Origin（本站、主流 MCP 客户端、localhost），其余 403。

本地验证：

```bash
npm run verify:mcp             # 协议 + Agent Card，不发真实网络请求
npm run verify:mcp -- --live   # 再跑一次真实的 example.com 诊断
```

线上冒烟：

```bash
curl -s https://dotwellknown.io/mcp \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}' | jq '.result.tools[].name'
```

### 发布到 MCP 官方 Registry

`server.json` 已按官方 schema 写好，命名空间用 `io.dotwellknown/diagnose`。这是 remote-only server，不需要 npm 包，也不需要 `packages` 字段：

```bash
# 1. 装 CLI（macOS 用 brew；Windows 从官方 registry 的 Releases 页下载 mcp-publisher_windows_*.tar.gz）
brew install mcp-publisher

# 2. 生成 Ed25519 密钥和 DNS TXT 记录（需要 OpenSSL 3）
openssl genpkey -algorithm Ed25519 -out key.pem
openssl pkey -in key.pem -pubout -outform DER | tail -c 32 | base64
# 把 v=MCPv1; k=ed25519; p=<上面的 base64> 加到 dotwellknown.io 的 apex TXT

# 3. 登录并发布
mcp-publisher login dns --domain dotwellknown.io --private-key "$(openssl pkey -in key.pem -noout -text | grep -A3 'priv:' | tail -n +2 | tr -d ' :\n')"
mcp-publisher validate
mcp-publisher publish
```

发布后，官方 Registry 的 `https://registry.modelcontextprotocol.io/v0/servers?search=io.dotwellknown` 会出现这条记录；GitHub MCP Registry、PulseMCP 等下游目录会从它同步。`key.pem` 是私钥，不要提交到仓库。

## 报告订阅（登记接口）

诊断页底部有一个邮箱登记框，只做登记，不扫描、不发信：

```
POST /api/subscribe
{ "email": "a@b.com", "domain": "example.com", "lang": "zh", "interval": "weekly", "score": 62, "grade": "C" }
```

写入 D1 表 `subscribers`（`migrations/0001_subscribers.sql`）。同一个 `(email, domain)` 重复登记是更新已有行，不产生重复；退订过的再登记会回到 `pending`。`status` 的语义：

| status | 含义 |
| --- | --- |
| `pending` | 新登记，等后台下一次扫描与首封报告 |
| `active` | 发过至少一封 |
| `unsubscribed` | 点过退订链接 |

退订链接是 `GET /api/unsubscribe?t=<token>`，每行一个 token，邮件里直接放这个地址即可。

首次部署要建库并挂绑定：

```bash
npx wrangler d1 create dotwellknown-leads     # 把返回的 database_id 填进 wrangler.jsonc
npx wrangler d1 execute dotwellknown-leads --remote --file migrations/0001_subscribers.sql
```

绑定名固定为 `DB`。绑定缺失时接口返回 503 `storage_not_configured`，线上不会因此 500。

## 基准报告

`data/benchmark/` 放数据，`scripts/benchmark/collect.mjs` 是采集器。

```bash
node scripts/benchmark/collect.mjs --dry       # 只出计划，不花 token
node scripts/benchmark/collect.mjs --limit=3   # 小样本试跑
node scripts/benchmark/collect.mjs             # 全量：20 query × N 引擎 × 3 次
```

按需配 `OPENAI_API_KEY` / `PERPLEXITY_API_KEY` / `GEMINI_API_KEY` / `ANTHROPIC_API_KEY`，缺哪个跳哪个。跑完写 `data/benchmark/runs/run-*.json` 和同名 `-summary.json`。

**就绪度指数**不需要任何 key，纯抓取，和 `/api/diagnose` 同一套算法：

```bash
node scripts/benchmark/readiness.mjs --concurrency=6
# → data/benchmark/readiness-YYYY-MM-DD.json
```

2026-12-09 的首版结果已提交（`readiness-2026-12-09.json`）：50 家全样本均值 39.7、能访问的 36 家均值 49.6、0 家 A、0 家有 Agent Card、7 家 robots 屏蔽 AI 爬虫、15 家有真 `llms.txt`。报告页里的数字是从这份文件抄进去的，重跑后要手动同步。

首版数据没跑出来之前，页面上只放方法学、query 集和复现命令——不要把没跑出来的数字写进页面。

## 报告体系（多报告）

报告是**一个栏目 + 一串版次**，不是单页。三层各一支指数，共用一轮抓取的六维分数：

| 层 | 回答 | 指数 | 权重 |
| --- | --- | --- | --- |
| **ADO** · AI Discovery Optimization | AI 找得到、抓得走、读得懂吗 | AVI · AI 可见性 | readable 30 · robots 20 · sitemap 10 · llms 5（÷65） |
| **APO** · AI Presence Optimization | AI 愿不愿意拿你当证据引用 | ACI · AI 可引用 | structured 20（÷20） |
| **ATO** · AI Transaction Optimization | agent 能不能不问人直接成交 | ATI · AI 可交易 | agentCard 15（÷15） |

三层有顺序：前一层是后一层的前提。层名与指数名是全站口径，改一处就要全站一起改——`llms.txt`、首页 11 个语种的 details 行、`what-is-geo` 的栈表都引用它。

`scripts/benchmark/indices.mjs` 就是这么算的，给已有 run 文件补 `indices` 字段：

```bash
node scripts/benchmark/indices.mjs --file=data/benchmark/readiness-2026-12-09.json
```

**发一版新报告的步骤**（顺序别换，目录是构建产物）：

1. 跑数据：`node scripts/benchmark/readiness.mjs --date=2027-01-15`
2. 在 `data/reports/catalog.json` 的 `reports` 数组里加一条（`id` / `series` / `layer` / `edition` / `published` / `url` / `urlZh` / `headline`），从 `planned` 里删掉对应项
3. 写 `docs/reports/<id>.md` 与 `docs/zh/reports/<id>.md`
4. 在 `config.mts` 的 `PAGE_ALT` 加一行（`'reports/<id>': { en, 'zh-CN' }`），否则没有 hreflang
5. 在两个 `reports/index.md` 的"已发布"表里加一行
6. `npm run docs:build` → `node scripts/verify-schema.mjs` → `npm run indexnow`

`/reports.json` 与 `/reports/feed.xml` 由 `config.mts` 的 `buildEnd` 从 catalog 生成，不要手写、不要提交进 `docs/public/`。A2A 主动推送还没实现，所以现在不往 Agent Card 里写推送 skill——合同里不写没跑起来的东西。

四类报告的定位：指数（三层三支，固定样本、跨版可比）、扫描（外部事件触发的横切）、行业分析（品类/市场）、客户专报（单品牌，摘要经许可才公开）。

---

## 许可

Apache License 2.0，见 [LICENSE](./LICENSE)。
