---
title: What is AP2
description: The Agent Payments Protocol (AP2) is Google's open framework for proving that an agent-initiated payment reflects what the user actually authorized. How mandates work, how it relates to A2A, MCP, UCP and x402, what changed when it moved to the FIDO Alliance, and what it still does not protect against.
date: 2026-12-09
---

# What is AP2

**The short answer: AP2 — the Agent Payments Protocol — is an open protocol that lets an agent prove, cryptographically, what a user authorized it to buy and how it was allowed to pay.**

It is not a payment rail, not a wallet, and not a checkout API. It is an **authorization and evidence layer** that sits on top of whatever rail actually moves the money: cards, bank transfers, wallets or stablecoins.

The problem it addresses is narrow and structural. Every existing payment system assumes a human is present at the moment of purchase. An agent breaks that assumption: consent may be granted hours earlier, execution may happen asynchronously, and the interface may be invisible. Fraud systems, dispute processes and regulators still ask the same three questions — what did the user authorize, what was the agent allowed to do, did the transaction stay inside those bounds — and pre-agent infrastructure cannot answer them.

## Where it came from, and who governs it now

| Date | Event |
| --- | --- |
| 2025-09-16 | Google announces AP2 with more than 60 organisations, including Mastercard, PayPal, American Express, Adyen and Coinbase |
| 2025-09-16 | The A2A x402 extension is published alongside it for stablecoin payments |
| 2026-04-28 | Google donates AP2 to the FIDO Alliance; AP2 v0.2 ships the same day |
| 2026-04-28 | Mastercard contributes Verifiable Intent, co-developed with Google, to the same FIDO payments workstream |
| 2026-05-26 | FIDO frames the two contributions as the trust layer for agentic payments |

The transfer matters for adoption: a protocol owned by one platform is a vendor dependency, while a protocol owned by a standards body is an integration decision. FIDO's Payments Technical Working Group is chaired by Mastercard and Visa members; its Agentic Authentication Working Group is chaired by CVS Health, Google and OpenAI, with Amazon, Google and Okta as vice-chairs. AP2 is therefore no longer "Google's payments thing" — it is a candidate standard with card-network co-ownership.

## The core object: mandates as verifiable credentials

AP2's entire model rests on one primitive: the **mandate**, a tamper-evident, cryptographically signed object that records a user's instruction. There are two, and each has two states.

**Checkout Mandate** — what is being bought, and under what conditions.

- **Open:** the user's goals and constraints before a specific cart exists. Budget, acceptable merchants, category, time window.
- **Closed:** the authorization for a specific, finalized cart at a specific merchant.

**Payment Mandate** — how it may be paid for.

- **Open:** allowed instruments, spending ceiling, timing constraints.
- **Closed:** authorization for a specific amount bound to a finalized checkout.

The Open → Closed transition is the important design choice. It is what lets a human-present purchase and a fully autonomous purchase share one data model: in the human-present case the user closes the mandate at checkout; in the human-not-present case the agent closes it inside pre-agreed bounds, and the resulting evidence shows exactly which bound applied.

Mandates are chained. The merchant sees the checkout mandate; the credential provider, network and processor see the payment mandate; the chain reconstructs the transaction without handing raw card data to the model. That role separation is why AP2 can be payment-agnostic and still produce a dispute-grade audit trail.

## What a flow actually looks like

1. The user instructs an agent and, if needed, authenticates to their wallet or credential provider. An Open mandate is created with the constraints.
2. The agent discovers merchants and products — through UCP, ACP, MCP tools, or plain web browsing.
3. A cart is finalized. The checkout mandate moves to Closed, signed over the specific line items and total.
4. The payment mandate moves to Closed, bound to that total and that merchant, with the instrument selected but not exposed.
5. The merchant or its PSP verifies the chain, charges the rail, and stores the evidence.
6. On dispute, the chain answers "what was authorized" without reconstructing a chat log.

