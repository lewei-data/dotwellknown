---
title: Reports
description: Dated reports on whether machines can find, quote and transact with a brand. Three index series — AVI, API, ATI — plus scan reports, industry analyses and private client reports.
---

# Reports

Every report published here answers one of three questions, and every number in it carries a date plus a command you can re-run. Nothing is estimated to fill a table.

| Series | Question | What it measures | Cadence |
| --- | --- | --- | --- |
| **AVI** · AI Visibility Index | Can a machine read you at all? | Fetch as `GPTBot`, no JavaScript: body text in the first response, `robots.txt` policy, sitemap, `llms.txt` | Monthly |
| **API** · AI Permission Index | Can a machine attach facts to you — and is it allowed to quote you? | Stable entity anchors in JSON-LD; whether engines actually cite the brand on a category question | Quarterly |
| **ATI** · AI Transaction Index | Can a machine verify you, call you, and pay for one call? | Agent Card at `/.well-known/agent-card.json`, A2A reachability, x402 payment terms | Quarterly |

The three are computed from one crawl, so they never contradict each other — they are three lenses on the same site, not three different scores. A site can be fully readable and still have nothing to quote; it can be quotable and still unable to take a machine's money.

## Published

| Report | Series | Date | Sample | Headline |
| --- | --- | --- | --- | --- |
| [AI Visibility Benchmark — Edition 01](/reports/avi-2026-12) | AVI | 2026-12-09 | 50 brands | Mean readiness 39.7/100; AVI 53.1, API 23.2, ATI 3.0; **0 of 50** publish an Agent Card |

## In progress

| Report | Series | Target | What it adds |
| --- | --- | --- | --- |
| API Edition 01 | API | 2027-01 | Citation measurement: 20 category queries × 4 engines × 3 repeats. Needs provider keys. |
| ATI Edition 01 | ATI | 2027-01 | A2A endpoint reachability and x402 term parsing, beyond Agent Card field validation. |
| CDN scan | SCAN | 2027-01 | Which CDN and bot-management defaults silently block AI crawlers. |

## Four kinds of report

- **Index reports** — the three series above, on a fixed sample, so editions stay comparable. The sample expands from 50 to 100 in the next wave, and earlier editions are never retro-edited; a revised number gets a new edition.
- **Scan reports** — one-off sweeps triggered by a change in the world: a CDN turning on bot protection, a crawler changing its user agent, a protocol shipping. Narrow question, wide net, published fast.
- **Industry analyses** — a category or a market read through the same measurements: why ecommerce scores lowest, what automotive does differently, which verticals have started on the agent layer.
- **Client reports** — a single brand, measured the same way, delivered privately. Published only with written permission, and only the summary; the raw per-page findings stay with the client.

## How new reports reach you

The publishing loop is run by the WellKnown agent, not by hand: it re-crawls the sample on schedule, regenerates the numbers, writes the edition, and updates the two machine-readable endpoints below in the same commit. If a run fails, the edition does not ship — there is no filler.

| Channel | What it is |
| --- | --- |
| [`/reports/feed.xml`](/reports/feed.xml) | Atom feed. Every new edition appears here first, with date, series and a one-line finding. |
| [`/reports.json`](/reports.json) | The catalog: every report, its series, sample size, dataset path and language variants. |
| [Diagnostic subscription](/diagnostic) | Weekly or monthly, per domain. This one is about *your* site, not the sample. |
| [A2A channel](/a2a-channel) | Programmatic pull, metered at 0.001 testnet USDC per call. |

Email delivery for the index editions is not open yet; the feed is the honest channel until it is.

## Method and limits, stated once

- **This measures retrieval, not training.** Whether a model holds a brand in its weights cannot be observed from outside. Anyone selling you that measurement is selling something else.
- **Snapshots, not verdicts.** One pass from one network vantage point. Sites that time out here may answer elsewhere; individual rows are a snapshot.
- **Absence is not bias.** A brand missing from an answer usually has no entity outside its own domain — which is a fixable problem, and the one these reports exist to locate.
- **Every edition is reproducible.** The dataset path is listed on the report itself, and the scoring code is in the [repository](https://github.com/lewei-data/dotwellknown).

## Get your own site measured

The [diagnostic](/diagnostic) takes one domain and returns the same six dimensions these reports aggregate. It runs in about eight seconds and needs no account.
