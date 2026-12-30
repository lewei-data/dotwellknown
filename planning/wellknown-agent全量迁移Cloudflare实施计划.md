# 实施计划：wellknown-agent 的 API 与数据全量迁上 Cloudflare（D1 + R2 + Vectorize + Workers）

> 目标：把当前全部跑在 `ai.boraydata.com`（208 nginx → 206 服务器）上的 Agent API 与数据，迁移到 `dotwellknown.io` 所在的 Cloudflare 账号；最终 `/agent/*` 不再依赖 206。
> 编制日期：2026-12-31　　范围：`E:\src2026\wellknown-agent`（Go 后端 + Vue 前端）、`E:\src2026\dotwellknown`（边缘 Worker）
> 前情：前端静态资源已上边缘（`<项目>/planning/wellknown-agent前端部署dotwellknown可行性评估.md`）；上一版高层方案见 `<项目>/planning/wellknown-agent数据面迁移到Cloudflare计划.md`，本文是**选定路线后的可执行细案**。

---

## 1. 路线选定：Cloudflare 原生为主 + Containers/E2B 兜底重计算

**结论：不整体搬迁 Go 单体，按"域"在 Cloudflare 上重写 API（TypeScript Workers），数据落 D1 + R2 + Vectorize；不能跑在 Workers 上的两件事（文档解析 docreader、代码沙箱）走 Cloudflare Containers 或 E2B；206 在过渡期以"逐域切流 + 回退开关"的方式保留，最后下线。**

为什么不是"整体迁后端"（把 Go 镜像原样搬到 Cloudflare Containers）：
- Containers 可以跑镜像，但**没有公网入站**，每个请求要经 Worker → Durable Object 转发进容器端口；gRPC（docreader）与容器间网络要另外搭，复杂度并不低；
- 常驻 8 GiB 级 Go 进程按 10 ms 活跃时间计费，成本远高于"重写轻 API + 仅重计算用容器"；
- 405 个 PG 迁移、`pg_search` BM25、pgvector HNSW 这些 PG 专属能力在 Cloudflare 托管数据库里没有对应物，早晚都要换，不如一次规划到位。

**选定的目标架构**

```
浏览器 / API 客户端
        │  https://dotwellknown.io/agent/*
        ▼
┌──────────────────────────── dotwellknown Worker（已有，负责路由分发）────────────────────────────┐
│  /agent/assets, /agent/docs, discovery  →  ASSETS（现状不动）                                    │
│  /agent/api/v1/*  →  Agent API Worker（TS, Hono/Itty）                                          │
│        · 鉴权/租户/RBAC        → D1 `wk_core`（+ KV 缓存/限流）                                    │
│        · 知识库/文档/分块/检索   → D1 `wk_kb`（FTS5 全文）+ D1 `wk_vec`（向量元数据）+ Vectorize    │
│        · 对话/消息/SSE/Agent   → D1 `wk_chat` + Durable Objects（会话状态/流）+ Queues            │
│        · 记忆/MCP/自动化/IM/Embed→ D1 `wk_extra` + Queues/Workflows/Cron                           │
│        · 文件上传/下载/预览      → R2（预签名 multipart 直传，Worker 直出下载）                     │
│  /agent/api/v1/* 中尚未迁移的域 → 临时透传 206（按域开关，默认关）                                  │
│  /agent/files, /agent/r/*       → R2（迁完后不再透传）                                             │
│  /agent/mcp/*                   → API Worker 的 MCP 路由                                          │
│  /agent/healthz                 → Worker 自身 + 依赖探活                                           │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
重计算外挂：
  · 文档解析 docreader（gRPC/Docker）→ Cloudflare Containers（Worker 经 DO 调用）或首期保留 206 远程调用
  · 代码沙箱（终端/桌面）→ E2B（前端与后端代码已有 e2b 配置）或 Containers，不在 CF 里自建 DinD
  · 模型调用 → AI Gateway / 现有 WellKnown Cloud（迁到 cloud.dotwellknown.io）
```

**兼容策略（关键）**：前端不重写。新 API 的路径、请求/响应字段与现有 `/agent/api/v1/*` 保持一一对应；`dotwellknown` Worker 里用环境变量做**按域开关**（如 `AGENT_EDGE_DOMAINS="auth,files"`），开关内的路径走新 Worker，其余继续 `proxyAgent()` 到 206。这样每一域可独立上线、独立回滚，无需停机。

