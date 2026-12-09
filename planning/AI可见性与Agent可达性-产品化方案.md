# 双轴：把「AI 可见性 + Agent 可达性」做成工程与测量底座

方案 v0.1 · 2026-12-09 · 内部底稿，不发布

---

## 一、先定坐标：资产盘清，边界划清

### 已经有的

| 资产 | 位置 | 状态 |
| --- | --- | --- |
| 静态站 + 11 语种 | `docs/` | 上线，VitePress 纯静态，正文进首屏 HTML |
| 诊断接口（六维 100 分） | `src/diagnose.mjs` → `/api/diagnose` | 跑在 Worker，31.208 有兜底 |
| Agent Card | `docs/public/.well-known/agent-card.json` | 已发布，带 x402 扩展声明 |
| 基准数据集 | `data/benchmark/`（50 品牌 × 20 query） | 有结构，未出全量数据 |
| 采集器 | `scripts/benchmark/collect.mjs` | 20 query × N 引擎 × 3 次 |
| Agent 支付 demo | `scripts/a2a-x402-demo.mjs` | 原型 |
| 主动推送 | `scripts/indexnow.mjs` | 可用 |

这套东西的技术判断是对的：静态生成、只读探测、不执行 JS、以 GPTBot UA 请求。**这是"爬虫视角"的正确抽象**，比市面上大多数"AI 检测"工具诚实。

### 但免费竞品已经把"打分"这件事做完了

Cloudflare 在 2026 年 4 月上线了 `isitagentready.com`：22 项检查、5 组、Level 0–5、**公开 API 可以直接 curl**，还会给每个失败项生成一段可以直接喂给 coding agent 的修复 prompt。免费。

如果 dotwellknown 卖的是"我给站点打分"，客户会点一下那个网站，然后问："为什么我要付费？"

**唯一的缝隙藏在 Cloudflare 自己的一段声明里**：它检查 x402、UCP、ACP，但 "these do not currently count towards the score"。也就是说——

> 全行业都在免费评测「你符不符合标准」，但没有人在评测「agent 能不能真的在你这里把事办成」。

而这一块，恰好是你已经踩进去一半的地方（Agent Card + x402 demo）。

### 市场的真实形状（销售弹药）

AgentReady.org 用扫描器跑了约 15.1 万个站点：

- 平均分 **44**，D 或 F 占 **57%**，A 级及以上 **<1%**
- **80%** 的站点对主流 AI 爬虫可达 —— "读得到"基本已经解决
- 只有 **3%** 部署了规范级 MCP server —— "能行动"基本没有解决

一句话：**Agents can read. They cannot act.** 这句话就是整个产品线的立足点。

---

## 二、诊断器换模型：从「一个分数」到「一个象限」

### 现模型的三处错配

`src/diagnose.mjs` 现在的六维：可读性 30 / robots 20 / JSON-LD 20 / sitemap 10 / llms.txt 5 / Agent Card 15。

1. **权重给了已经饱和的项。** 可读性 30 分，是全文最大权重；但现实是 80% 的站点已经可读。在一个已经解决的问题上压最大分值，等于把客户的钱引向最不需要改的地方。
2. **"能力维度"只有 15 分，且只查一张卡。** 没有 MCP、没有 API 目录、没有 OAuth 元数据、没有 UCP discovery、没有 ACP checkout。诊断的语义是"能不能被调用"，实现的却是"有没有一张名片"。
3. **Agent Card 查的是 v0.x 字段集。** 代码里 required 是 `name/description/url/version/skills`。A2A v1.0（2026-03-12）之后，还有 `capabilities`、`defaultInputModes/OutputModes`、`provider`、`securitySchemes`，且支持 JWS 签名的 Agent Card（RFC 7515 + RFC 8785 规范化）。签名字段现在是空白检查项。

### 新模型：两根轴，各 50 分

**A 轴 · 可见性（AI Visibility）**——它能不能被 AI 检索到、引用、推荐。

| 检查项 | 权重 | 判定方法 |
| --- | --- | --- |
| A1 可读性 | 12 | 首屏 HTML 正文字符数、h1、noindex（沿用现逻辑，降权） |
| A2 抓取许可 | 8 | 9 个 AI bot 的 robots 判定（沿用） |
| A3 结构化实体 | 12 | JSON-LD：Organization（带稳定 `@id`）> WebSite > 页面节点；`sameAs` 是否指向真实第三方 |
| A4 内容可提取性 | 8 | answer-first 结构、FAQ/HowTo、表格与列表密度、单页字数分布 |
| A5 索引提交 | 5 | sitemap + lastmod；有 IndexNow 密钥文件则加分 |
| A6 第三方信源 | 5 | Wikidata 实体是否存在、是否有可核验的行业目录/评测站条目 |

