# 可行性评估：把 wellknown-agent 前端部署到 dotwellknown.io

评估日期：2026-12-18　　评估对象：`E:\src2026\wellknown-agent\frontend`（构建产物 `dist/`） → `https://dotwellknown.io`

---

## 结论

**技术上可行，但不能"把 dist 拷过去就完事"。**

可以把 WellKnown Agent 的 Vue SPA 挂到 `https://dotwellknown.io/agent/`，复用现有 `/agent/` 构建产物，无需重新构建前端；但必须同时改三处：dotwellknown Worker 路由、静态产物合并方式、以及若干云服务限制的取舍。

| 维度 | 判断 | 依据 |
| --- | --- | --- |
| 静态资源能否放上 Cloudflare | ✅ 可以 | 产物 861 个文件 / 120.27 MB；最大单文件 `dist/docs/videos/weknora-v0.9.0-en.mp4` 23.07 MiB < 25 MiB；与 VitePress 的 211 个文件合计 1072 个文件 < 2 万（Workers Free 上限） |
| 前端构建路径是否匹配 | ✅ 现成匹配 | `dist/index.html` 内全部引用 `/agent/...`（`VITE_BASE_PATH=/agent/` 构建）；`/agent/` 路由与线上 `ai.boraydata.com/agent/` 完全一致 |
| API 能否通 | ⚠️ 需 Worker 反代或改前端 API 基址 | `getApiBaseUrl()` 直接返回 `import.meta.env.BASE_URL`，axios、SSE、文件代理都打到**同源** `/agent/...`；沙箱终端/桌面 WebSocket 也拼 `window.location.host + BASE_URL`。后端实际在 `https://ai.boraydata.com/agent/`（206:18082），不转发就是全站 404 |
| 鉴权是否兼容 | ✅ 兼容 | 登录态是 localStorage 里的 JWT + refresh token（`Authorization: Bearer`），不依赖 Cookie（仅 OIDC 登录流程用临时 Cookie） |
| 与现有 dotwellknown.io 冲突 | ⚠️ 只能挂 `/agent/` 子路径 | 根路径 `/` 被 VitePress 静态站占据；`/.well-known/agent-card.json` 是 DotWellKnown 自己的卡片，不能覆盖；Worker `run_worker_first: true` 接管全部请求，需在 `src/index.ts` 加分支 |
| 是否建议替换根站 | ❌ 不建议 | 根站是给 AI 爬虫读的纯静态 HTML（GEO 地基），换成 SPA 会破坏"正文出现在首个 HTML 响应里"的前提 |

---

## 关键现状（实测）

### 线上探测

| 检查项 | 结果 |
| --- | --- |
| `https://dotwellknown.io/` | 200（Cloudflare Worker，命中缓存） |
| `https://dotwellknown.io/agent/`、`/agent/login` | 404（尚无 `/agent/` 资源） |
| `https://ai.boraydata.com/agent/`、`/healthz` | 200，nginx 1.24，直连 IP `49.7.58.10` |
| ai.boraydata.com 全球可达性 | check-host.net 6 个境外节点（IL/IR/NL/RU/US/VN）全部 200 OK，耗时约 1.1–3.0 s |
| 北京本机访问延迟 | dotwellknown.io TTFB ≈ 0.65 s（CF-RAY 落点 AMS）；ai.boraydata.com TTFB ≈ 0.15 s |
| 后端 CORS（带 `Origin: https://dotwellknown.io` 预检） | 204，`Access-Control-Allow-Origin: *`，允许 `Authorization / X-Tenant-ID / X-Request-ID / Accept-Language` |
| 未带认证访问 `/agent/api/v1/auth/me`、`/agent/files` | 401 `Unauthorized: missing authentication`（路由工作正常） |

### dotwellknown 仓库

