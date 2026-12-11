---
title: What is GEO
description: GEO (Generative Engine Optimization) is the practice of making content retrievable, understandable and citable by generative engines. This article defines GEO, contrasts it with SEO, and lays out the GEO → ADO → APO → ATO visibility stack.
date: 2026-12-09
---

# What is GEO

**GEO stands for Generative Engine Optimization.** It studies one question: when a user asks an AI for an answer rather than typing a keyword into a search box, how does your content become the thing that gets cited?

The term breaks down cleanly:

- **Generative engine** — not ten blue links, but a system that writes an answer. ChatGPT, Claude, Perplexity, Gemini, and their Chinese counterparts such as Doubao and Kimi all belong to this category.
- **Optimization** — not guessing at algorithm weights, but turning crawlability, parseability and credibility into engineering problems you can check off one by one.

A one-line definition: **GEO is the engineering practice of making a machine willing to cite you when it generates an answer.**

## Three ways GEO differs from SEO

Many people treat GEO as SEO 2.0. That analogy is half right, and the wrong half will mislead you.

**First, the reader changed.** In SEO the primary reader is a ranking algorithm: it gives you a position, and a human clicks through. In GEO the primary reader is a retrieval and generation pipeline: it reads your page, then decides whether to mention you in an answer. The human in the middle may never open your site at all.

**Second, the failure mode changed.** Bad SEO means ranking low — you can still see yourself at position 30. Bad GEO means **being absent entirely**. There is no ranking to check, no traffic report to read; you simply are not cited. This silent failure is the dangerous part, because it gives you no feedback signal.

**Third, the technical bar changed.** In the SEO era, "the site opens in a browser" was roughly enough. In the GEO era it is not, because the thing reading your page may not execute JavaScript at all.

## One technical fact you cannot skip

This is the most commonly overlooked and most damaging fact in GEO today:

**Mainstream AI crawlers do not execute JavaScript.**

A joint study by Vercel and MERJ analysed real crawler traffic and found that GPTBot downloads JavaScript files in only about **11.5%** of its requests, and ClaudeBot in about **23.84%** — and **neither executes what it downloads**. Across more than 500 million GPTBot requests, the study found zero evidence of JavaScript execution.

Which means a pure client-side-rendered (CSR) page looks like this to GPTBot, ClaudeBot and PerplexityBot:

```html
<div id="app"></div>
<script src="/assets/index-a1b2c3.js"></script>
```

Not a single word of body text. **Your content quality is irrelevant — it was never read.**

Googlebot is the exception: it has a rendering queue and runs headless Chromium. But that exception has a trap. Google-Extended, the pipeline that governs whether content may be used for Gemini, does not inherit Googlebot's rendering capability. A page can therefore rank first in Google Search and be completely absent from AI answers.

**The fix is not "optimize JavaScript" — it is changing the rendering mode.** Static generation (SSG), server-side rendering (SSR) or prerendering, so that the body text is present in the first HTML response. This is GEO's foundation, not an optional extra.

## The three-layer stack: ADO → APO → ATO

"Being visible in the AI era" is three progressive layers, and each layer has exactly one index that measures it. Discussing them together is why people keep spending effort in the wrong place.

| Layer | Full name | Core question | Measured by |
| --- | --- | --- | --- |
| ADO | AI Discovery Optimization | Can an AI **find you, fetch you, read you**? | AVI · AI Visibility Index |
| APO | AI Presence Optimization | Will an AI **take you as evidence and cite you**? | ACI · AI Citation Index |
| ATO | AI Transaction Optimization | Can an agent **close the deal without asking a human**? | ATI · AI Transaction Index |

**Layer one, ADO: solving "can it be found and read".**
This layer is content and plumbing. Can the site be crawled, is the body text in the raw HTML, does robots.txt accidentally block AI crawlers, is there a sitemap, is there an `llms.txt`, does the page have clear heading structure and factual density. Get this right and a retrieval pipeline can reach you at all.

**Layer two, APO: solving "will it be used as evidence".**
This layer is identity. Being readable is not the same as being quotable: the engine needs one stable entity to attach facts to — a `@id`, an `Organization` node, a set of `sameAs` anchors — and the facts on the page need to be specific enough to survive being lifted into an answer. Get this right and you stop being background text and start being the cited sentence.

