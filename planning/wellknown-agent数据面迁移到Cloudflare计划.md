# 计划：wellknown-agent 的 API 与数据从 ai.boraydata.com 迁移到 dotwellknown.io（Cloudflare）

> 前提理解：上一问确认了"现在只有前端静态资源在 dotwellknown.io，所有 `/agent/api/*`、`/agent/files*`、`/agent/r/*`、`/agent/mcp/*`、`/agent/healthz` 与全部业务数据仍在 `ai.boraydata.com`（208 nginx → 206 服务器）"。本计划针对的目标是：**把剩余 API 与数据也迁到 dotwellknown.io / Cloudflare**，让 Agent 不再依赖 206 源站。
>
> 编制日期：2026-12-30　　范围：`E:\src2026\wellknown-agent` 后端 + `E:\src2026\dotwellknown` 边缘层

---

## 1. 结论先行

- **不能"一步 lift-and-shift 重写成 Workers + D1"**。206 上是一套重型 Go 单体 + ParadeDB(pg_search BM25 + pgvector HNSW) + Redis + MinIO + Qdrant/Milvus/Weaviate/Neo4j/Doris + docreader + Docker 沙箱 + SearXNG + Langfuse/ClickHouse + Dex 的完整栈，405 个 SQL 迁移、21 个路由文件共享同一套 DB/缓存/存储连接；Workers 的 128 MB 内存、10/30 ms CPU、无持久后台进程、D1 的 SQLite 方言都承接不了。
- **可行路线是"渐进切流 + 混合承载"**：边缘层（Worker + D1 + R2 + Vectorize + Queues + Durable Objects）逐步接管轻数据与检索/编排；重计算（Go 业务进程、文档解析、沙箱）放到 **Cloudflare Containers** 或第三方（E2B 等）；每一步保留可切回 206 的开关。
- 预估工期 **约 4–6 个月（1–2 人）**，且有两个需要你拍板的前置问题：**① 数据出境合规**（Cloudflare 没有中国大陆节点，用户/知识库数据落境外需要合规评估）；**② 是"全量等价迁移"还是"边缘版 MVP + 重功能留 206/直接砍掉"**。

---

## 2. 现状盘点（决定工作量的关键数字）

| 层 | 现状 | 对迁移的含义 |
| --- | --- | --- |
| 边缘前端 | 已在 dotwellknown Worker：SPA 27 MB 级产物 + 文档站 + 4 个发现文件；`/agent` 分支只做透传 | 保留 |
| 边缘数据 | D1 `dotwellknown-leads`（subscribers）、D1 `wellknown-edge`（leads / diagnose_cache / catalog）、KV `EDGE_RATE_LIMIT`；`/api/v2/*` 轻后台 PoC | 只服务 dotwellknown 自有站点，**不承接** Agent 业务 |
| Agent API | Go 单体 `/api/v1/*`，21 个路由文件：chat、knowledge、agent、auth/tenant、automation、memory、mcp_endpoint、graph、infra、task、files/r、system_jobs 等；另有 `/mcp/*`、`/r/:token`、`/files`、`/healthz` | 需要逐个域判定"迁/留/砍" |
| 主库 | PostgreSQL 17（ParadeDB 镜像）：**405 个 SQL 迁移**；用到 `pg_search` BM25 索引、`pgvector` HNSW（halfvec 798 / 3584 维）、`pg_trgm`；GORM + pgx | D1 是 SQLite：没有 pgvector/pg_search，需换实现或保留 PG |
| 缓存/队列 | Redis 7 | Workers 无 Redis：改 KV / Durable Objects / Queues，或经 Hyperdrive 连外部 Redis |
| 对象存储 | MinIO（S3 兼容） | **最容易迁**：Cloudflare R2 是 S3 兼容 API，`minio-go` 客户端改 endpoint 即可 |
| 向量库 | Qdrant（compose 里还有 Milvus / Weaviate / Neo4j / Doris 的 profile） | Cloudflare Vectorize 上限 **1536 维**、付费 2000 万向量/索引；现有 798/3584 维索引不能直接搬 |
| 文档解析 | `docreader`（独立 gRPC 服务，Docker 镜像） | Workers 跑不了：需 Containers 或保留 206 远程调用 |
| 沙箱 | `sandbox` 容器（Docker-in-Docker / E2B 配置已存在） | Containers 支持嵌套 DinD 但网络受限；更建议切 E2B |
| 其它 | SearXNG、Langfuse + ClickHouse、Dex(OIDC)、Go app 的 `/cloud` 模型网关与 `/sefs/dav` WebDAV | 多数可留在 206 或独立子域，不必进 Cloudflare |
| 边缘约束 | `wrangler.jsonc`：`run_worker_first: true`，Workers Free 10 万次/天；Cloudflare Free/Pro 请求体上限 **100 MB**（前端现有 500 MB 上传） | 迁 API 前先改精确路由并升 Workers Paid（$5/月），大文件改 R2 预签名分片直传 |

