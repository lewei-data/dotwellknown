---
title: About
description: Who runs DotWellKnown, why it exists, and what it is built with.
---

# About

## What this site is

DotWellKnown is a working reference for "agent discoverability".

It is three things at once:

- A **content site** — writing on GEO, Agent Cards and the A2A protocol; on how to make machines understand you
- A **technical sample** — the site itself publishes an Agent Card, with path, format and fields all publicly verifiable
- A **future service entry** — eventually hosting the audit tooling and retrieval service, still at step one

## Why it exists

Visibility in the AI era is being redefined, and most organisations have not yet grasped the shape of that change.

For twenty years, "being seen" meant ranking somewhere in search results. There is now another possibility: your content is read and understood by a generative engine, then cited in a sentence when it answers a user. This channel has no leaderboard, no dashboard. The difference between doing it well and badly is simply — **you are there, or you are not**.

The more awkward part is that this channel has a non-obvious entry requirement: mainstream AI crawlers do not execute JavaScript. A site built beautifully with a modern frontend framework may look to GPTBot like a single line of `<div id="app"></div>`. Not many people know this. Quite a few have been bitten by it.

What this site tries to do is modest: explain the thing clearly, then build one minimal working sample so others have something to compare against.

## Who runs it

One person, with thirty years in low-level engineering — distributed systems, database kernels, hardware protocols. The reason for moving into this space is straightforward: **this layer sits exactly at the seam between software and hardware**, and seams are usually where information asymmetry is greatest, and therefore where opportunity is.

## Stack

This site is deliberately light:

| Part | What | Why |
| --- | --- | --- |
| Framework | VitePress | Static generation, one HTML file per article, body text readable by AI crawlers |
| Hosting | Cloudflare Pages | Static requests free and unmetered, global distribution |
| Domain | dotwellknown.io | `/.well-known/` is the A2A path; the domain is built around it |
| Content | Markdown | Plain text, versionable, processable by any tool |
| Version control | GitHub | Public repository, every change on record |

No database, no backend service, no runtime dependencies. This is not a capability gap; it is a deliberate choice — **where machine-readable stability matters most, fewer moving parts is better.**

## Languages

The site publishes in eleven locales:

简体中文 · 繁體中文 · English · 日本語 · 한국어 · Deutsch · Français · Español · Português · Русский · العربية

Full long-form articles exist in Simplified Chinese and English. 繁體中文 links to the Simplified Chinese articles; the remaining locales provide a localised landing page that routes to the English articles.

## Contact

- GitHub: [lewei-data/dotwellknown](https://github.com/lewei-data/dotwellknown)
- Issues are faster than email: [open one](https://github.com/lewei-data/dotwellknown/issues/new)
- Domain mailbox: `hello@dotwellknown.io`

## In one line

Make every agent know you.

---

The Agent Card for this site is [here](/en/agent-card).