**B 轴 · 可达性（Agent Reachability）**——agent 能不能发现你、调用你、在你这里完成交易。

| 检查项 | 权重 | 判定方法 | 缺失后果 |
| --- | --- | --- | --- |
| B1 Agent 身份 | 12 | `/.well-known/agent-card.json`：v1.0 字段完整度 + 是否有 `securitySchemes` + 是否签名 | 没人能按协议认出你 |
| B2 能力暴露 | 12 | MCP Server Card / RFC 9727 API Catalog / `/.well-known/ai-plugin.json` 任一 | agent 知道你是谁，但不知道能让你干什么 |
| B3 认证可完成 | 8 | RFC 8414（OAuth AS metadata）+ RFC 9728（protected resource metadata） | agent 想登录，卡在授权 |
| B4 商务发现 | 10 | `/.well-known/ucp`：是否声明 `rest/mcp/a2a/embedded` 绑定与 capabilities | 不在 agent 商业的候选池里 |
| B5 交易闭环 | 8 | 读声明的 ACP/UCP checkout 契约（OpenAPI 或 discovery 文档），**不下单、不发 POST** | 能聊，不能成交 |

B5 的探测方式必须守住安全边界：**只读声明文件，不做写操作**。判断依据是 discovery 文档里是否声明了 `dev.ucp.shopping.checkout` 这类 capability，或者有没有可访问的 OpenAPI schema。诊断工具永远不创建 checkout session。

### 输出物要换形状

现在输出 `46/100 (D)`。客户看到这个数字没有行动指引。改成两个分数 + 一个象限：

```
可见性 A 62 / 可达性 B 8
坐标：右下象限 —— 「能被读到，调不动」
主行动：先做 B1→B3（身份与能力），A 轴只需维持
```

四个象限各自对应一套完全不同的服务和报价：

| | 可达性高 | 可达性低 |
| --- | --- | --- |
| **可见性高** | 少数派。卖「稳定性监测 + 实体加固」 | **绝大多数品牌的现状。卖 agent 接入工程** |
| **可见性低** | 技术型公司的现状。卖内容与信源工程 | 从 A1/A2 的地基修起，卖诊断+基础改造 |

这个象限图本身就是最好的销售工具：它把"你 46 分"变成"你缺的是哪一半"，而缺的那一半正好是可以按项目报价的。

---

## 三、测量层：底座的本体

诊断是一次性的，测量是订阅的。这一层决定公司能不能活。

### 双轨数据集

现在是 `brands.json` + `queries.json` 单轨，只有"问句"。要加第二轨。

| 轨 | 单位 | 样例 | 用途 |
| --- | --- | --- | --- |
| Query 轨 | 买家问句 | "沙特最好的中国产储能逆变器品牌是哪家" | 测可见性（品牌被不被提及） |
| Task 轨 | 可执行任务 | "找一款 200 美元以内、支持阿语、能直邮利雅得的..." | 测可达性（agent 能不能找到可下单的 SKU） |

Task 轨是新增的，也是差异化的：它测的不是"AI 说了什么"，而是"AI 能不能把事办成"。

### 单次采样必须记 9 个字段

`collect.mjs` 现在大概率只记了"品牌是否被提及"。缺口在第四、五项——**这是整个产品从"报告"变成"投放清单"的一跃**。

1. `query` / `engine` / `timestamp`
2. `answer_text`（原样存，进 R2）
3. `brand_mentioned` / `mention_position`
4. **`cited_urls[]`** —— 这条回答引用了哪几个站点。客户的可执行动作不是"多写内容"，而是"进入这 5 个站点"
5. **`source_domain[]`** —— 归一化后的域名，用来做信源覆盖度统计
6. `competitor_set[]` —— 同一条回答里出现了谁
7. `sentiment`
8. `answer_hash` —— 用于识别回答是否真的变了
9. `sample_index` —— 第几次采样（1..N）

### 六个指标