**实测参考**：北京访问 `dotwellknown.io` TTFB ≈ 0.65 s（CF 落点 AMS），访问 `ai.boraydata.com` ≈ 0.15 s；境外节点访问 `ai.boraydata.com` 单次请求 1.1–3.0 s。全面上 CF 后，中国用户的 API 延迟取决于 CF 的境外 PoP 回源，**未必优于现状**，这是要有预期的。

---

## 3. 目标架构（三选一，推荐 C）

### 方案 A：Cloudflare Containers 托管现有后端（改动最小）
- Go 单体、docreader 打成容器镜像跑在 Cloudflare Containers（单实例最大 8 vCPU / 24 GiB / 40 GiB 盘）；Worker 用 Durable Object 做端口转发把请求路由进容器；Worker 仍是 `/agent/*` 对外的统一入口。
- 数据：对象 → R2；主库 → 托管 PostgreSQL（外部，经 Hyperdrive 加速连接；保留 ParadeDB/pgvector）；Redis → 外部托管或 DO/KV 缓存；向量留 PG 或接 Qdrant Cloud。
- 优点：业务代码几乎不改，BM25/HNSW 语义不变；缺点：Containers 按 10 ms 活跃时间计费，常驻 8 GiB 级进程成本不低，且主库仍在 Cloudflare 之外（不是"全量在 CF"）。

### 方案 B：Cloudflare 原生重写（纯 CF，但只能先做 MVP）
- Workers（或 Hono）重写 API；D1（单库上限 **10 GB**、单行 2 MB、100 列、Time Travel 30 天）替代 PG；R2 存对象；Vectorize 取代向量库（**≤1536 维**，需更换 embedding 模型）；Queues/Workflows 取代 Redis 队列；Durable Objects 承载 SSE 流与会话状态；AI Gateway 接模型。
- 优点：纯边缘、零服务器运维、无 206；缺点：D1 方言与 PG 差异巨大（405 个迁移、JSONB、BM25、向量全要重写），docs 解析链与沙箱仍离不开 Containers，企业级功能只能逐个砍或延后。

### 方案 C（推荐）：渐进切流 —— "轻数据与检索上 CF，重算力用 Containers/E2B 过渡"
按风险从低到高分 5 个阶段，每阶段独立上线、独立回滚（路由开关），任何阶段都可以停住不前而不影响现有可用性。

---

## 4. 分阶段计划

### Phase 0　盘点与合规定调（约 1.5–2 周）
- 在 206 上跑盘点脚本：PG 各库/表大小与行数 Top 30、MinIO 桶与对象数/容量、Qdrant collection 与向量数、Redis key 前缀分类、外呼依赖清单（模型网关、embedding、SearXNG、IM、OIDC）、nginx 访问日志的 API 热点 Top 50。
- 输出《数据盘点报告》《迁移优先级矩阵（迁/留/砍）》《数据出境合规风险评估》。
- **决策点 D1**：用户数据是否允许落境外（D1/R2/Vectorize 都在境外）。若不允许 → 只能走"境内托管 PG + R2 仅放静态/非敏感对象"，方案 B 基本出局。