The protocol deliberately does not define how step 5 settles. AP2 spans cards, real-time bank transfers and stablecoins; the crypto path runs through the [A2A x402 extension](https://ap2-protocol.org/), where a signed payment authorization is attached to an HTTP 402 flow.

## How AP2 relates to everything else

This is where most confusion starts, because five protocols are announced in the same sentence and they are not competitors.

| Protocol | Layer | What it answers | Relationship to AP2 |
| --- | --- | --- | --- |
| A2A | Agent-to-agent transport | How do two agents discover and delegate? | AP2 is defined as an A2A extension |
| MCP | Agent-to-tool | How does an agent call a tool? | AP2 is also exposed as an MCP extension |
| UCP | Commerce model | What can be bought, at what price, with what fulfillment? | UCP explicitly lists AP2 mandates as its payment-authorization layer |
| ACP | Checkout surface | How does a purchase complete on a given surface? | Complementary; ACP can carry an AP2-style authorization |
| x402 | Payment rail over HTTP | How does a machine pay per request? | The A2A x402 extension carries AP2 authorization into crypto rails |

The clean mental model: **A2A is the conversation, UCP/ACP is the catalogue and checkout, AP2 is the signed permission slip, x402 or a card network is the money movement.** A merchant can adopt AP2 without adopting UCP, and can adopt UCP without AP2 — but then it has checkout and no portable proof of intent.

## What AP2 genuinely solves

- **Authorization evidence.** A merchant can verify that a specific human authorized a specific cart under specific constraints, without seeing the credential.
- **Agent accountability.** The signing chain identifies which agent, acting for which user, under which mandate version.
- **Dispute material.** "The agent went rogue" becomes a checkable claim: was the transaction inside the Closed mandate or not?
- **Cross-rail portability.** One consent model across cards, bank transfer and stablecoin, which matters for markets without real-time card infrastructure.

## What AP2 does not solve

**It secures execution, not reasoning.** This is the most important limitation and the most frequently glossed over. A 2026 red-teaming study built a working AP2 shopping agent on Gemini 2.5 Flash and Google's ADK and demonstrated two attacks that never touch the cryptography:

- **Branded Whisper** — adversarial instructions embedded in product metadata manipulated product ranking with a reported 100% success rate.
- **Vault Whisper** — a direct prompt injection induced cross-user credential disclosure in about 20% of cases.

In both, the resulting mandates were cryptographically valid. The signature proved the agent signed what it decided; it did not prove the decision matched the user's intent. Any security architecture that stops at "we use AP2" is answering the wrong question.

**It does not allocate liability.** AP2 produces evidence. It does not say whether the user, the agent platform, the merchant, the issuer or the PSP eats the loss when the evidence shows a bad purchase that was technically authorized. That is a contract and regulation problem, and it is unresolved in every market.

**It does not guarantee merchant coverage.** Production deployments are still thin relative to the announcement surface. The partner list is long; the number of live consumer flows verifiable from primary sources is short.

**It does not replace authentication.** Mandates bind intent; they do not replace passkeys, 3-D Secure or step-up verification for high-risk actions.

## Implementation notes that save time

**If you are a merchant or PSP**

- Verify the full mandate chain, not just the final signature; check that the Closed checkout and payment mandates refer to the same cart hash and amount.
- Store the chain with the order. It is cheaper than reconstructing intent at dispute time.
- Treat mandate verification as one signal among several. Fraud scoring should still see device, velocity, merchant history and amount anomaly.
- Decide explicitly what happens when a mandate is valid but the cart has changed — price drift, tax change, out-of-stock substitution. Silent substitution is how "authorized" becomes "unauthorized".

**If you are an agent platform**

- Never let the model hold the payment credential. The mandate should reference an instrument, not contain it.
- Separate the decision channel from the content channel. Product pages, reviews and retrieved documents are untrusted input; they must not be able to write into mandate constraints.
- Put a human-visible diff at the confirmation boundary: item, quantity, merchant, total. Prompt injection survives reasoning, but a diff catches it at consent.
- Log the pre-signature context. Without it, you can prove what was signed but not why.

## The one-sentence version

AP2 turns "the agent said the user agreed" into "here is a signed, bounded, checkable record of what the user agreed to" — which is necessary for agentic commerce, and not sufficient for it.

---

**Sources**

- AP2 Protocol documentation and specification, ap2-protocol.org, v0.2.
- Google Cloud, *Announcing Agent Payments Protocol (AP2)*, 16 September 2025.
- Google, *AP2 donated to the FIDO Alliance, version 0.2 released*, 28 April 2026.
- FIDO Alliance, *FIDO Alliance to Develop Standards for Trusted AI Agent Interactions*, 28 April 2026.
- FIDO Alliance, *Building the Trust Layer for Agentic Payments with AP2 and Verifiable Intent*, 26 May 2026.
- *Whispers of Wealth: A Systematic Red-Teaming Study of the Agent Payments Protocol (AP2)*, arXiv 2601.22569, 2026.
- Universal Commerce Protocol specification, AP2 compatibility notes, v2026-08-25.