| 指标 | 定义 | 用途 |
| --- | --- | --- |
| 提及率 MR | 被提及的采样数 / 总采样数 | 基础盘 |
| 引用份额 SoV | 本品牌提及次数 / 品类总提及次数 | 竞争位 |
| 首位率 Top1 | 出现在第一个推荐位的比例 | 溢价位 |
| 信源覆盖度 SC | 客户自有域名在 `cited_urls` 中的出现率 | 技术侧可行动 |
| **引用留存率 RR** | 同一 query 在 T 与 T+14 天都提及的比例 | **续费的核心** |
| 波动带宽 | 同 query 多次采样的提及方差 | 说服客户"这不是运气" |

RR 是最重要的一个。行业里 90% 的问题不是"排第几"，而是"这个月有、下个月没了"。把"稳定性"做成一个可量化的指标，才有订阅的理由。行业数据支撑：AI 回答里最多 90% 的引用源会随时间变化（Profound 内部研究）。

### 采样协议

- 每 query 每次至少 3 个采样，**结果取分布而不是取一次**
- 滚动窗口 **14 天**，两周一轮，每轮出一次报告
- 引擎分层必做：UAE 的 ChatGPT 占 AI 推荐流量 80.99%，但沙特 11 月是 Gemini 66.8%、ChatGPT 只剩 7.8%（一年掉了 78 个百分点）——**单引擎押注会归零**，报告里必须按引擎分开列
- 地域与语言参数显式带上（`locale=ar-SA` 之类），否则测的是美国的口径

### 存储与成本

- D1 存 run 元数据与指标，R2 存原始 answer_text
- Worker Cron 定时跑，按客户 × query × 引擎 × 次数计费
- 单位经济：一个客户 50 query × 5 引擎 × 3 采样 = 750 次调用/月。按主流 API 的单价量级，成本在 **$3–15/月/客户**。这意味着订阅是毛利 85%+ 的生意，只要人不深度介入

---

## 四、改造层：三级工程交付

这是唯一能把客单价做上去的地方，而且全是工程活、可验收、不靠讲故事。

### L3-1 身份级（1–2 天）

- `/.well-known/agent-card.json` 升到 A2A v1.0：补 `capabilities`、`defaultInputModes`、`defaultOutputModes`、`provider`、`securitySchemes`
- 发布**签名版**：JWS over canonicalized card（RFC 8785），公钥可验证
- 验收：第三方用官方 A2A Inspector / TCK 跑通

### L3-2 能力级（3–5 天）

- MCP Server Card 或 RFC 9727 API Catalog（linkset+json）
- OAuth 元数据：RFC 8414（AS metadata）+ RFC 9728（protected resource metadata）
- Markdown content negotiation（`Accept: text/markdown`）——实测可省 80% token，agent 更容易读完
- 验收：Cloudflare 扫描器能到 Level 4/5

### L3-3 交易级（2–4 周）

这是最高客单，也是真正的技术门槛。

**UCP 侧**
- 发布 `/.well-known/ucp` discovery 文档，声明 `services` 的四种绑定：`rest` / `mcp` / `a2a` / `embedded`
- 注意：`a2a` 绑定的端点就是 `/.well-known/agent-card.json` —— L3-1 的产物在这里复用，两级天然衔接
- 声明 capabilities：`dev.ucp.shopping.checkout`、`...fulfillment`

**ACP 侧**
- 五个 REST 端点：`POST /checkout_sessions`、`GET /{id}`、`POST /{id}`、`POST /{id}/complete`、`POST /{id}/cancel`
- 必须支持 `Idempotency-Key`（所有 POST，UUID v4）与 `API-Version` 头
- `capabilities.payment.handlers[]` 声明支付方式（卡/tokenized/Google Pay 等）；扩展（discount）按需
- webhook：`order_create` / `order_update`

**安全（这条最容易做砸）**
- **不能靠 UA 头或 `UCP-Agent` 头认证**——可伪造。要 mTLS（对 Google UCP Root CA）或 RFC 9421 ES256 签名，公钥从 `ucp.goog/.well-known/ucp.json` 取，`max-age=86400` 缓存，遇未知 `kid` 重新拉取
- ACP 走委托支付 token：Stripe SPT 或等价方案，商户始终是 Merchant of Record

这套东西的价值在于：**客户自己无法自证"我做对了"**。签名对不对、mTLS 通不通、agent 能不能真的拿到 checkout session——只有跑一遍才知道。这正是可以按项目收钱的理由。

---

## 五、产品四档与定价

