# Edge API v2（Cloudflare 原生轻后台）PoC 落库记录（2026-12-29）

承接 `wellknown-agent后台Cloudflare可行性`（见 wellknown-agent 仓库 `docs/cloudflare-backend-check-2026-12-28.md`）：按用户选择的 **方案 B（Cloudflare 原生轻后台试点）** 落地，已上线并实测通过。

## 1. 新建的 Cloudflare 资源

| 资源 | 名称 / ID | 位置 / 说明 |
| --- | --- | --- |
| D1 | `wellknown-edge` / `cc730516-9c9b-4458-a8f8-8c73192a6997` | `primary_location_hint = APAC`，查询实测 `served_by_region: APAC`、`served_by_colo: HKG`（0.5 ms 级 SQL）；绑定名 `EDGE_DB`，`migrations_dir = migrations/edge` |
| KV | `EDGE_RATE_LIMIT` / `1cab0583bcec4c449c11c0bd7e11da15` | 绑定名 `EDGE_RATE_LIMIT`；键格式 `rl:<bucket>:<window>:<ip_hash>`，TTL = 窗口×2 |
| D1（原有） | `dotwellknown-leads` / `000e7a9a-4dce-455c-ba21-a9df91dfb377` | 绑定 `DB`，原有 `/api/subscribe`、`/api/unsubscribe` 未改动 |

> 备注：首次 `wrangler d1 create` 因 location hint 小写 `apac` 报 7500（枚举值需大写 `APAC`），已删除误建的临时库并重建为 APAC 主库。

## 2. 新增表（`migrations/edge/0001_init.sql`）

- `leads`：与 `subscribers` 同构（email/domain/lang/interval/score/grade/status/token/ip_country/source/created_at/updated_at），唯一索引 `(email, domain)` 与 `token`，待发队列索引 `(status, interval)`。
- `diagnose_cache`：主键 `(domain, lang)`，字段 `payload/score/grade/created_at/expires_at`，24h TTL，过期在读取时按 ISO 字符串比较判定。
- `catalog`：`id/kind/name/url/description/status/created_at/updated_at`，种子 3 条（`dotwellknown`、`wellknown-agent`、`wellknown-agent-card`）。

已通过 `wrangler d1 migrations apply EDGE_DB --remote` 应用（`0001_init.sql ✅`）。

## 3. Worker 代码改动

- 新增 `src/edge-api.mjs`：`handleApiV2()`，包含全部 `/api/v2/*` 路由；`nanoid` 风格的输入校验、64 KB 请求体上限、蜜罐 `hp`、CORS（`*`，允许 `Content-Type, Authorization`）、错误统一 JSON。
- `src/index.ts`：在 `/agent`、`/mcp`、`/api/diagnose` 等路由之前分发 `/api/v2` 与 `/api/v2/*`；`Env` 增加可选 `EDGE_DB`、`EDGE_RATE_LIMIT`、`EDGE_ADMIN_TOKEN`。
- `wrangler.jsonc`：`d1_databases` 追加 `EDGE_DB`，新增 `kv_namespaces` 绑定 `EDGE_RATE_LIMIT`。
- `scripts/verify-edge-api.mjs` + `package.json` 的 `verify:v2`：只读冒烟脚本（9 项）。
- `README.md`：新增「Edge API v2」小节（绑定、接口、迁移与校验命令、实测结论）。

## 4. 部署与线上实测（2026-12-29）

- Worker 版本：`b5975c7a-8784-482e-887d-88eb1fd26c6b`，绑定确认：`EDGE_RATE_LIMIT`（KV）、`DB`、`EDGE_DB`、`ASSETS` 及原有 vars。
- `npm run verify:v2`：**9/9 通过**（index、health、stats、catalog 全部/按 kind 过滤、diagnose-cache 参数校验、未知路径 404、OPTIONS 204、无 token catalog POST 401/503）。
- E2E 实测：
  - `POST /api/v2/leads` 写库成功；`https://www.example.com/` 归一化为 `example.com`；重复提交（改 lang/interval）沿用同一退订 token；`/api/v2/unsubscribe?t=...` 置为 `unsubscribed`（第二次调用仍返回 ok:true，与现有 `/api/unsubscribe` 语义一致）。
  - 蜜罐 `hp` 返回 `{ok:true,accepted:true}` 不写库；非法邮箱 400 `invalid_email`；非 JSON 400 `invalid_json`。
  - KV 限流：连续 14 次 `POST /api/v2/leads` 出现 5×200 → 7×429 → 3×200（60s 固定窗口中途翻窗）；KV keys 列表确认 `rl:leads:*`、`rl:diagnose:*` 已写入。
  - `GET /api/v2/diagnose?url=example.com&lang=zh`：首次 `cached:false`（score 15 / grade F），第二次 `cached:true`（约 1.0 s）；`/api/v2/diagnose-cache?domain=www.example.com&lang=zh` 返回 `cached:true`（domain 归一化生效）。
  - `POST /api/v2/catalog` 无 `EDGE_ADMIN_TOKEN` 返回 503 `admin_not_configured`。
  - 回归：`/`（200）、`/agent/healthz`（200，wellknown-agent 0.2.0）、`/api/unsubscribe?format=json`（400 missing_token）、`/api/diagnose` 无参（400 missing_url）、`/.well-known/x402`（200）。
- 测试数据已清理：`leads=0`、`diagnose_cache=0`、`catalog=3`。

## 5. 已知限制与下一步

- `EDGE_ADMIN_TOKEN` 尚未配置（`wrangler secret put EDGE_ADMIN_TOKEN`），所以 `POST /api/v2/catalog` 目前只读；需要开放目录写入时再配置。
- KV 限流非原子（最终一致），并发场景可能多放行几个请求；精确限流需要 Durable Object 或 D1 计数。
- 诊断缓存按「归一化域名 + 语言」缓存，同一域名不同路径共用一份；如需按 URL 粒度可加 `path` 到主键。
- 单次 Worker 请求到 D1 APAC 实测 0.3–1.8 s（含 TLS/边缘调度），与国内源站反代（2–3 s）相比已减半；后续可将 `/api/v2/diagnose` 的 `cached:true` 命中路径加 Cache API 进一步降延迟。
- wellknown-agent 的业务后台（账号/租户/知识库/文档解析/向量检索/聊天）仍未迁移，继续走 206 Go 后端；`/agent/api/*` 反代逻辑未改动。