**Layer three, ATO: solving "can it be transacted with".**
This layer is the deal. After an agent decides you are the answer, can it verify who you are, call a capability, receive a result, and pay — without a human clicking confirm. That is the Agent Card at a fixed path, a reachable A2A endpoint, idempotent task semantics and readable payment terms. Get this right and you are inside an agent's workflow rather than its reading list.

The three layers are **sequential**, not parallel. Fail ADO and the other two are moot — an engine that cannot read you cannot cite you, and one that cannot cite you will never route a transaction to you. Ace ADO and you have still not unlocked the value of the other two.

## Why now

Three reasons, all pointing at the same window.

**Crawler volume is already significant.** According to Vercel's measurements, GPTBot generated roughly 569 million requests across its network in a single month, and Claude about 370 million — together close to 20% of Googlebot's volume in the same period. This is not experimental traffic; it is a new normal taking shape.

**But most sites are not ready.** Research estimates that 35–40% of modern websites have critical content that is invisible to AI. The more direct evidence comes from news publishing: about **62%** of news sites block GPTBot in robots.txt, **69%** block ClaudeBot, and **67%** block PerplexityBot. Most of that is licensing negotiation, but the outcome is the same — voluntarily exiting the channel.

**And the supply-side bar is being redefined.** When a category has no agreed standard answer yet, whoever moves first tends to claim the right to define the term.

## A checklist you can use today

**ADO layer (do these first — lowest cost, most direct return)**

- [ ] Confirm the body text is in the raw HTML: `curl -s https://your-domain | grep -c "a key sentence"`
- [ ] Open the homepage with JavaScript disabled in your browser and check whether the content is still there
- [ ] Check robots.txt: `User-agent: *` is not followed by `Disallow: /`; GPTBot, ClaudeBot, PerplexityBot and OAI-SearchBot are not blocked by accident
- [ ] Confirm Cloudflare Bot Fight Mode is off — it will block AI crawlers along with everything else
- [ ] Every page has a unique title, description and canonical
- [ ] Submit sitemap.xml to Google Search Console and Bing Webmaster Tools
- [ ] Publish an `llms.txt`, and make sure `/llms.txt` returns text, not a status-200 HTML page

**APO layer (entity and evidence)**

- [ ] `Organization` JSON-LD with a stable `@id` that never changes
- [ ] `sameAs` points only at pages that actually exist and are under your control
- [ ] One canonical name, used identically across the site, llms.txt and every profile
- [ ] Claims carry dates and numbers, not adjectives — that is what survives being quoted

**ATO layer (only when there is something to transact)**

- [ ] Publish an A2A-compliant `/.well-known/agent-card.json`, and make every `skill` match a capability that exists
- [ ] Task endpoints are idempotent; repeated submissions cause no side effects
- [ ] An explicit auth scheme, declared in `securitySchemes`
- [ ] Failure paths return readable error codes instead of silent timeouts

## Three common misconceptions

**Misconception one: GEO means "write more keywords for AI to see".**
Generative engines do not reward keyword density. They reward clear definitions, verifiable facts and explicit structure. "We are the best solution" is worthless; "under condition X, latency for plan Y is 40% lower than Z" is not.

**Misconception two: if Google can render it, AI can see it.**
These are separate pipelines. You need the content in the raw HTML, not in the hope that some renderer will eventually get to it.

**Misconception three: focus everything on being discovered and skip being callable.**
A beautiful Agent Card with no readable site behind it is just a business card. APO's credibility and ATO's value both rest on ADO being real.

## Next

If you want to know what that "machine-readable service contract" looks like in practice, read [What is an Agent Card](/writing/agent-card). If you want to settle whether A2A and MCP are fighting over the same turf, read [A2A vs MCP](/writing/a2a-vs-mcp).

To see the real thing, open [our Agent Card](/agent-card) — this site is a minimal working sample running on Cloudflare Pages.

---

**Sources**

- Vercel × MERJ, *The rise of the AI crawler* — measured JavaScript execution behaviour across AI crawlers
- Cloudflare, *Delivering Videos with Cloudflare* and the Service-Specific Terms — CDN limits on non-HTML content
- A2A Protocol specification — Agent Card field definitions and discovery mechanism