---

## 2. 现状与目标存储映射（93 张表 → 5 类存储）

后端迁移里 `CREATE TABLE` 去重后共 **93 张表**，前端 `src/api` 共 **49 个模块文件、89 个以上路径字面量**（含模板拼接的实际接口更多）。按域归并如下：

### 2.1 D1 `wk_core`（账号/租户/权限/系统配置）
| 表 | 说明 |
| --- | --- |
| `tenants`、`tenant_members`、`tenant_api_keys`、`tenant_invitations`、`tenant_user_env_vars`、`tenant_disabled_shared_agents` | 租户与成员 |
| `organizations`、`organization_members`、`organization_join_requests`、`organization_tenant_members` | 组织 |
| `auth_tokens`、`notifications`、`audit_logs`、`system_settings`、`resources`、`resource_access_grants`、`resource_bindings`、`credential_vault_items`、`user_favorites`（前端模块） | 鉴权令牌、审计、设置、资源授权、凭据保险库 |

> D1 限制要遵守：单库上限 10 GB（Paid）/500 MB（Free）、单行/单值 ≤ 2 MB、单表 ≤ 100 列、单条 SQL ≤ 100 KB、绑定参数 ≤ 100 个、查询结果 ≤ 50 MB。JSONB 一律存 TEXT；ENUM 改 TEXT + CHECK；序列改 `INTEGER PRIMARY KEY AUTOINCREMENT` 或雪花 ID；`uuid-ossp` 改应用层生成 UUID。

### 2.2 D1 `wk_kb`（知识库/文档/分块元数据）
| 表 | 说明 |
| --- | --- |
| `knowledge_bases`、`knowledges`、`chunks`、`chunks_images`、`chunk_revisions`、`chinese_documents`、`temporary_documents`、`knowledge_tags`、`knowledge_tag_relations`、`kb_shares`、`data_sources`、`knowledge_processing_spans`、`storage_backends`、`builtin_kb_settings` | 知识库与文档元数据；文档原件/解析产物/图片放 R2 |

全文检索：ParadeDB `pg_search` BM25 → D1 的 SQLite **FTS5** 虚表（`chunks_fts`，中文用 trigram/预分词）；召回质量需在 Stage 3 做离线评测对比。

### 2.3 D1 `wk_vec` + Vectorize（向量）
| 表/资源 | 说明 |
| --- | --- |
| `embeddings`（元数据部分）→ D1 `wk_vec` | chunk_id、model、dim、vectorize_id、状态 |
| 向量本体 → Vectorize 索引 | **维度上限 1536**；现有索引是 `halfvec(798)` 与 `halfvec(3584)` 两种 → 3584 维那套必须换 ≤1536 维的 embedding 模型并**全量重嵌+重建索引** |
| `memory_item_embeddings` → 独立 Vectorize 索引或同索引 namespace | 记忆检索 |
| `memory_items`、`memory_subjects`、`memory_topic_stats`、`memory_doc_affinity`、`memory_extraction_sessions`、`memory_tombstones` | 记忆元数据放 D1 `wk_extra` |

### 2.4 R2 `wellknown-agent-prod`（对象存储）
- 目录约定：`kb/<kb_id>/<doc_id>/orig.<ext>`、`kb/<kb_id>/<doc_id>/parsed/*`、`kb/<kb_id>/images/<chunk_id>/<n>.png`、`chat/<session_id>/artifacts/*`、`skills/<tenant>/<skill>.zip`、`avatars/*`、`exports/*`。
- 上传：≤100 MB 走 Worker 或 API 直传；>100 MB 走 **R2 预签名 multipart 直传**（绕开 Cloudflare 100 MB 单请求体上限），前端 `MAX_FILE_SIZE_MB=500` 与上传组件同步改。
- 下载/预览：`/agent/files*`、`/agent/r/*` 改为 Worker 读 R2 流式返回或 302 预签名；分享短链 `r/:token` 查 D1 `resources` 后签 R2。
- 迁移：`rclone copy`（S3 → S3）或 Go 侧脚本；双写期 MinIO 为主、R2 异步副本。

