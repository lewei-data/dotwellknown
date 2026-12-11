---
layout: home
titleTemplate: false
title: DotWellKnown — GEO audit and Agent Card hosting for AI agents

hero:
  name: DotWellKnown
  text: Make every agent know you
  tagline: Agent discoverability audit and Agent Card hosting. So that a machine, on its very first request, knows who you are, what you can do, and how to call you.
  actions:
    - theme: brand
      text: Start with GEO
      link: /writing/what-is-geo
    - theme: alt
      text: See our Agent Card
      link: /agent-card
    - theme: alt
      text: Run the diagnostic
      link: /diagnostic

features:
  - icon: 🔍
    title: GEO Audit
    details: Check whether GPTBot, ClaudeBot and PerplexityBot can actually read your site. Rendering mode, robots policy, structured data — item by item.
  - icon: 📇
    title: Agent Card Hosting
    details: Publish a service contract at <code>/.well-known/agent-card.json</code> that follows the A2A specification. It is the house number of the agent world.
  - icon: 🔗
    title: A2A Verification
    details: Verify that your Agent Card is discoverable, parseable and callable, and confirm the response time and payload format across the whole chain.
  - icon: 🧭
    title: Three-Layer Diagnosis
    details: ADO (found) → APO (cited) → ATO (closed). Find out which layer you are stuck on before spending anything.
---

## What this site is

DotWellKnown is both a working site and a reference sample.

It does three things: it breaks AI-era visibility into three measurable layers, gives a checklist for each, and then builds the smallest working version of that stack itself. The homepage, the articles, the `/.well-known/agent-card.json` — all of it is public, so you can use it as a baseline and see exactly where your own site differs.

This is not another SEO tool. SEO optimises for a ranking algorithm. What we discuss here is **an agent that decides for itself whether to call you**. The success criterion shifts from "what position do I rank" to "is the contract trustworthy, is the capability parseable, does the call succeed".

## Who this is for

Any company whose buyers now ask an AI instead of scrolling a search page.

Your buyers used to search. Now they ask. If an engine cannot read your site, it cannot cite you; if it cannot parse your contract, it will not call you. That is not a copywriting problem — it is a retrieval and contract problem, and it is measurable wherever you sell.

We measure it, fix what is fixable on your side, stand up the agent contract that lets a machine verify you without a human in the loop, and keep measuring after launch. If you cannot answer "what does an AI say about us when a buyer asks", [run the diagnostic](/diagnostic) first — one domain, eight seconds, no signup.

## Where to start

If this is your first visit, read in this order:

1. [What is GEO](/writing/what-is-geo) — understand the difference between being retrieved, discovered and participated
2. [What is an Agent Card](/writing/agent-card) — see what a machine-readable service contract actually looks like
3. [A2A vs MCP](/writing/a2a-vs-mcp) — why vertical tool access and horizontal agent collaboration are not competitors

If you want the technical artefact directly, open [our Agent Card](/agent-card), or fetch it from the command line:

```bash
curl -s https://dotwellknown.io/.well-known/agent-card.json
```

## Languages

This site is published in eleven languages. Full articles are available in **简体中文** and **English**. 繁體中文 has a fully localised landing page that links to the Simplified Chinese articles; the other seven locales provide a localised landing page that routes to the English long-form content.

| Locale | Entry |
| --- | --- |
| 简体中文 | [/zh/](/zh/) |
| 繁體中文 | [/zh-tw/](/zh-tw/) |
| English | [/](/) |
| 日本語 | [/ja/](/ja/) |
| 한국어 | [/ko/](/ko/) |
| Deutsch | [/de/](/de/) |
| Français | [/fr/](/fr/) |
| Español | [/es/](/es/) |
| Português | [/pt/](/pt/) |
| Русский | [/ru/](/ru/) |
| العربية | [/ar/](/ar/) |
