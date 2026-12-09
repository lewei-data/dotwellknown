---
title: The agent payment stack
description: AP2, ACP, UCP, x402, Visa TAP, Mastercard Agent Pay and China's APOP do not compete — they sit on different layers. A map of who owns discovery, checkout, authorization, identity and settlement, with maturity and production evidence for each.
date: 2026-12-09
---

# The agent payment stack

**The short answer: the ten protocols announced in the last eighteen months are not ten competing answers to one question. They answer five different questions, and most integration failures come from buying the wrong layer.**

If you only remember one thing: **checkout, authorization, identity and settlement are separate purchases.** A checkout protocol cannot prove intent; an authorization protocol cannot move money; a card-network program cannot catalogue your products.

## The five layers

| Layer | Question it answers | Protocols and programmes |
| --- | --- | --- |
| Discovery | What exists, what does it do, how do I reach it? | Agent Card (A2A), `/.well-known/ucp` profile, merchant feeds (ACP) |
| Commerce / checkout | What is being bought, at what price, with what fulfillment? | UCP, ACP |
| Authorization / evidence | Did the user authorize this, within which bounds? | AP2 mandates, Mastercard Verifiable Intent |
| Agent identity | Is this agent who it claims to be, acting for whom? | Web Bot Auth (IETF), Visa TAP, Mastercard Agent Pay, Amex ACE, China's APOP, KYA schemes |
| Settlement | How does value actually move? | Card rails with network tokens, bank transfer, wallet balance (Alipay, WeChat), stablecoin (x402) |

A merchant can be strong at one layer and absent at the next. That is normal. What is not normal is claiming "we support agent payments" when only the checkout layer exists.

## Layer by layer, with the 2026 state of play

### Discovery

A2A's Agent Card at `/.well-known/agent-card.json` is the horizontal discovery primitive: capability, endpoint, auth schemes, skills. UCP adds a commerce-specific profile at `/.well-known/ucp` declaring services, versioned capabilities, extensions and payment handlers. ACP adds catalogue feeds for assistants that render product results.

A2A itself reached v1.0 in March 2026 and v1.0.1 in May, and joined the Agentic AI Foundation in August 2026, with 150+ supporting organisations and production use in supply chain, financial services and — notably — Huawei's HarmonyOS, where Celia delegates tasks to in-app agents.

### Commerce and checkout

**UCP** (Google + Shopify with Etsy, Wayfair, Target, Walmart; first release 11 January 2026, current spec v2026-08-25) defines a versioned capability model: checkout sessions, identity linking via OAuth 2.0, order webhooks and payment token exchange. It is transport-agnostic — REST, MCP, A2A or embedded checkout. Google's Universal Cart went live in the US on 15 October 2026 and in Canada on 4 November 2026; the retailer remains seller of record.

**ACP** (OpenAI + Stripe, 29 September 2025) defines the checkout session and delegated payment. Since 24 March 2026 its primary ChatGPT role is product discovery with merchant-owned checkout.

The two overlap on discovery and checkout and differ on surface: UCP is Google's shopping surface and a full-journey model; ACP is the assistant-side checkout contract that now leans toward catalogue representation. Supporting both is ordinary; treating either as "the" standard is not.

### Authorization and evidence

**AP2** (announced 16 September 2025; donated to the FIDO Alliance on 28 April 2026 with v0.2) is the mandate layer: Checkout Mandate and Payment Mandate, each Open then Closed, chained and signed. **Verifiable Intent** (Mastercard with Google, open-sourced March 2026, v0.1, contributed to FIDO) is the complementary evidence format: an SD-JWT-based record linking verified consumer identity, the agent's instructions and the outcome, with selective disclosure so each party sees only its slice.

The distinction is worth stating precisely: AP2 standardises how consent and delegation are *defined and communicated*; VI standardises how that consent is *represented and verified as evidence*. They are designed to be used together.

### Agent identity

Three card networks now run certification programmes, and they converged on the same mechanism — cryptographic request signing plus a registry of certified agents:

- **Visa Trusted Agent Protocol / Intelligent Commerce.** `agent-browser-auth` and `agent-payer-auth` signature tags; Intelligent Commerce Connect launched April 2026 in pilot with AWS and Highnote, general availability targeted for June 2026; Visa forecasts millions of agent-initiated transactions by the 2026 holiday season.
- **Mastercard Agent Pay.** `Agent-pay-auth` tag, Agent User Identity object with a Mastercard ID token; live transactions in Thailand with Krungthai Card, in Latin America with Santander; **Agent Pay for Machines (AP4M)** launched 10 June 2026 for high-frequency, sub-cent, always-on machine payments, with 30+ partners including Adyen, Ant International, Cloudflare, Coinbase, OKX, Stripe and Tempo.
- **American Express ACE.** Launched April 2026, with an industry-first **Agent Purchase Protection** covering cardmembers for losses caused by agent error when using registered agents.

Underneath them: **Web Bot Auth**, chartered as an IETF working group in October 2025, with Cloudflare, Google, AWS, Akamai, Vercel and GoDaddy backing. Its HTTP message signatures are the transport-level primitive the schemes build on, and consumer-owned agents that carry no scheme credentials are expected traffic, not fraud.

**China's equivalent** is UnionPay's **APOP** framework (Agentic Payment Open Protocol), released 2 April 2026 with five production-verified transactions and 19 initial partners. APOP defines four capabilities: agent identity management, intent management (structured, bounded instructions carried and verified across parties), user identity management, and payment authorization management. It is explicitly built inside the existing regulatory perimeter, with tokenization and biometric verification, and is positioned as an interoperable layer on UnionPay's global acceptance network.

