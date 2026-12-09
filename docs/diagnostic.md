---
title: Diagnostic
description: A free six-point diagnostic for agent readiness. It fetches your site as GPTBot, with no JavaScript execution, and scores readability, robots policy, JSON-LD, sitemap, llms.txt and Agent Card.
---

# Agent readiness diagnostic

One request, six checks, a 0–100 score. It performs exactly the fetch a crawler would: `GET` only, no JavaScript execution, GPTBot user agent, eight second timeout.

<Diagnose lang="en" />

## What it checks

| Check | What counts as a pass |
| --- | --- |
| AI-readable HTML | Body text is in the first response, at least 800 characters, with an `<h1>` |
| robots.txt for AI bots | No root `Disallow` for GPTBot, ClaudeBot, PerplexityBot, Google-Extended, CCBot and friends |
| Structured data | `application/ld+json` present, with a `Organization` node that has a stable `@id` |
| Sitemap | `/sitemap.xml` returns URLs, ideally with `lastmod` |
| llms.txt | A file exists and is non-trivial |
| Agent Card | `/.well-known/agent-card.json` parses and carries `name`, `description`, `url`, `version`, `skills` |

Weights are 30 / 20 / 20 / 10 / 5 / 15. The score is a routing device, not a grade: it tells you which layer to fix first.

## Two honest caveats

**The score is not a ranking.** It measures plumbing — whether a machine can physically read and parse you. Entity strength (does the model know who you are) is a separate problem, and no single request can measure it.

**llms.txt is weighted at 5, on purpose.** Measured crawler logs keep showing that almost no retrieval bot asks for the file. We ship one on this site anyway because it costs nothing, but it will not move your visibility.

## Get the report by email

Leave an email in the form above and the domain joins a weekly re-scan queue. The full report — all six dimensions with evidence, plus the fix list — arrives as a PDF. Every report carries a one-click unsubscribe link, and the address is used for nothing else.

This page only registers the address. Scanning, rendering and delivery run on a separate schedule, so the diagnostic above stays stateless.

## Call it directly

```bash
curl -s "https://dotwellknown.io/api/diagnose?url=example.com&lang=en" | jq .
```

The endpoint is stateless: no account, no queue, no database. It refuses private addresses and non-80/443 ports. If you need a fixed egress IP or want to run it inside your own network, the same code runs as a plain Node service — see `src/server.mjs` in the repository.
