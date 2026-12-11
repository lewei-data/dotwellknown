---
layout: home
titleTemplate: false
title: DotWellKnown｜GEO 审计与 Agent Card 托管，让每个 Agent 都知道你

hero:
  name: DotWellKnown
  text: 让每一个 Agent 都知道你
  tagline: Agent 可发现性审计与 Agent Card 托管。让机器在第一次请求里，就确认你是谁、能做什么、怎么调用。
  actions:
    - theme: brand
      text: 从 GEO 开始
      link: /zh/writing/what-is-geo
    - theme: alt
      text: 查看本站的 Agent Card
      link: /zh/agent-card
    - theme: alt
      text: 先跑一次诊断
      link: /zh/diagnostic

features:
  - icon: 🔍
    title: GEO 审计
    details: 检查你的站点是否被 GPTBot、ClaudeBot、PerplexityBot 正确读取。渲染方式、robots 策略、结构化数据，逐项核对。
  - icon: 📇
    title: Agent Card 托管
    details: 在 <code>/.well-known/agent-card.json</code> 上放一张符合 A2A 规范的服务契约。这是 Agent 世界里的门牌号。
  - icon: 🔗
    title: A2A 接入验证
    details: 验证你的 Agent Card 能否被客户端发现、解析、调用，并确认整条链路的响应时间与格式。
  - icon: 🧭
    title: 三级栈诊断
    details: ADO（找得到）→ APO（被引用）→ ATO（能成交）。定位你卡在哪一层，再决定投什么资源。
---

## 这个站是什么

DotWellKnown 是一个验证站，也是一个样板。

它做三件事：把 AI 时代的可见性拆成可测量的三层，给出每一层的检查清单，然后亲手把最小可行的那一版跑起来。首页、文章、`/.well-known/agent-card.json`，全部公开可见——你可以直接拿它当参照物，对照看你自己的站差在哪。

它不是又一个 SEO 工具。SEO 的对象是搜索引擎的排序，而这里讨论的对象是**一个会自己决定要不要调用你的 Agent**。判断标准从"排名第几"变成了"契约是否可信、能力是否可解析、调用是否成功"。

## 为谁而做

买家用 AI 做决定、而不是翻搜索结果的公司。

买家过去在搜，现在在问。引擎读不到你的站，就不会引用你；解析不了你的契约，就不会调用你。这不是文案问题，是检索与契约的问题，而且不管你卖在哪个市场，它都可以被量化。

我们把它量出来，把站内能改的改掉，把机器用来验证你的 Agent Card 立起来，上线之后继续测。如果现在答不上"买家问 AI 时，AI 会怎么描述我们"，[先跑一次诊断](/zh/diagnostic)——一个域名，八秒，不用注册。

客户不按地域划分——第一版基准只是恰好从中国出海品牌里取了样。

## 从哪开始读

如果你是第一次来，按这个顺序：

1. [什么是 GEO](/zh/writing/what-is-geo) —— 搞清楚被检索、被发现、被参与这三层的差别
2. [Agent Card 是什么](/zh/writing/agent-card) —— 看一份机器可读的服务契约长什么样
3. [A2A 与 MCP 的关系](/zh/writing/a2a-vs-mcp) —— 弄清纵向的工具调用和横向的 Agent 协作不是竞争

想直接看技术实现，可以打开 [本站的 Agent Card](/zh/agent-card)，或者用命令行取一次：

```bash
curl -s https://dotwellknown.io/.well-known/agent-card.json
```