### Settlement

Four rails are in play, and they are not interchangeable:

1. **Card rails with network tokens.** The default for consumer purchases. The agent never sees a PAN; the token is merchant- and channel-scoped. Dispute rights and chargeback rules still apply.
2. **Account and wallet rails.** China's dominant model. Alipay reports 300M+ AI Pay transactions and 100M+ users by mid-2026, covering roughly 95% of general-purpose agent frameworks; WeChat Pay's **AI Card** is a segregated sub-account with its own balance, per-merchant cumulative limits, per-transaction confirmation and instant freeze.
3. **Bank transfer and account-to-account.** Growing in markets with real-time rails; push payments remove the chargeback safety net, which is exactly why pre-settlement checks matter.
4. **Stablecoin micropayments via x402.** Coinbase's HTTP 402 protocol, contributed to the Linux Foundation's x402 Foundation (announced 2 April 2026, operational 14 July 2026, 57 members including Visa, Mastercard, Google, Stripe, Shopify, AWS). It is the only rail designed for sub-cent machine-to-machine payments, and the only one where the buyer can be a fully autonomous agent with no human identity.

## The reality check on x402

x402 is the most over-read number in the field. As of 1 November 2026 it had processed more than 196 million transactions across 12 chains, settling over $42 million — but more than half of lifetime transactions came from a two-month speculative frenzy in late 2025, and October 2026 alone ran about 5.1 million transactions worth roughly $274,000. Average value per transaction is cents.

That is not a failure; it is the actual shape of machine payments: enormous counts, tiny values, and speculative noise that must be stripped out before drawing adoption conclusions. Any deck that quotes cumulative transaction count without monthly settled value is telling you something about marketing, not usage.

## China and the West diverge on the control point

The two ecosystems solve the same problem from opposite ends.

| Dimension | China | US / Europe |
| --- | --- | --- |
| Primary rail | Wallet balance and bank cards inside super-apps | Card networks with tokenization; stablecoins at the edge |
| Identity anchor | Real-name account, KYC, now KYA for agents | Cardholder authentication, device and agent signatures |
| Authorization style | Product-structured limits: segregated sub-account, per-merchant caps, per-transaction confirmation | Cryptographic mandates and network-issued agent tokens |
| Regulatory posture | Self-discipline convention under central-bank guidance; filing before autonomous payment launch | Standards bodies and existing payments law; no agent-specific regime yet |
| Autonomy level | Deliberately at "assisted payment" — final confirmation stays human | Pushing toward human-not-present, with mandates as the control |
| Liability | "Who provides the payment service is responsible", pending detailed rules | Unresolved; contracts and chargeback rules fill the gap |

The Chinese model is more conservative on autonomy and stronger on containment: money isolation, hard limits, 24/7 manual review, one-tap shutdown, and a filing requirement before an agent may initiate payments autonomously. The Western model is more ambitious on delegation and weaker on containment: cryptographic proof of what was authorized, with the loss allocation still unsettled.

Neither is finished. Both are shipping.

## What to implement, in what order

**If you sell things**

1. Be readable. None of this matters if the agent cannot parse your catalogue. Start with [AEO](/writing/what-is-aeo).
2. Publish structured product data and a stable feed. ACP and UCP both consume it.
3. Accept network tokens and verified agent traffic. Do not block agents by user-agent string.
4. Implement one checkout contract, ACP or UCP depending on which surface your buyers use. Return full session state; require idempotency.
5. Keep the authorization evidence. Mandate chain, token metadata, order, confirmation snapshot.

**If you build agents**

1. Separate untrusted content from instructions. Product pages are data.
2. Cap spend per task, per merchant, per day; show the cap.
3. Use a scoped credential, never a raw instrument.
4. Confirm at the boundary with a human-readable diff.
5. Log pre-signature context; post-hoc logs cannot explain a decision.

**If you are a PSP or a platform**

1. Decide which layer you are selling and say so plainly.
2. Support at least one identity scheme plus Web Bot Auth.
3. Publish your spec version and conformance evidence.
4. Build the dispute path before the first dispute.

## The open problems nobody has closed

- **Reasoning integrity.** Signatures cover decisions, not the reasoning that produced them. Prompt injection remains effective against every stack described above.
- **Liability.** No jurisdiction has assigned loss for a validly authorized but undesired agent purchase.
- **Consumer-owned agents.** Certified agents are covered; open-source agents carrying no scheme credentials are legitimate traffic with no identity story.
- **Cross-border.** Mandates, KYA records and dispute evidence have no mutual recognition.
- **Measurement.** Cumulative transaction counts are not adoption. Settled value, repeat usage and dispute rates are.

---

**Sources**

- AP2 Protocol, ap2-protocol.org; FIDO Alliance announcements, 28 April and 26 May 2026.
- Agentic Commerce Protocol specification, agenticcommerce.dev.
- Universal Commerce Protocol specification, ucp.dev, v2026-08-25; Google Keyword blog, 20 May 2026.
- A2A Protocol v1.0 documentation; Agentic AI Foundation, 17 August 2026.
- Coinbase, x402 documentation and ERC-20 extension announcement, 18 March 2026; Circle, *What is x402*, 4 December 2026; Decrypt, 4 November 2026.
- Mastercard, Agent Pay for Machines, 10 June 2026; Mastercard Developers agentic commerce guide.
- Visa, Trusted Agent Protocol specifications; Visa Intelligent Commerce Connect, April 2026.
- American Express, ACE developer kit, April 2026.
- China UnionPay, *智能体支付开放协议框架 (APOP)*, 2 April 2026.
- Alipay AI Pay product documentation; 21st Century Business Herald, 25 June 2026.