### 2.5 D1 `wk_chat` + Durable Objects + Queues
| 表 | 说明 |
| --- | --- |
| `sessions`、`messages`、`message_artifacts`、`message_suggestion_events`、`message_suggestion_sets`、`fork_snapshot_leases`、`agent_run_suspensions` | 会话与消息；SSE 流由 Durable Object 持有连接与断线续传状态 |
| `custom_agents`、`agent_prompts`、`agent_grants`、`agent_shares`、`agent_collaborations` | Agent 定义与共享 |
| `models`、`model_catalog_configs` | 模型配置（API Key 放 Worker secret/加密字段，不进 D1 明文） |

### 2.6 D1 `wk_extra` + Queues / Workflows
| 表 | 说明 |
| --- | --- |
| `automations`、`automation_runs`、`task_pending_ops`、`task_dead_letters`、`sync_logs` | 自动化 → D1 + Queues/Workflows + Cron Triggers |
| `mcp_endpoints`、`mcp_services`、`mcp_oauth_clients`、`mcp_oauth_tokens`、`mcp_tool_approvals`、`mcp_metadata` | MCP → API Worker 路由 + D1（OAuth token 加密存储） |
| `im_channels`、`im_channel_sessions` | IM 渠道回调 → Worker + Queues；回调地址改 `dotwellknown.io` |
| `embed_channels` | Embed 渠道 → Worker + DO |
| `tenant_skills`、`tenant_skill_catalog`、`tenant_skill_snapshots`、`sandbox_user_machines`、`session_sandbox_assignments`、`tenant_sandbox_configs`、`browser_devices`、`browser_pairings`、`browser_task_interruptions` | Skills/沙箱/浏览器配对 → 元数据放 D1 + 对象放 R2；运行时走 E2B/Containers |
| `agent_prompts`、`knowledge_bases_vsid_backup`、`schema_migrations` | 工具表/迁移记录（重建，不迁数据） |

---

## 3. 数据迁移通用方法（每个域都按这 6 步走）

1. **Schema 转换**：从 PG DDL 生成 SQLite DDL（脚本化改写类型：`JSONB→TEXT`、`TIMESTAMPTZ→TEXT(ISO8601)`、`BOOLEAN→INTEGER`、`UUID→TEXT`、序列→AUTOINCREMENT/雪花 ID），放 `workers/agent-api/migrations/<domain>/`，用 `wrangler d1 migrations apply` 管理。
2. **一次性回填**：导出脚本（Go 或 Python，按 `updated_at` 分页游标读 206 PG → 生成 NDJSON/批量 INSERT SQL；大表分片 ≤ 50 MB/批，用 `wrangler d1 execute --file` 或 D1 HTTP API 导入）。
3. **双写**：过渡期 206 Go 仍是主写，API Worker 侧同步写 D1（或通过 Queue 异步写、幂等 upsert），直到切流日。
4. **校验**：逐表行数、关键字段 checksum（如 `id+updated_at` 哈希集合）、抽样 100 条全字段比对；不一致率 = 0 才允许切读。
5. **切流**：改 `AGENT_EDGE_DOMAINS` 把该域加入边缘列表 → 读走 D1，写也切 D1（206 退为只读）；观察 24–48 h。
6. **回滚**：从 `AGENT_EDGE_DOMAINS` 移除即可切回 206；回滚前把切流期间 D1 的增量反向同步回 PG（脚本按 `updated_at` 增量）。

**对象与向量迁移单独走**：
- R2：`rclone sync minio:wellknown-agent r2:wellknown-agent-prod`，迁移前后对象数与总字节数一致 + 抽样 SHA256 校验。
- Vectorize：用迁移 Worker 批量 `upsert`（每批 ≤ 1000 向量），记录成功数；离线评测通过后才切查询路由。

---

## 4. 分阶段实施计划

> 工期按 1–2 名熟悉本仓库的开发者估算；括号内为可独立验收的里程碑。