### Phase 1　对象存储：MinIO → R2（约 2–3 周）
- 开通 R2 bucket（如 `wellknown-agent-prod`），Worker 绑定 + 自定义域 `files.dotwellknown.io`。
- 后端 `minio-go` 客户端切 R2（S3 兼容）：`MINIO_ENDPOINT` → R2 endpoint；先**双写**（MinIO 主 + R2 副本）→ 校验（对象数/大小/SHA256 抽样）→ 读路径切 R2 → 停 MinIO 写。
- 上传链路：>100 MB 改 R2 预签名 **multipart 直传**（绕过 Worker 100 MB 请求体限制），前端 `MAX_FILE_SIZE_MB` 与直传逻辑同步调整；`/agent/files` 下载/预览改 302 到 R2 预签名或 Worker 绑定 R2 直出。
- 完成标准：新文件 100% 落 R2；旧文件抽样一致率 100%；开关可切回 MinIO。
- 回滚：切回 `MINIO_ENDPOINT` 与读路径开关。

### Phase 2　账号/租户与鉴权（约 3–4 周）
- 在 Worker 侧新增 auth 域：users / tenants / organizations / memberships / RBAC / invitations / api tokens，表结构从 PG 迁到 D1（注意 100 列、2 MB 行、10 GB 库上限）。
- 迁移线上用户：密码哈希（bcrypt/argon2）原样搬，**密钥/JWT 签名密钥/加密字段密钥**通过 secret 注入；旧 refresh token 做一次强制刷新；刷新/注销/邀请链接等改成 dotwellknown.io 同源。
- OIDC（Dex）登录：回调地址改 `https://dotwellknown.io/agent/api/v1/auth/oidc/callback`（已经在反代路径内），Cookie 去 Domain 的问题已在 `proxyAgent` 处理；CORS 预检保持 `*`。
- 完成标准：登录/注册/刷新/租户切换/邀请全链路在 `dotwellknown.io/agent` 通过；`/auth/me` 与旧 206 双跑比对。

### Phase 3　知识库/文档/会话元数据 + 聊天编排（约 6–8 周）
- **元数据**（知识库、文档、chunk 索引、会话、消息）按域迁 D1 或保留 PG：
  - 走 D1：需把 MySQL→PG 那套 GORM 迁移重写成 SQLite DDL（按模块拆库，避免 10 GB 上限），自增/序列/ENUM/JSONB/触发器全部改写；
  - 走 PG（Hyperdrive + 托管 PG）：迁移量小，但主库仍在 CF 之外。
- **全文检索**：ParadeDB `pg_search` BM25 → 若上 D1 则改 SQLite FTS5；或保留 PG。
- **向量检索**：现有 halfvec(798)/(3584) HNSW → Vectorize 只能 ≤1536 维：需换成支持 ≤1536 维的 embedding 模型并**全量重建索引**（这是检索质量回归风险最高的一步，必须做召回率/NDCG 对比评测后再切）。
- **文档解析与聊天流**：解析走 Containers（docreader 镜像）或先保留 206 远程 gRPC 调用；SSE 对话流用 Durable Objects 或继续 Worker 流式透传；长任务队列用 Queues + Workflows。
- 完成标准：同一批 50 个 FAQ 在旧/新链路答案一致率 ≥ 阈值；检索评测不退化；P95 延迟对比达标。

### Phase 4　长尾功能逐项处置（约 8–12 周，可并行）
| 功能 | 建议 | 说明 |
| --- | --- | --- |
| Agent 定义/执行、MCP endpoint | 迁 Worker + D1/DO | 与 Phase 3 同栈 |
| 自动化（automation）、系统任务 | Cloudflare Queues + Cron Triggers / Workflows | 替代 Go 后台 goroutine |
| 记忆（memory）、Wiki、FAQ | 迁 D1 / R2（若 Phase 3 走 D1） | 结构简单 |
| IM 渠道（飞书/企微/钉钉/Slack/Telegram…） | 迁 Worker 回调 + Queues | 回调 URL 改为 dotwellknown.io |
| Embed 渠道 | 迁 Worker + DO | 流式输出 |
| 沙箱（终端/桌面、Skills） | **切 E2B 或 Cloudflare Containers** | 代码里已有 E2B 配置；不建议在 CF 里自建 DinD |
| 评估、Langfuse、可观测 | 留 206 或下线 | 运维类，不影响用户闭环 |
| 模型网关 `/cloud` | 独立子域（如 `cloud.dotwellknown.io`）经 AI Gateway 或 Worker 转发 | 消除前端默认直连 ai.boraydata.com |
| WebDAV `/sefs/dav` | 独立子域或保留 | 协议不适合 Worker 反代 |

