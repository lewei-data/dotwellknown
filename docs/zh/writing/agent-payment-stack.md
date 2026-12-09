---
title: 智能体支付栈
description: AP2、ACP、UCP、x402、Visa TAP、Mastercard Agent Pay 与银联 APOP 不是竞争者，它们在不同的层上。一张图说清发现、结账、授权、身份、清算五层各由谁负责，以及每一层 2026 年的真实成熟度。
date: 2026-12-09
---

# 智能体支付栈

**一句话答案：过去十八个月发布的十来个协议，不是对同一个问题的十种回答，而是对五个不同问题的回答。多数集成失败，都是买错了层。**

如果只记一件事：**结账、授权、身份、清算是四笔不同的采购。** 结账协议证明不了意图，授权协议搬不动钱，卡组织项目建不出你的商品目录。

## 五层

| 层 | 回答的问题 | 协议与项目 |
| --- | --- | --- |
| 发现 | 有什么、能做什么、怎么找到？ | Agent Card（A2A）、`/.well-known/ucp` 档案、商户 feed（ACP） |
| 商业 / 结账 | 买什么、什么价、怎么履约？ | UCP、ACP |
| 授权 / 证据 | 用户是否授权、边界在哪？ | AP2 mandate、Mastercard Verifiable Intent |
| Agent 身份 | 这个 Agent 是不是它自称的那个、代表谁？ | Web Bot Auth（IETF）、Visa TAP、Mastercard Agent Pay、Amex ACE、银联 APOP、KYA 机制 |
| 清算 | 价值怎么真的转移？ | 卡组织网络令牌、银行转账、钱包余额（支付宝/微信）、稳定币（x402） |

一个商户完全可以某一层很强、下一层缺席。这很正常。不正常的是一边只做了结账层，一边说"我们支持智能体支付"。

## 逐层看 2026 年的实际状态

### 发现

A2A 的 Agent Card 放在 `/.well-known/agent-card.json`，是横向的发现原语：能力、端点、认证方案、技能。UCP 在 `/.well-known/ucp` 增加商业专用档案，声明服务、版本化能力、扩展与支付处理器。ACP 则给需要渲染商品结果的助手提供目录 feed。

A2A 本身在 2026 年 3 月到达 v1.0，5 月发布 v1.0.1，8 月加入 Agentic AI Foundation，150 多家支持机构，在供应链、金融服务投产，还有一个值得注意的例子：华为鸿蒙里的小艺把任务委托给应用内 Agent。

### 商业与结账

**UCP**（Google + Shopify，联合 Etsy、Wayfair、Target、Walmart；2026 年 1 月 11 日首版，当前规范 v2026-08-25）定义版本化能力模型：结账会话、OAuth 2.0 身份关联、订单 webhook、支付令牌交换。传输无关——REST、MCP、A2A、嵌入式结账都行。Google 的 Universal Cart 于 2026 年 10 月 15 日在美上线、11 月 4 日在加上线；零售商仍是记录在案的卖方。

**ACP**（OpenAI + Stripe，2025 年 9 月 29 日）定义结账会话与委托支付。2026 年 3 月 24 日起，它在 ChatGPT 里的主要角色变成商品发现，购买回到商户界面。

两者在发现与结账上重叠，差别在入口：UCP 是 Google 的购物面与全链路模型；ACP 是助手侧的结账契约，目前偏向商品表征。两个都支持很常见，把任何一个当成"唯一标准"不常见。

### 授权与证据

**AP2**（2025 年 9 月 16 日发布；2026 年 4 月 28 日捐给 FIDO 联盟并发布 v0.2）是 mandate 层：Checkout Mandate 与 Payment Mandate，各有 Open 与 Closed 两态，链式签名。**Verifiable Intent**（Mastercard 与 Google 共建，2026 年 3 月开源，v0.1，已捐给 FIDO）是互补的证据格式：基于 SD-JWT，把"经核实的消费者身份、Agent 收到的指令、执行结果"链起来，并支持选择性披露，让每一方只看到自己该看的那一段。

