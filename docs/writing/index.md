---
title: Articles
description: Technical writing on GEO, Agent Cards, the A2A protocol and agent discoverability.
---

# Articles

What goes here is the practical part: definitions, mechanisms, checklists, measured data. Each piece is written to read as a fact a machine can cite directly, not as prose a reader has to distil.

## On retrieval and ranking

**2026-12-20 · [Rerank: The Silent 512-Token Wall](/writing/rerank-512-token-wall)**

A reranker is the one place where query and document meet at token level — and the one place where a truncation warning never appears. Why cross-encoders cut your passages at 512 tokens, three ways to get around it, and the three failure modes of LLM listwise reranking.

**2026-12-20 · [What Is a Rank Model? Three Taxonomies, One Funnel, and a Ceiling](/writing/what-is-a-rank-model)**

Rank model names at least five different things. Sorting them along three axes — learning signal, architecture and position in the funnel — explains why a bigger model can lose to a smaller one, why recall sets the ceiling, and where LLM rerankers pay off.

**2026-12-20 · [BM25: The Formula That Still Runs Search](/writing/bm25-lexical-search)**

BM25 turns term rarity, term-frequency saturation and document length into one score. Thirty-two years after TREC-3 it is still the default first stage of search and RAG. How the formula works, which parameters matter, and where the engineering wins really are.

## On the three layers of visibility

**2026-12-09 · [What is GEO](/writing/what-is-geo)**

The definition of GEO, three ways it differs from SEO, and one commonly overlooked technical fact: mainstream AI crawlers do not execute JavaScript. Ends with a checklist you can work through, split by ADO, APO and ATO.

## On measurement

**2026-12-13 · [GA4's Generative AI Report Is a Citation Counter](/writing/ga4-generative-ai-report)**

What the new `Generative AI` report actually counts, the seven things it cannot tell you, three ways to get its arithmetic wrong, and how to wire it into a citation index. Includes the first public benchmark across 143 sites and a runnable Search Analytics API call.

## On identity

**2026-12-09 · [What is an Agent Card](/writing/agent-card)**

Every field of `/.well-known/agent-card.json`, why that path exists, the full path from discovery to invocation, three deployment options and three verification methods. Includes the live example running on this site.

## On answers

**2026-12-09 · [What is AEO](/writing/what-is-aeo)**

AEO is the work of being the cited sentence inside a generated answer, not the ranked link below it. Covers the two histories of the term, the retrieval-to-verification pipeline that decides inclusion, the 2026 brand-visibility data, and a checklist you can run this week. Explains why `llms.txt` is not yet a lever, with crawler-log evidence.

## On protocols

**2026-12-09 · [A2A vs MCP](/writing/a2a-vs-mcp)**

MCP is vertical tool access; A2A is horizontal agent collaboration. A comparison table and a complete workflow show how they coexist, and which layer an organisation should invest in at each stage.

**2026-12-09 · [What is AP2](/writing/ap2)**

The Agent Payments Protocol turns "the agent said the user agreed" into a signed, bounded, checkable record. Mandates in their Open and Closed states, the A2A and x402 extensions, the move to the FIDO Alliance, and the 2026 red-team results that show why valid signatures do not mean valid intent.

**2026-12-09 · [What is ACP](/writing/acp)**

The OpenAI and Stripe checkout specification: four parties, five endpoints, the checkout session, and delegated payment through a Shared Payment Token scoped to one merchant, one amount, one expiry. Includes the March 2026 repositioning to product discovery and what merchants should implement first.

**2026-12-09 · [The agent payment stack](/writing/agent-payment-stack)**

Discovery, checkout, authorization, identity and settlement are five different purchases. A map of AP2, ACP, UCP, x402, Visa TAP, Mastercard Agent Pay, Amex ACE and China's APOP — with the maturity and the production evidence for each layer, and the order to implement them in.

## On payments and security

**2026-12-09 · [Agent payments and security, in practice](/writing/agent-payment-security-report)**

A dated research report on what is actually deployed in China and abroad: transaction volumes and how they are overstated, the two different control models, the Chinese self-discipline convention and the Western standards stack, threat evidence from Visa, Akamai, DataDome and Deloitte, liability gaps, and a 90-day action list. Every figure carries its date and source.

---

## Follow

There is no newsletter. To track updates, watch the [GitHub repository](https://github.com/lewei-data/dotwellknown) commit history, or periodically fetch [`/.well-known/agent-card.json`](/.well-known/agent-card.json) and check whether `version` changed.