### Stage 0　基础设施与基线（1 周）
- 升级 **Workers Paid**（$5/月，解锁 30 s 默认 CPU、10 万+ 请求量、Queues/DO/D1 10 GB 等）；把现有 `run_worker_first: true` 改成精确路由数组（`!` 负向模式排除 `/assets/*`、`/agent/assets/*`、`/agent/docs/*` 等静态路径），避免静态资源占 Worker 请求额度。
- 新建 D1 库：`wk_core` / `wk_kb` / `wk_vec` / `wk_chat` / `wk_extra`（APAC 主库）；R2 bucket `wellknown-agent-prod`（可考虑 `wellknown-agent-staging`）；Vectorize 索引 `wk-chunks`、`wk-memory`（暂定 1024 维，待 Stage 3 模型选定）；Queues：`doc-parse`、`doc-embed`、`automation-runs`、`im-events`；KV：`AGENT_CONFIG`、`AGENT_RATE_LIMIT`。
- 在 `dotwellknown` 仓新增 `workers/agent-api/`（TypeScript + Hono，`wrangler.jsonc` 多配置或独立 Worker + Service Binding），先上线 `/agent/healthz` 与 `/agent/api/v1/system/info` 两个只读接口验证链路。
- 输出：《接口契约清单》（从前端 `src/api` 的 49 个模块反推所有路径与方法/字段）、《93 张表的域归属表》、《数据量盘点》（PG 大小、MinIO 容量、Qdrant 向量数）、《合规结论》。
- **验收**：staging 域名 `staging.dotwellknown.io/agent/api/v1/healthz` 200；D1/R2/Vectorize/Queues 绑定联通测试通过。
- **决策点**：合规（数据出境）、"等价迁移 vs MVP 先上"、是否为 3584 维索引选新 embedding 模型。

### Stage 1　账号 / 租户 / 权限（3 周，里程碑 M1 的一半）
- 实现 `/api/v1/auth/*`（登录、注册、刷新、注销、OIDC 回调）、`/api/v1/tenants/*`、`/api/v1/organizations/*`、`/api/v1/users/me`、邀请与 API Key、RBAC 中间件。
- 密钥迁移：密码哈希原样搬（bcrypt/argon2 兼容校验）、JWT 签发密钥与字段加密密钥放 Worker Secrets，切流时旧 refresh token 统一失效重登。
- 数据回填 `wk_core`；`auth` 加入 `AGENT_EDGE_DOMAINS` 灰度（先内部账号）。
- **验收**：前端登录/注册/刷新/租户切换/邀请全流程只走边缘；`/auth/me` 与 206 返回一致；security 回归（越权、令牌轮换、限流）。
- **回滚**：移出 `AGENT_EDGE_DOMAINS`，改回 206。

### Stage 2　文件与对象存储 R2（2 周，里程碑 M1）
- 实现 `/api/v1/files/*` 预签名上传（≤100 MB 单次 / >100 MB multipart）、`/agent/files` 下载预览、`/agent/r/:token` 短链、附件元数据表 `resources`/`resource_bindings`。
- 全量搬迁 MinIO → R2；双写开关 `R2_DUAL_WRITE=true`；前端上传组件切预签名直传。
- **验收**：历史文件 100% 可读（抽样 SHA256 一致）；新上传 ≥500 MB 单文件成功；下载 P95 延迟记录。
- **回滚**：读路径切回 MinIO endpoint。

### Stage 3　知识库 / 文档 / 检索（5–6 周，里程碑 M2）
- 实现 `/api/v1/knowledge-bases/*`、`/api/v1/knowledge/*`、文档上传 → 解析 → 分块 → 向量化 → 入库流水线；`/api/v1/chunks/*`、检索 `/api/v1/retrieval`。
- 解析：docreader 镜像部署到 Cloudflare Containers（Worker → DO 调容器端口）；过渡期也可先保留 206 远程调用（`DOCREADER_REMOTE=true`）。
- 异步流水线：Queues（`doc-parse` → `doc-embed`）+ Workflows 编排重试/死信。
- 全文检索：D1 FTS5；向量：选定 ≤1536 维 embedding 模型，全量重嵌写 Vectorize；**离线评测门禁**：同 200 条查询对比旧系统 Recall@5 / NDCG，不退化才切。
- **验收**：上传→解析→可检索全链路在边缘完成；50 条 FAQ 答案与旧链路一致；检索评测达标。
- **回滚**：`kb` 域移出边缘列表（206 为双写主库）。

### Stage 4　对话 / Agent / MCP / 记忆（5 周，里程碑 M3）
- 实现 `/api/v1/chat/*`（含 SSE 流式，Durable Object 做连接与状态，支持断线续传）、`/api/v1/sessions/*`、`/api/v1/messages/*`、`/api/v1/agents/*`、`/api/v1/custom-agents/*`。
- MCP：`/agent/mcp/*` 路由迁到 API Worker，`mcp_*` 表进 D1，OAuth 客户端/令牌加密存 KV/D1，`CheckOrigin` 与 CORS 策略按现状。
- 记忆：`memory_*` 表进 D1，`memory_item_embeddings` 进 Vectorize。
- 模型配置 `models` / `model_catalog_configs` 迁 D1；`/cloud` 模型网关改挂 `cloud.dotwellknown.io`（Worker 反代或重写），`config.js` 的 `WELLKNOWN_CLOUD_BASE_URL` 指向它。
- **验收**：对话 SSE 端到端、工具调用（MCP）、Agent 共享、记忆读写回归通过；并发 50 路 SSE 压测无中断。