| 档 | 交付物 | 定价（USD / CNY） | 目的 |
| --- | --- | --- | --- |
| D0 诊断 | 网页版双轴报告 + 修复清单 | 免费 | 引流，建立基准 |
| D1 基线报告 | 5 引擎 × 80 query × 14 天，含 cited_urls 清单与竞争位 | $1,500–2,500 / ¥10k–18k | 一次性成交，验证方法论 |
| D2 订阅监测 | 月度报告 + 仪表盘 + RR 趋势 + 信源缺口清单 | $500–1,200/月 / ¥3.5k–8k/月 | 续费主体，毛利 85%+ |
| D3 改造 | L3-1+2 打包 / L3-3 单独 | $5k–9k / ¥35k–60k；L3-3 $22k–55k / ¥150k–400k | 客单与壁垒 |

定价逻辑：**不收纯 retainer，收「基线费 + 订阅 + 里程碑」**。retainer 意味着你卖时间；工程交付意味着你卖可验收的状态。前者会被压价，后者不会。

对标参照：欧美 GEO 代理的 retainer 是 $3,500 / $7,500 / $15,000+ 三档；中国头部 GEO 服务商的年框是 30 万–500 万。我们不进那个价格带——因为没有媒体资源，也不该承诺曝光。我们的价格带锚在"工程交付"上，反而更稳。

---

## 六、90 天

| 周 | 动作 | 判据（能不能过） |
| --- | --- | --- |
| 1–2 | `diagnose.mjs` 改成双轴（A50/B50），上线新报告页 | 对 10 个已知站点跑，结果与 Cloudflare 扫描器不冲突；B 轴能稳定区分"有卡/无卡" |
| 3–4 | `collect.mjs` 加 `cited_urls` / `source_domain` / `sample_index`；跑通全量 50 品牌 × 20 query × 5 引擎 × 3 次 | 产出第一份 run 文件与 summary，成本账单可核 |
| 5–6 | 出《中国出海品牌 AI 可见性基准报告》英文版 + 中文版，挂 `/report` | 有真实数字，且可复现（一条命令跑出来） |
| 7–8 | 拿报告谈 5 家，换 2 份付费 D1 | 至少 1 家愿意为"cited_urls 清单"付钱，而不是为"分数"付钱 |
| 9–12 | 给 1 家做完整 L3-1+2，跑通 Agent Card 签名 + MCP card + OAuth 元数据 | 第三方扫描器能打到 Level 4 以上；TCK 通过 |

判据不要设成"签了几单"。12 周内真正的成果是：**能不能交付一个被第三方工具验证通过的 agent-ready 站点**。这个能力一旦成立，后面每一单都是复制。

---

## 七、风险与对冲

| 风险 | 具体表现 | 对冲 |
| --- | --- | --- |
| Cloudflare 把商业可达性纳入评分 | 差异化窗口关闭 | 护城河建在**数据**（中国出海品牌基准库）与**交付**（L3-3 工程）上，不建在检查项上 |
| 协议还在改 | ACP 2026-03 从 Instant Checkout 改成 discovery feeds + 商户自有 checkout，OpenAI 自己都改了 | 交付设计成"可重跑"：所有检查与改造以 discovery 文档为输入，协议变了重跑一次而不是推翻重做 |
| 客户只认流量不认合规 | 中国出海客户对"技术合规"付费意愿低 | 用业务指标搭桥：AI 渠道转化率（SHOPLINE 数据：AI 来源流量转化率已比普通流量高 41%） |
| 归因不到收入 | 48% 的代理追踪不到 AI 来源；71% 的营销人不信自己的归因 | 不承诺收入，承诺**可观测的状态**：提及率、信源覆盖、留存率。三条都可复现 |
| 交付能力瓶颈 | L3-3 一单 2–4 周，同时开两单就崩 | 模板化：一套 Terraform/脚本 + 一份验收清单，把 L3-1/2 压到 3 天内 |
| 数据未跑出来就发布 | 违反仓库自己的约定 | 上线前只放方法学与复现命令，数字必须来自 `data/benchmark/runs/` |

---

## 八、一句话

**别卖分数，卖象限；别卖曝光，卖可达；别卖时间，卖状态。**

诊断免费（因为 Cloudflare 已经免费）、测量订阅（因为稳定性只有长期跑才看得见）、改造收费（因为客户无法自证）。三层里只有中间那层是月费，但它决定了前一层能不能转化成后一层。