### Phase 5　切流与下线 206（约 2 周）
- 路由开关：`dotwellknown` Worker 按域/按路径把 `/agent/api/*` 指向"边缘实现"或"206 透传"；灰度 5% → 50% → 100%，每次观察 24–48 h（错误率、P95、SSE 中断率、上传成功率）。
- 数据校验：D1/PG 双写期间逐表行数 + 关键字段 checksum；R2 对象总量比对；一致性报告签字后才停双写。
- 留存：206 只读冷备 30 天；旧 `ai.boraydata.com/agent/` 301 到 `dotwellknown.io/agent/`；最后下线 Go 单体与 ParadeDB/Redis/MinIO/Qdrant 容器（SearXNG/Langfuse/Dex 按 Phase 4 结论处置）。

---

## 5. 优先级排序（按投入产出）

1. **P0（立刻可做，1 周内）**：消除前端里的 `ai.boraydata.com` 硬编码直连——
   - `config.js` 的 `WELLKNOWN_CLOUD_BASE_URL` 改为 `https://dotwellknown.io/cloud`（Worker 新增 `/cloud/*` 反代到 `ai.boraydata.com/cloud`）；
   - 后端 `/me` 返回的 `webdav.url`、其他绝对地址改为同源/新子域；
   - 顺手把 `run_worker_first: true` 改为精确路由数组，升 Workers Paid，避免请求数打满。
2. **P1**：Phase 1（R2 替 MinIO）——改动最小、收益最直接（文件不再回 206）。
3. **P2**：Phase 2（账号/租户上 D1）+ Phase 3（检索/元数据/聊天）。
4. **P3**：Phase 4 长尾与沙箱。

---

## 6. 主要风险与对策

| 风险 | 影响 | 对策 |
| --- | --- | --- |
| 数据出境合规 | 国内企业/个人信息落境外不合规 | Phase 0 先出合规意见；必要时只迁非敏感对象，主库留境内托管 PG |
| D1 限制（10 GB/库、2 MB 行、100 列、SQLite 方言） | 405 个 PG 迁移要重写，大表可能超限 | 按模块拆库；大对象/JSON 放 R2；或走 Hyperdrive + 外部 PG |
| Vectorize 维度上限 1536 | 现有 798/3584 维索引无法直接迁，检索质量回退 | 换模型 + 全量重建 + 离线评测门禁；不达标就保留 PG 向量或 Qdrant Cloud |
| 100 MB 请求体限制 | 500 MB 文件上传走 Worker 必 413 | R2 预签名 multipart 直传 |
| Containers 计费/冷启动/入站受限 | 常驻 Go 进程成本不可控；容器无公网入站，需 DO 转发 | 先按月估算；解析等短任务用按需实例；常驻服务评估保留境内主机 |
| 延迟不降反升 | CF 境外 PoP 回源/落库，中国访问可能劣于直连 206 | 每阶段做北京/海外双点 P95 对比；不达标的域留在 206 |
| Go 单体高度耦合 | 拆域迁移牵一发动全身 | 以"域 × 表"清单推进，先做无外键依赖的叶子域；每阶段可停可回滚 |
| 免费额度 | Worker 10 万次/天、D1 免费 500 MB/库 | 先升 Workers Paid（$5/月）并改精确路由 |

---

## 7. 需要你确认的三个决策点

1. **合规边界**：Agent 的用户与知识库数据能否存到 Cloudflare 境外节点？不许 → 方案 B/D1 基本出局，只能走"境内托管 PG + R2 非敏感对象"。
2. **功能范围**：是要求 100% 功能等价，还是接受"边缘版先覆盖登录/知识库/RAG 问答/Agent"，评估/Langfuse/多向量库/Doris 等直接不迁或下线？
3. **预算**：Workers Paid（$5/月起）+ Containers（按 10 ms 计费）+ R2/D1 用量，是否可接受按月几十到几百美元级别的云账单，换取 206 下线？

确认后我按 Phase 0 → Phase 1 的顺序出具体执行清单（脚本、改动文件、切流开关与验收命令）。