区别值得说准：AP2 标准化的是同意与委托**如何被定义和传达**；VI 标准化的是这份同意**如何被表征与验证为证据**。两者设计上配套使用。

### Agent 身份

三家卡组织都推出了认证计划，而且收敛到同一套机制——请求签名 + 已认证 Agent 注册表：

- **Visa Trusted Agent Protocol / Intelligent Commerce。** `agent-browser-auth`、`agent-payer-auth` 两种签名标签；Intelligent Commerce Connect 2026 年 4 月与 AWS、Highnote 试点，目标 6 月正式可用；Visa 预计到 2026 年假日季会有数百万笔 Agent 发起的交易。
- **Mastercard Agent Pay。** `Agent-pay-auth` 标签，带 Mastercard ID token 的 Agent User Identity 对象；在泰国与 Krungthai Card、在拉美与 Santander 已有真实交易；**Agent Pay for Machines（AP4M）** 于 2026 年 6 月 10 日发布，面向高频、亚分级、常驻在线机器支付，30 多家伙伴包括 Adyen、Ant International、Cloudflare、Coinbase、OKX、Stripe、Tempo。
- **American Express ACE。** 2026 年 4 月发布，并推出业内首个 **Agent Purchase Protection**：使用已注册 Agent 时因 Agent 失误造成的损失，由 Amex 向持卡人赔付。

底层是 **Web Bot Auth**：2025 年 10 月成立 IETF 工作组，Cloudflare、Google、AWS、Akamai、Vercel、GoDaddy 支持。它的 HTTP 消息签名是各卡组织方案共同依赖的传输层原语；而那些不带任何卡组织凭证的消费者自有 Agent，是合法流量，不是欺诈。

**中国的对应物**是银联 **APOP** 框架（Agentic Payment Open Protocol），2026 年 4 月 2 日发布，首发五笔生产验证交易、19 家首批伙伴。APOP 定义四项能力：智能体身份管理、意图管理（结构化、有边界的指令跨方传递并验证）、用户身份管理、支付授权管理。它明确建在现有监管边界之内，用令牌化与生物核验，定位为银联全球受理网络上可互操作的一层。

### 清算

四条通道在同时跑，且互不等价：

1. **卡组织 + 网络令牌。** 消费级购买的默认选项。Agent 看不到 PAN；令牌按商户与渠道受限。拒付权与 chargeback 规则仍然适用。
2. **账户与钱包通道。** 中国的主模型。支付宝到 2026 年中报告 AI 付 3 亿多笔、1 亿多用户，覆盖约 95% 的通用 Agent 框架；微信支付的 **AI 专属卡**是一个隔离子账户，有独立余额、按商户累计限额、逐笔确认、即时冻结。
3. **银行转账 / 账户到账户。** 在实时清算市场增长。推送式付款没有拒付兜底，这正是清算前检查重要的原因。
4. **稳定币微支付（x402）。** Coinbase 的 HTTP 402 协议，2026 年 4 月 2 日捐入 Linux 基金会下的 x402 Foundation，7 月 14 日开始运作，11 月有 57 家成员，包括 Visa、Mastercard、Google、Stripe、Shopify、AWS。它是唯一为亚分级机器对机器支付设计的通道，也是唯一买方可以完全没有人类身份的通道。

## 对 x402 的现实核对

x402 是这个领域最容易被过度解读的数字。截至 2026 年 11 月 1 日，它在 12 条链上处理了 1.96 亿多笔交易，结算超过 4,200 万美元——但生命周期交易量的一半以上来自 2025 年底两个月的投机热潮，而 2026 年 10 月单月约 510 万笔、约 27.4 万美元。单笔均值以美分计。

这不是失败，这就是机器支付的形状：笔数巨大、金额极小，且必须先把投机噪音剥掉才能谈采用。任何只引用累计交易笔数、不给月度结算金额的材料，说明的是营销，不是使用量。

## 中美在"控制点"上分道

两个生态从相反的一端解决同一个问题。

