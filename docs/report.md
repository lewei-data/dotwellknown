---
title: Benchmark
description: An AI visibility benchmark in two parts — Part I measures whether 50 brands selling abroad can be read by an AI crawler at all. Part II measures whether they are mentioned in answers, once provider keys are available.
---

# AI Visibility Benchmark — Edition 01

Buyers increasingly read answers written by models trained on English corpora, while the brands being asked about are still marketed in their home language and home market. This benchmark has two parts, and they answer two different questions:

- **Part I — can a crawler read you at all?** Published. Every number below was collected on 2026-12-09 by fetching the public site as `GPTBot`, with no model API involved.
- **Part II — does an engine mention you?** Pending provider keys. Methodology and query set are public before the numbers are.

Edition 01 samples 50 brands that sell outside their home market, all of them Chinese — chosen because the gap between marketing spend and machine readability is widest there. The method itself is market-agnostic; later editions can sample other regions without changing a line of the scoring code.

## Part I — AI Readiness Index, 2026-12-09

Fifty brands selling outside their home market — all sampled from China for this edition — eight categories, one domain per brand, one pass. The score is the same six-dimension score the [diagnostic](/diagnostic) returns.

| Metric | Result |
| --- | --- |
| Attempted | 50 brands, 8 categories |
| Answered HTTP 200 | **36 of 50** |
| Mean score, all 50 | **39.7 / 100** |
| Mean score, the 36 that answered | **49.6 / 100** |
| Median, the 36 | 56 |
| Grade spread, all 50 | 0 A · 6 B · 13 C · 7 D · **24 F** |
| No body text without JavaScript | **8 of the 36** |
| `robots.txt` blocks at least one AI crawler | 7 of 50 |
| Has an Organization node in JSON-LD | 12 of 50 |
| Publishes a real `llms.txt` | 15 of 50 |
| Publishes an Agent Card | **0 of 50** |

Dimension averages across all 50: readability 53.6 · robots 69.8 · structured data 23.2 · sitemap 29.4 · `llms.txt` 30.0 · Agent Card 3.0.

Ten sites did not answer within 8 seconds from the test host. They are scored on what was observable — nothing — which is why the all-sample mean sits ten points below the answered-sample mean. Both numbers are published; neither is the "real" one.

### What the numbers say

**1. Nobody reached A.** The best score in the sample is 82 (XPeng), followed by MG and Florasis at 79, Anker at 75, Haier and Baseus at 72. The median among reachable sites is 56. For a category that spends heavily on brand and performance marketing, the machine-readable layer is close to unmanaged.

**2. The dominant failure is plumbing, not policy.** Eight of the 36 sites that answered 200 handed a non-JS crawler almost nothing: Temu, Pop Mart and AliExpress returned **zero** characters of body text; HoYoverse 9, Didi Global 35, Dreame 72, DingTalk 117, Xiaomi 169. If the HTML ships an empty shell and the copy only appears after client-side rendering, no crawler that skips JavaScript will ever see the product.

**3. Some of the largest brands block retrieval on purpose.** Midea, Hisense, Tuya, Lark (Feishu) and PingCAP disallow the full set — `GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `ClaudeBot`, `Claude-SearchBot`, `PerplexityBot`, `Google-Extended`, `CCBot`, `Bytespider`. AliExpress disallows five of them. Perfect Diary answers 402 and disallows all nine. A brand that refuses retrieval cannot be recommended, whatever its corpus footprint.

Note that policy and behaviour are different things: several of these sites still serve content to a `GPTBot` user agent even though `robots.txt` says otherwise. The policy alone is enough to keep a compliant crawler out.

**4. Structured data is the weakest layer after Agent Cards.** Only 12 of 50 publish an Organization-type node; the average structured-data score is 23.2. Without a stable `@id`, an engine has no handle to attach facts to — which is exactly why brand facts get assembled from resellers and marketplaces instead.

**5. The agent layer has not started.** Zero of 50 publish `/.well-known/agent-card.json`. This is the gap that is cheap to close now and expensive to close later, because the first movers become the reference implementations.

**6. `llms.txt` is rarer than it looks.** Fifteen of 50 serve a real one. Many sites return an HTML page with status 200 at `/llms.txt` — a soft 404. This matters because the diagnostic counts those as absent, and so should you.

### By category

| Category | Brands | Mean score |
| --- | --- | --- |
| Consumer electronics | 12 | 48.9 |
| Cloud & SaaS | 6 | 47.8 |
| Automotive | 6 | 47.2 |
| Travel & local | 3 | 44.7 |
| Smart home | 9 | 37.6 |
| Beauty & fashion | 4 | 33.8 |
| Gaming | 4 | 31.8 |
| Ecommerce & DTC | 6 | 15.7 |

Ecommerce scores lowest for two structural reasons: storefronts are client-rendered, and the largest marketplaces block AI crawlers by policy. Both are fixable, and neither is fixed by writing more copy.

### Method and limits

- One pass, 2026-12-09, from a single network vantage point. Ten sites timed out; several of them answer normally from other networks, so treat individual rows as a snapshot, not a verdict.
- The fetch uses the `GPTBot` user agent, does not execute JavaScript, and caps the body at 2 MB. `robots.txt` is read as policy, not enforced.
- Soft 404s are treated as absent: `/robots.txt` and `/llms.txt` returning an HTML page with status 200 do not count.
- Readiness is not ranking, revenue or brand strength. It is the precondition: a site that cannot be read cannot be cited, and a site that blocks retrieval cannot be recommended.
- Grade bands: A ≥ 85, B ≥ 70, C ≥ 55, D ≥ 40, F < 40.

Reproduce:

```bash
node scripts/benchmark/readiness.mjs --concurrency=6
# raw output: data/benchmark/readiness-2026-12-09.json
```

## Part II — Mention rate (pending)

The second part asks a narrower question: when a buyer asks an ordinary category question, does a brand from the sample appear in the answer at all?

| Part | Value |
| --- | --- |
| Queries | 20 commercial discovery queries, no nationality and no brand name |
| Engines | OpenAI, Perplexity, Gemini, Anthropic (Copilot has no public API) |
| Repeats | 3 per query per engine |
| Total answers | 240 per full run |

None of the queries mention a nationality, and none mention a brand name. That is the point: the test is whether a model volunteers one on a category question, not whether it can retrieve one when prompted.

Measured: mention rate, per-category rate, share of voice across the 50 brands, and the domains engines actually cite — the last one being the list you have to get onto.

```bash
node scripts/benchmark/collect.mjs --dry          # plan, no tokens spent
node scripts/benchmark/collect.mjs --engines=perplexity
```

**Status: no data yet.** Collecting requires at least one provider key. Until a run exists, this page publishes no mention numbers — a benchmark that guesses is worse than one that waits.

## Limits we will keep stating

- This measures **retrieval**, not training. Whether a model has a brand in its weights is not observable from outside, and anyone who promises otherwise is selling something.
- Answers vary by region, account, model version and time of day. Three repeats per cell is enough to see a signal, not enough to claim precision.
- A missing brand does not prove bias. It usually means the brand has no entity outside its own domain — a fixable problem, and the one this benchmark exists to locate.

## Get your own site measured

The sample is fixed at 50 for the first release and expands to 100 in the second. Before arguing about corpus, check the plumbing: the [diagnostic](/diagnostic) takes one domain and returns the same six dimensions used above.