- 部署形态：Cloudflare Worker `dotwellknown`（`wrangler deploy`），静态资源绑定 `ASSETS` = `./docs/.vitepress/dist`，`run_worker_first: true`，`not_found_handling: "404-page"`。
- Worker 当前只接管：`/mcp`、`/a2a`、`/.well-known/x402`、`/api/diagnose`、`/api/subscribe`、`/api/unsubscribe`、`/report*` 以及 `Accept: text/markdown` 内容协商，其余回 `ASSETS`。
- 本机 wrangler 4.175.0 已登录（OAuth 令牌含 `workers write`、`workers_routes write`），有直接部署权限。
- `docs/.vitepress/dist/` 在 `.gitignore` 中；`docs:build` 会重建 dist，产物不能手工放进仓库。

### wellknown-agent 前端

- 技术栈：Vue 3 + Vite 7 SPA，`createWebHistory(import.meta.env.BASE_URL)`。
- 依赖相对基址的位置（全部以 `/agent/` 为前缀）：
  - `src/utils/api-base.ts`：`getApiBaseUrl()` → `BASE_URL`
  - `src/utils/request.ts`（axios baseURL）、`src/api/chat/streame.ts`（`fetchEventSource` SSE）、`src/utils/protectedFileAccess.ts`（`/files`、`/api/v1/.../files`）
  - `src/composables/useSandboxTerminal.ts` / `useSandboxDesktop.ts`：`ws(s)://window.location.host + BASE_URL + /api/v1/sessions/...`
  - `src/utils/docsUrl.ts`：`/agent/docs/`（dist 内已含 427 个文档静态文件）
- 无 Service Worker、无 PWA manifest。
- 后端上传上限 `MAX_FILE_SIZE_MB=500`（前后端一致）。
- **不在前端 dist 里、只存在于 `server.py` 的能力**：`?lang=` 写 localStorage 再跳转、`/healthz`、`/agent/.well-known/agent-card.json` 等 4 个发现文件、根路径 Accept 协商索引 JSON、静态缓存头。部署到 Cloudflare 时如要完整对齐，需要把这些逻辑移植到 Worker（或接受略过）。

---

## 方案对比

### 方案 A：同源挂在 `dotwellknown.io/agent/`，Worker 反代 API（推荐先做）

**做法**

1. `src/index.ts` 在 `ASSETS` 之前增加 `/agent` 分支：
   - `/agent/api/*`、`/agent/files`、`/agent/r/*`、`/agent/mcp/*` → `fetch("https://ai.boraydata.com" + pathname + search, request)` 透传（流式返回 `response.body`，不缓冲）；
   - WebSocket 升级请求（`Upgrade: websocket`）→ 用 `WebSocketPair` 打通上游（沙箱终端/桌面用）；
   - 其余 `/agent/*`：先 `env.ASSETS.fetch()` 取静态文件（路径改写到 `/agent/...`）；未命中且末段无扩展名 → 回 `/agent/index.html`（SPA fallback）；可选移植 `lang` 参数页与 4 个发现文件到 `/agent/.well-known/`。
2. 构建脚本衔接（二者都在 `.gitignore`，不改仓库体积）：
   `npm run docs:build && node scripts/sync-agent-dist.mjs && wrangler deploy`
   `sync-agent-dist.mjs` 把 `E:\src2026\wellknown-agent\frontend\dist` 复制到 `docs/.vitepress/dist/agent/`。
   如不需要产品文档，可只复制 `dist` 里除 `docs/` 外的内容（约 434 文件 / 28 MB），跳过 24 MB 的 mp4。
3. 建议把 `run_worker_first: true` 改成数组 + 负向模式（例如 `["/*", "!/assets/*", "!/agent/assets/*", "!/agent/docs/*", ...]`），让大体积静态资源直接由 ASSETS 免费返回，只让页面与 API 走 Worker。

**优点**：前端零改动、不重新构建；复用现有 `/agent/` 产物；鉴权/SSE/文件/WebSocket 在同一域名下，没有跨域与 Cookie 问题。

**限制与风险（需接受或处理）**

