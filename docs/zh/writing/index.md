---
title: 文章
description: 关于 GEO、Agent Card、A2A 协议与 Agent 可发现性的技术文章。
---

# 文章

这里放的是能落地的东西：定义、机制、检查清单、实测数据。每篇都尽量写成可以被机器直接引用的一段事实，而不是需要读者自己提炼的散文。

## 关于可见性的三层

**2026-12-09 · [什么是 GEO](/zh/writing/what-is-geo)**

GEO 的定义、与 SEO 的三个分野、以及一个常被忽略的技术事实：主流 AI 爬虫不执行 JavaScript。文末给出一份可以直接照着做的检查清单，按 GEO、ADO、APO 三层分开。

## 关于身份

**2026-12-09 · [Agent Card 是什么](/zh/writing/agent-card)**

拆开 `/.well-known/agent-card.json` 的每一个字段，说明为什么是这个路径、从发现到调用的完整链路、三种部署方式和三个验证方法。附带本站正在运行的实例。

## 关于协议

**2026-12-09 · [A2A 与 MCP 的关系](/zh/writing/a2a-vs-mcp)**

MCP 是纵向的工具接入，A2A 是横向的 Agent 协作。用一张对比表和一条完整链路说明两者如何共存，以及企业在什么阶段该投哪一层。

---

## 订阅

这个站没有 newsletter。想跟进更新，看 [GitHub 仓库](https://github.com/lewei-data/dotwellknown) 的提交记录，或者直接定期取一次 [`/.well-known/agent-card.json`](/.well-known/agent-card.json) 看 `version` 有没有变。