### Stage 5　长尾功能（4–6 周，里程碑 M4）
- 自动化（Queues + Workflows + Cron）、IM 渠道（回调 API Worker + Queues）、Embed 渠道（Worker + DO）、Wiki/FAQ、系统任务/审计、文档进度等。
- Skills/沙箱：控制面（`tenant_skills`、`sandbox_user_machines` 等）进 D1 + R2，运行时切 E2B（前端沙箱终端/桌面 WebSocket 走 Worker → E2B 代理）或 Cloudflare Containers。
- 明确**不迁**：Langfuse/ClickHouse 链路、Doris/Neo4j/Milvus 多向量库 profile、评估平台（按决策点 2 的结论保留 206 或下线）。
- **验收**：前端所有页面无 404/501；`/agent/api` 日志中 `x-edge=206` 的请求占比 = 0。

### Stage 6　全量切流与下线 206（2 周，里程碑 M5）
- `AGENT_EDGE_DOMAINS="*"` 全量切流；观察 7 天（错误率、P95、SSE 中断率、上传成功率、D1 错误/配额）。
- 双跑比对报告签字后停双写；206 转只读冷备 30 天；`ai.boraydata.com/agent/*` 301 到 `dotwellknown.io/agent/*`；下线 Go/ParadeDB/Redis/MinIO/Qdrant/docreader 容器（SearXNG、Dex、Langfuse 按 Stage 5 结论处置）。
- **验收**：`curl https://dotwellknown.io/agent/api/v1/healthz` 的依赖探活显示 `pg206: down(removed)`；全量回归通过；回滚演练完成一次。

---

## 5. 工作分解与人力（粗估）

| 阶段 | 工期 | 人力 | 关键交付 |
| --- | --- | --- | --- |
| Stage 0 基础设施 | 1 周 | 1 人 | 绑定/环境/契约/盘点报告 |
| Stage 1 账号租户 | 3 周 | 1 人 | `/auth`、`/tenants`、`/organizations` 边缘化 |
| Stage 2 R2 文件 | 2 周 | 1 人 | 文件上传下载、R2 全量搬迁 |
| Stage 3 知识库检索 | 5–6 周 | 1–2 人 | KB/文档/分块/FTS5/Vectorize/解析流水线 |
| Stage 4 对话 Agent MCP 记忆 | 5 周 | 1–2 人 | SSE/DO、MCP、记忆、模型配置、云端模型网关 |
| Stage 5 长尾 | 4–6 周 | 1 人 | 自动化/IM/Embed/沙箱 |
| Stage 6 切流下线 | 2 周 | 1 人 | 全量切流、206 下线 |
| **合计** | **约 22–25 周（5–6 个月）** | 1–2 人 | — |

**最小可用里程碑 M1（Stage 1+2，约 5 周）**：登录注册 + 文件上传下载全在 `dotwellknown.io/agent`，文件存 R2，账号存 D1，206 只需承担知识库/聊天透传。

---

## 6. 验收与监控

- **接口契约测试**：按《接口契约清单》对 89+ 路径做 smoke（状态码/关键字段）；边缘版与 206 版响应做 diff（容忍字段顺序与时间戳格式）。
- **数据一致性**：每域切流前跑校验脚本（行数、`id+updated_at` 哈希、抽样全字段）；R2 对象数/总字节/SHA256 抽样；Vectorize 向量数 = chunks 数。
- **性能**：北京、香港、美西三点测 P50/P95（含 SSE 首字延迟）；目标 ≤ 现网 206 直连的 1.5 倍（或经决策接受）。
- **检索质量**：200 条查询集 Recall@5、MRR、NDCG 对比，退化 > 5% 阻断上线。
- **告警**：Worker 错误率（5xx > 1%）、D1 查询错误/超时、Queue 死信 > 0、R2 5xx、SSE 异常断连率、AO 计时。
- **成本看板**：每日 Workers 请求/CPU、D1 读写行、R2 存储与 A/B 类操作、Vectorize 维度与查询、DO 时长、Queues 操作数。