| 项 | 数值 / 说明 | 处理建议 |
| --- | --- | --- |
| Workers Free 请求额度 | 10 万次/天；`run_worker_first` 命中的请求都算 Worker 调用，超额返回 429 | 改精确模式（见上）；或升 Paid（$5/月，1000 万次/月） |
| 请求体上限 | Cloudflare 套餐决定：Free/Pro 100 MB，Business 200 MB | 前端 `MAX_FILE_SIZE_MB` 从 500 降到 ≤100；大文件走直传 `ai.boraydata.com` |
| 反代延迟 | Worker 出口到 49.7.58.10 跨境：境外探测单次请求 1.1–3.0 s | 接受首字变慢，或改用方案 B 直连 API |
| SSE 长连接 | HTTP 无时长上限（客户端保持连接即可）；CPU 10 ms Free，等 IO 不计 CPU | 流式透传 `response.body`，不要 `await res.text()` |
| 内存 128 MB | 不可整包缓冲 | 上传/下载都流式转发 |
| 后端看到的客户端 IP | 变为 Cloudflare 出口 IP；`/auth/invitations/lookup` 等 30 次/分钟/IP 的公共限流桶会被共享 | 核对 nginx `X-Forwarded-For` 与 `WEKNORA_TRUSTED_PROXIES` |
| 绝对地址类功能 | 邀请链接、MCP OAuth 回调、IM 回调 URL 用 `window.location.origin + BASE_URL` 生成，会变成 `dotwellknown.io/agent/...` | Worker 接住对应路由，或配置运行时 `MCP_BASE_URL` / 保持 ai.boraydata.com 为主入口 |
| 后续维护 | 前端每次发版都要先在本地构建 `frontend/dist` 再重部署 dotwellknown Worker | 写成脚本或 CI；两仓库解耦变成发布耦合 |

### 方案 B：静态放 Cloudflare，API 直连 `ai.boraydata.com`（性能最好，但要改前端）

**做法**：`getApiBaseUrl()` 改为读运行时配置（如 `window.__RUNTIME_CONFIG__.API_BASE_URL = "https://ai.boraydata.com/agent"`）；两处 `resolveWsBase()` 同步改；前端重新构建（路由 base 仍是 `/agent/`）。Worker 只托管静态文件，不碰 API。

**已验证的可行性**：后端 CORS 为 `*` 且白名单头含 `Authorization` / `X-Tenant-ID`；认证不依赖 Cookie；WebSocket `CheckOrigin` 恒真；`/files` 代理路径由 `protectedFileAccess.ts` 的 `apiPath()` 统一拼接。

**代价**：需要改前端约 3–4 个文件并重新构建；OIDC 登录流程的临时 Cookie 与 MCP OAuth 回调需回归验证；全球用户访问 API 仍是直连中国的 1–3 s，无法改善。

### 方案 C：独立子域 `agent.dotwellknown.io` 指到 208（零改动、最快）

DNS 加一条 A 记录指向 `49.7.58.10`（目前 `agent.` 无记录），208 nginx 加 `server_name` 与证书即可，现有 `/agent/` 服务原样可用。不改前端、不走 Worker 额度、延迟最优；缺点是不是挂在 `dotwellknown.io/agent/` 路径下。

---

## 推荐路径

1. **先做方案 A**（工作量最小，可当天上线验证）：只加 Worker `/agent` 分支 + 构建拷贝脚本；把 `MAX_FILE_SIZE_MB` 降到 100，`run_worker_first` 改成精确路由。
2. 上线后实测三项：SSE 对话流首字延迟、沙箱 WebSocket 中转是否通、大文件上传 413 边界。
3. 若延迟不可接受或日均请求量接近 10 万，再转 **方案 B**（API 直连）或 **方案 C**（子域直连源站）。

---

## 落地结果（2026-12-28，方案 A 已上线）

**改动文件（dotwellknown 仓库，未提交 git）**

