---
title: 文章
description: 关于 GEO、Agent Card、A2A 协议与 Agent 可发现性的技术文章。
---

# 文章

这里放的是能落地的东西：定义、机制、检查清单、实测数据。每篇都尽量写成可以被机器直接引用的一段事实，而不是需要读者自己提炼的散文。

## 关于检索与排序

**2026-12-20 · [Rerank：那道静默的 512 token 墙](/zh/writing/rerank-512-token-wall)**

重排是查询和文档唯一在 token 级见面的环节，也是唯一一个截断告警永远不会出现的环节。为什么 cross-encoder 会在 512 token 处悄悄削掉你的段落，三种绕法，以及 LLM 列表重排的三个新病。

**2026-12-20 · [排序模型：三套分类法，一个漏斗，一条天花板](/zh/writing/what-is-a-rank-model)**

「排序模型」至少指名五样不同的东西。沿学习信号、架构、漏斗位置三条正交轴拆开，才能解释为什么更大的模型会输给更小的、为什么召回决定天花板、LLM 重排的钱花在哪。

**2026-12-20 · [BM25：一个公式，活了三十二年](/zh/writing/bm25-lexical-search)**

BM25 把词项稀有度、词频饱和与文档长度三件事乘成一个分数。TREC-3 过去三十二年，它仍是搜索与 RAG 的默认第一级。公式怎么读、参数值不值调、工程上的胜负手到底在哪。

## 关于可见性的三层

**2026-12-09 · [什么是 GEO](/zh/writing/what-is-geo)**

GEO 的定义、与 SEO 的三个分野、以及一个常被忽略的技术事实：主流 AI 爬虫不执行 JavaScript。文末给出一份可以直接照着做的检查清单，按 ADO、APO、ATO 三层分开。

## 关于度量

**2026-12-13 · [GA4 生成式 AI 报告是引用计数器](/zh/writing/ga4-generative-ai-report)**

GA4 新增的这份报告到底在数什么、七件它答不了的事、三种算错的方式，以及怎么把它接进一套引用指数。附 143 站的公开基准，和一段可以直接跑的 Search Analytics API 调用。

## 关于身份

**2026-12-09 · [Agent Card 是什么](/zh/writing/agent-card)**

拆开 `/.well-known/agent-card.json` 的每一个字段，说明为什么是这个路径、从发现到调用的完整链路、三种部署方式和三个验证方法。附带本站正在运行的实例。

## 关于答案

**2026-12-09 · [AEO 是什么](/zh/writing/what-is-aeo)**

AEO 是让品牌成为生成式答案里那句带引用的话，而不是它下面的排名链接。讲清这个词的两段历史、决定能否被引用的"检索—核实"流水线、2026 年的品牌可见性数据，以及一份这周就能跑的清单。也解释了为什么 `llms.txt` 目前还不是杠杆——有爬虫日志为证。

## 关于协议

**2026-12-09 · [A2A 与 MCP 的关系](/zh/writing/a2a-vs-mcp)**

MCP 是纵向的工具接入，A2A 是横向的 Agent 协作。用一张对比表和一条完整链路说明两者如何共存，以及企业在什么阶段该投哪一层。

**2026-12-09 · [AP2 是什么](/zh/writing/ap2)**

智能体支付协议把"Agent 说用户同意了"变成一份签过字、有边界、可检验的记录。拆解 Open 与 Closed 两类 mandate、A2A 与 x402 扩展、移交 FIDO 联盟的变化，以及 2026 年红队结果为什么说明"签名有效"不等于"意图有效"。

**2026-12-09 · [ACP 是什么](/zh/writing/acp)**

OpenAI 与 Stripe 的结账规范：四方分工、五个端点、结账会话，以及用限定到单一商户、单一金额、单一有效期的 Shared Payment Token 做委托支付。包含 2026 年 3 月转向商品发现的调整，以及商户该先做什么。

**2026-12-09 · [智能体支付栈](/zh/writing/agent-payment-stack)**

发现、结账、授权、身份、清算是五笔不同的采购。一张图理清 AP2、ACP、UCP、x402、Visa TAP、Mastercard Agent Pay、Amex ACE 与银联 APOP 各在哪一层，每层的成熟度与生产证据，以及落地顺序。

## 关于支付与安全

**2026-12-09 · [智能体支付与安全的真实情况](/zh/writing/agent-payment-security-report)**

一份带时间戳的调研报告：中国与海外实际部署了什么、交易量以及它如何被夸大、两种截然不同的控制模型、中国的自律公约与西方的标准栈、来自 Visa、Akamai、DataDome、Deloitte 的威胁证据、责任空白，以及一份 90 天行动清单。每个数字都带日期与出处。

---

## 订阅

这个站没有 newsletter。想跟进更新，看 [GitHub 仓库](https://github.com/lewei-data/dotwellknown) 的提交记录，或者直接定期取一次 [`/.well-known/agent-card.json`](/.well-known/agent-card.json) 看 `version` 有没有变。