| 维度 | 中国 | 美欧 |
| --- | --- | --- |
| 主要通道 | 超级 App 内的钱包余额与银行卡 | 卡组织令牌化；边缘处用稳定币 |
| 身份锚点 | 实名账户、KYC，现在加 KYA | 持卡人认证、设备与 Agent 签名 |
| 授权方式 | 产品化限额：隔离子账户、按商户上限、逐笔确认 | 密码学 mandate 与卡组织签发的 Agent 令牌 |
| 监管姿态 | 央行指导下自律公约；自主支付上线前备案 | 标准组织 + 现有支付法；尚无 Agent 专门制度 |
| 自主程度 | 刻意停在"辅助支付"，最终确认留给人 | 推向人不在场，用 mandate 做控制 |
| 责任 | "谁提供支付服务谁负责"，细则待定 | 未定，靠合同与拒付规则填补 |

中国模式在自主性上更保守、在兜底上更强：资金隔离、硬限额、7×24 人工、一键关闭，以及自主支付上线前的备案。西方模式在委托上更有野心、在兜底上更弱：密码学证明授权了什么，损失归谁仍悬空。

两边都没做完，两边都在出货。

## 按什么顺序落地

**如果你卖东西**

1. 先保证可读。Agent 解析不了你的目录，后面全白搭。从 [AEO](/zh/writing/what-is-aeo) 开始。
2. 发布结构化商品数据与稳定 feed。ACP 与 UCP 都吃这个。
3. 接受网络令牌与经过验证的 Agent 流量，不要按 user-agent 封禁。
4. 实现一个结账契约（ACP 或 UCP，看你的买家在哪个入口），返回全量状态、强制幂等。
5. 保留授权证据：mandate 链、令牌元数据、订单、确认快照。

**如果你做 Agent**

1. 把不可信内容与指令分开。商品页是数据。
2. 按任务、按商户、按天设消费上限，并让用户看见。
3. 用受限凭证，绝不用原始支付工具。
4. 在边界用人类可读的 diff 确认。
5. 记录签名前上下文；事后日志解释不了决策。

**如果你是 PSP 或平台**

1. 想清楚你卖的是哪一层，并说清楚。
2. 至少支持一种身份方案，外加 Web Bot Auth。
3. 公布规范版本与一致性证据。
4. 在第一次争议之前把争议流程建好。

## 谁都没关上的几个口子

- **判断完整性。** 签名覆盖决定，不覆盖产生决定的推理。上面每一套栈都仍然挡不住提示注入。
- **责任。** 没有任何司法辖区为"有效授权但非本意"的 Agent 购买分配了损失。
- **消费者自有 Agent。** 已认证 Agent 有人管；不带任何卡组织凭证的开源 Agent 是合法流量，却没有身份叙事。
- **跨境。** mandate、KYA 记录、争议证据互不承认。
- **度量。** 累计交易笔数不是采用率。结算金额、复购、争议率才是。

---

**来源**

- AP2 Protocol，ap2-protocol.org；FIDO 联盟公告，2026 年 4 月 28 日、5 月 26 日。
- Agentic Commerce Protocol 规范，agenticcommerce.dev。
- Universal Commerce Protocol 规范，ucp.dev，v2026-08-25；Google Keyword 博客，2026 年 5 月 20 日。
- A2A Protocol v1.0 文档；Agentic AI Foundation，2026 年 8 月 17 日。
- Coinbase x402 文档与 ERC-20 扩展公告，2026 年 3 月 18 日；Circle，*What is x402*，2026 年 12 月 4 日；Decrypt，2026 年 11 月 4 日。
- Mastercard，Agent Pay for Machines，2026 年 6 月 10 日；Mastercard Developers 智能体商业指南。
- Visa Trusted Agent Protocol 规范；Visa Intelligent Commerce Connect，2026 年 4 月。
- American Express，ACE 开发者套件，2026 年 4 月。
- 中国银联，《智能体支付开放协议框架（APOP）》，2026 年 4 月 2 日。
- 支付宝 AI 付产品文档；《21 世纪经济报道》，2026 年 6 月 25 日。