| 文件 | 内容 |
| --- | --- |
| `src/index.ts` | 新增 `/agent` 路由分支：`handleAgent()`（静态走 ASSETS、发现文件映射、`?lang=` 页面、SPA fallback、索引 JSON）+ `proxyAgent()`（`/agent/api/*`、`/agent/files`、`/agent/r/*`、`/agent/mcp/*`、`/agent/healthz` 流式透传到 `https://ai.boraydata.com`，WebSocket 升级透传，Location 改同源、Set-Cookie 去 Domain）；另加 `/docs/*` → `/agent/docs/*` 映射（文档站资源前缀） |
| `scripts/sync-agent-dist.mjs` | 新建：`wellknown-agent/frontend/dist` → `docs/.vitepress/dist/agent/`（865 文件 / 120.3 MiB），`wellknown-agent/assets` 的 4 个发现文件拷到 `dist/agent/` 根；校验单文件 ≤ 25 MiB、文件数 ≤ 20000 |
| `package.json` | 新增 `sync:agent`；`deploy` = `docs:build` → `sync:agent` → `wrangler deploy` |
| `wrangler.jsonc` | 注释补 `/agent/*`；`run_worker_first` 由 `true` 改为负向模式，排除 `!/assets/*`、`!/agent/assets/*`、`!/agent/docs/*`、`!/agent/pdfjs/*`、`!/agent/tdesign-icons/*` |
| `docs/.vitepress/config.mts` | 11 个语种的 Agents 导航入口从 `https://ai.boraydata.com/agent` 改为同源 `/agent`；`transformHtml` 给 `href="/agent"` 补 `?lang=<页面语言>` |
| `README.md` | 新增「Agent 同源入口（/agent/）」一节、关键路径表补 3 行、目录结构补 `sync-agent-dist.mjs` |

**上线验证（2026-12-28，Worker 版本 `1ea45fff-5d7e-4717-9a6a-03ad97fa07d0`）**

| 请求 | 结果 |
| --- | --- |
| `GET /agent` | 301 → `/agent/?lang=…`（保留 query） |
| `GET /agent/`（`Accept: text/html`） | 200 `text/html`，`cfCacheStatus HIT`，`cfWorker 21ms` |
| `GET /agent/?lang=en` | 200，返回写 `localStorage.locale` 再 `location.replace("/agent/")` 的过渡页 |
| `GET /agent/login`、`/agent/platform/creatChat` | 200，SPA `index.html`（4752 B）；index.html 里 17 个 `/agent/...` 引用全部 200 |
| `GET /agent/healthz` | 200 JSON（透传），本机测 1.1–2.8 s（直连 `ai.boraydata.com` 0.07 s） |
| `GET /agent/api/v1/auth/me`、`/agent/files` | 401 JSON（后端路由正常） |
| `POST /agent/api/v1/auth/login`（空 JSON） | 400 后端字段校验 JSON（请求体透传正常） |
| WebSocket 升级 `/agent/api/v1/sessions/s1/sandbox/terminal`（未带票据） | 上游 401 JSON（升级请求透传未报错；101 需登录后验证） |
| `GET /agent/llms.txt`、`/agent/.well-known/agent-card.json`（及 `agent.json`、`robots.txt`、`sitemap.xml`） | 200，内容 2204 / 2490 / 293 / 574 B 与 wellknown-agent/assets 一致 |
| `GET /agent/docs/` + 48 个 `/docs/...` 资源 | 页面 200，资源经 `/docs/*` 映射全部 200 |
| 根站回归：`/`、`/.well-known/agent-card.json`（DotWellKnown 自己的 1533 B 卡片）、`/about` + `Accept: text/markdown`、`/api/diagnose?url=example.com` | 200 / 200 / `text/markdown` 200 / 200 JSON，均不受影响 |

**尚未验证 / 已知限制**

- 真实登录后的 SSE 对话流与沙箱 WebSocket 101 还没跑（需要账号）；代码路径是 `res.body` 流式透传，Free 套餐 100 MB 请求体上限对 >100 MB 上传会 413（前端 `MAX_FILE_SIZE_MB=500` 未改）。
- 跨境回源：经 `dotwellknown.io/agent/api` 的每次 API 调用比直连多约 1–3 秒（CF 边缘在 AMS，源站在国内）。
- 后端按 IP 的公共限流桶会合并 dotwellknown.io 的全部访客；`WEKNORA_TRUSTED_PROXIES` 是否信任 Cloudflare 出口待确认。
- Pages 项目 `dotwellknown` 的 CI 构建（`npm run docs:build`）不含 `sync:agent`，`dotwellknown.pages.dev` 上没有 `/agent/`；正式域走 Worker 不受影响。