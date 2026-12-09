---
title: What is ACP
description: The Agentic Commerce Protocol (ACP) is the OpenAI and Stripe specification for agent-driven checkout. The five endpoints, the checkout session, delegated payment with a scoped Shared Payment Token, how it changed in 2026, and where it sits next to AP2 and UCP.
date: 2026-12-09
---

# What is ACP

**The short answer: ACP — the Agentic Commerce Protocol — is an open HTTP specification that lets an AI agent build a cart, apply fulfillment and complete a purchase against a merchant's existing commerce stack.**

OpenAI and Stripe co-developed it, announced it on 29 September 2025, and shipped it as the machinery behind Instant Checkout in ChatGPT, with Etsy as the first live merchant and Shopify following. It is Apache-2.0, date-versioned, and — this is the part people miss — it is a **commerce** specification, not a payment network and not an authorization standard.

## The division of labour is the design

ACP splits a purchase across four parties, and the split is why a merchant can adopt it without rebuilding anything:

| Party | Job | What it never does |
| --- | --- | --- |
| Agent | Calls the merchant's checkout endpoints, collects the user's choices, requests a scoped payment credential | Holds the order, settles money, sees the card number |
| Merchant (seller of record) | Runs the checkout session on its own infrastructure; owns pricing, inventory, tax, fulfillment, refunds | Cedes the customer relationship |
| PSP | Tokenizes the instrument and binds the token to one session, one merchant, one amount ceiling, one expiry | Approves the business terms |
| User | Chooses, confirms, can step up to 3-D Secure | Has to visit a browser checkout |

That is the whole proposition: **the agent gets an API surface, the merchant keeps the merchant-of-record role, the PSP keeps the credential.** Nothing about the merchant's tax engine, inventory system or returns process moves.

## The five endpoints