---

## 7. 风险清单

| # | 风险 | 概率/影响 | 缓解 |
| --- | --- | --- | --- |
| 1 | **数据出境合规**：Cloudflare 无中国大陆节点，用户/知识库数据落境外 | 高/高 | Stage 0 出合规意见；不许可则本方案不可行，只能退到"境内托管 PG + R2 仅非敏感对象" |
| 2 | **D1 容量/功能上限**：单库 10 GB、行 ≤2 MB、列 ≤100、无 PG 的 JSONB/BM25/pgvector | 中/高 | 按域拆 5 个 D1 库；大字段/JSON 进 R2；全文用 FTS5；迁移脚本自动做类型改写；超过 10 GB 的域重新评估（或拆库） |
| 3 | **Vectorize 1536 维上限**：现有 798/3584 维索引不能直接迁 | 高/高 | Stage 3 前选定 ≤1536 维模型并评测；3584 维那套若效果不可替代 → 该检索路径保留 206 或换托管向量库（Qdrant Cloud） |
| 4 | **重写工作量**：93 张表/89+ 接口与 Go 业务规则（RBAC、审计、邀请、分享等）在 TS 重写易漏 | 高/高 | 契约测试 + 双跑 diff + 逐域开关灰度；先 M1 小闭环再扩面 |
| 5 | **SSE/长连接与 DO 计费**：Durable Objects 按请求/时长计费，50 路并发成本需估算 | 中/中 | 压测估成本；非交互场景用短连接；设置 DO 休眠 |
| 6 | **上传 100 MB 单请求体上限** | 确定/中 | R2 预签名 multipart 直传；前端删掉经 Worker 的 >100 MB 上传路径 |
| 7 | **中国用户延迟**：CF 边缘到境外落库，实测北京到 dotwellknown.io TTFB 0.65 s（落点 AMS） | 中/中 | 选 APAC 主库；上线前三点对比；不达标域留在 206 |
| 8 | **docreader / 沙箱**：gRPC 服务与 Docker 无法在 Workers 跑 | 确定/中 | Containers（经 DO 端口转发）或 E2B；过渡期先远程调 206 |
| 9 | **回滚路径失效**：切流后 D1 有增量，切回 206 会丢数据 | 中/高 | 每个域保留反向增量同步脚本；切流前演练一次回滚 |
| 10 | **密钥与敏感数据**：模型 API Key、IM 凭据、OAuth token | 中/高 | 用 Worker Secrets / 加密字段（AES-GCM，密钥在 Secret），D1 不存明文；审计日志脱敏 |

---

## 8. 第一周即可执行的清单（Stage 0 行动项）

1. `npx wrangler` 升级账号到 Workers Paid；改 `wrangler.jsonc`：`run_worker_first` 改精确路由数组（负向排除静态资源），并补 `queues`、`d1_databases`（新 5 库）、`r2_buckets`、`vectorize`、`kv_namespaces`、`durable_objects` 绑定（先 staging）。
2. 建 `E:\src2026\dotwellknown\workers\agent-api\` 骨架（TypeScript + Hono + `@cloudflare/vitest-pool-workers` 测试），先实现 `/agent/api/v1/healthz` 与 `/agent/api/v1/system/info`，通过 Service Binding 接到主 Worker 的 `/agent/api/*` 分发。
3. 写 `scripts/inventory-206.sh`（在 206 上执行）：输出 PG 各表 `pg_total_relation_size` + 行数、MinIO 桶对象数与容量、Qdrant collection 向量数、Redis key 前缀统计、nginx 日志 API Top 50 —— 产出《数据盘点报告》。
4. 从 `frontend/src/api` 49 个模块生成《接口契约清单》初稿（路径、方法、请求体字段、响应字段），按域打标签。
5. 找合规/业务确认：数据能否出境；"等价迁移"还是"MVP 先上"；预算上限。

---

## 9. 需要你确认的三个决策点

1. **合规**：用户/知识库数据放 Cloudflare 境外节点是否被允许？（不允许 → 本方案不成立，需改为境内托管 PG + R2 仅非敏感对象）
2. **范围**：全量等价迁移（含自动化/IM/Embed/MCP/沙箱）还是先做 M1–M3（账号+文件+知识库+对话）？
3. **预算**：Workers Paid（$5/月）+ D1/R2/Vectorize/Queues/DO/Containers 用量，是否接受按月几十到数百美元级别的账单？