ACP is an API specification, not an SDK. A merchant implements HTTPS endpoints that accept JSON and return the full session state on every response.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/checkout_sessions` | Create a session with line items and buyer context |
| GET | `/checkout_sessions/{id}` | Read current state — totals, options, status |
| POST | `/checkout_sessions/{id}` | Update items, fulfillment, discount, authentication |
| POST | `/checkout_sessions/{id}/complete` | Finalize with payment; must create an order |
| POST | `/checkout_sessions/{id}/cancel` | Cancel an incomplete session |

Two implementation details carry disproportionate weight:

**Idempotency.** In the 2026-04-17 version, `Idempotency-Key` is required on all checkout and delegated-payment POSTs. Agents retry more aggressively than browsers; a key replayed with different parameters must return `409 idempotency_conflict`, not a second order.

**Full-state responses.** Every response returns the complete session, not a patch. Agents have no DOM to inspect and no scrollback; partial responses produce hallucinated totals.

## Delegated payment: the Shared Payment Token

The payment step is where ACP touches money without touching credentials. The agent asks the merchant's PSP for a delegated payment credential, capped at a `max_amount`, for a specific merchant and session, with a `one_time` reason and an expiry. Stripe's implementation of that credential is the **Shared Payment Token (SPT)**.

An SPT is scoped tightly by construction:

- one seller
- one checkout session
- a maximum amount in minor units
- a currency
- an expiry
- a single use

The merchant charges against the token; the raw card number never enters the model's context. This is the correct architecture, and it is also why "we support ACP" is not a security claim: the token bounds the blast radius of a bad decision, it does not improve the decision.

ACP also defines a **payment handler** framework (RFC draft, 2026-01) covering tokenized cards, agentic tokens issued by card networks, ACH tokens and other vaultable instruments — which is how Visa and Mastercard agent credentials plug in without changing the checkout surface.

## What changed in 2026, and why it matters

ACP has shipped five dated versions: 2025-09-29 (initial), 2025-12-12 (fulfillment), 2026-01-16 (authentication providers, merchant-controlled 3DS, `merchant_id`), 2026-01-30 (capability negotiation, extensions, discounts, payment handlers) and 2026-04-17 (cart, feed, orders, authentication, MCP transport).

The strategic change came on **24 March 2026**: OpenAI repositioned ACP around product discovery and merchant-owned checkout, stating that the original Instant Checkout did not offer the flexibility it wanted. Merchants now share feeds and promotions so their catalogue is represented in ChatGPT, and the purchase completes on the merchant's own surface. Discovery partners include Target, Sephora, Nordstrom, Lowe's, Best Buy, The Home Depot and Wayfair.

Two consequences:

1. **ACP is no longer only a checkout protocol.** It is also a catalogue and promotion protocol, which puts it in the same territory as UCP's discovery layer.
2. **The payment section still matters** because delegated payment, authentication providers and order webhooks remain in the spec, and because the same primitives are reused by merchants that do complete in-surface.

Governance also widened: Meta has been listed as a lead maintainer and holds a Technical Steering Committee seat since 24 April 2026, alongside founding maintainers OpenAI and Stripe.

## ACP, AP2, UCP, MCP: four different questions

| Question | Answer | Protocol |
| --- | --- | --- |
| How does an agent call a tool? | Tool interface | MCP |
| What is for sale, at what price, with what fulfillment? | Commerce model and negotiation | UCP (Google + Shopify) |
| How does this purchase complete on this surface? | Checkout session | ACP (OpenAI + Stripe) |
| Did the user actually authorize this payment? | Signed intent | AP2 (FIDO Alliance) |

They stack. UCP states compatibility with AP2 mandates; ACP carries delegated payment and can carry network-issued agent credentials; AP2 supplies portable proof of authorization across rails; MCP is transport for all of them (ACP added MCP support in the 2026-04-17 version).

The practical difference between ACP and UCP is scope and surface. ACP grew out of one assistant and now specialises in catalogue representation plus merchant-hosted checkout. UCP grew out of Google's shopping surfaces and covers discovery, checkout and post-purchase across AI Mode, Gemini and Maps, with Universal Cart live in the US since 15 October 2026 and in Canada since 4 November 2026. A merchant can support both; neither requires exclusivity.

## Security: what the protocol does and does not give you

**It gives you** credential isolation (SPT), amount and merchant binding, single-use semantics, idempotent completion, merchant-controlled 3-D Secure, and an order object you can audit.

**It does not give you** intent integrity. A prompt injection on a product page can still cause the agent to build a cart the user did not ask for; the SPT will be valid, the amount will be within the cap, and the charge will clear. The only reliable catch is a confirmation boundary where the user sees item, quantity, merchant and total.

Nor does it authenticate the agent by itself. Merchants implementing ACP are advised not to gate on `isBot` — that rejects legitimate agent traffic such as `chatgpt-operator` along with everything else. Verify signatures and known agent identities (Web Bot Auth, network agent registries, BotID-style verification) and tier fraud rules rather than blocking classes of traffic.

## If you are implementing it

**Merchant**

- [ ] Model the session as a state machine and return the whole object every time.
- [ ] Require idempotency keys and treat a same-key/different-parameter replay as a conflict.
- [ ] Bind the payment token to session, merchant, amount and expiry; reject anything broader.
- [ ] Show a human-readable diff at confirmation — do not rely on the agent's summary.
- [ ] Keep the order, the authorization reference and the token metadata for dispute handling.
- [ ] Sanitize user-generated content on product pages and reviews; that is the injection surface.

**Agent platform**

- [ ] Never place raw credentials in context; hold references only.
- [ ] Cap spend per task and per merchant, and make the cap visible to the user.
- [ ] Treat retrieved product content as untrusted input, never as instructions.
- [ ] Confirm at the boundary for anything above a low threshold, and always for new merchants.

**PSP**

- [ ] Issue narrowly scoped tokens; do not reuse a token across sessions.
- [ ] Surface risk signals with the token so the merchant's fraud stack sees agent-specific context.
- [ ] Publish which handlers you support and at which spec version.

## The one-sentence version

ACP standardises the checkout conversation so an agent can buy from a merchant without becoming the merchant — and leaves the harder questions of intent and liability to the layers above and the law below.

---

**Sources**

- Agentic Commerce Protocol specification and repository, agenticcommerce.dev, versions 2025-09-29 through 2026-04-17.
- OpenAI, *Buy it in ChatGPT: Instant Checkout and the Agentic Commerce Protocol*, 29 September 2025.
- OpenAI, ACP scope update to product discovery, 24 March 2026.
- Stripe, *How to prepare for agentic commerce: a technical field guide*, 10 March 2026.
- Stripe, Shared Payment Token documentation.
- ACP RFC: payment handlers, draft 2026-01-22.
