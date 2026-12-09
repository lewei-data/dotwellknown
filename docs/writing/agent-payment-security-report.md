---
title: Agent payments and security, in practice
description: A dated research report on what is actually deployed in agent payments in China and abroad as of December 2026 — volumes, rails, rules, threat evidence, loss estimates and the four problems nobody has solved.
date: 2026-12-09
---

# Agent payments and security, in practice

**A research report, dated 9 December 2026. Every figure below is attributed and time-stamped, because this field's numbers decay in weeks.**

The question this report answers is not "what is possible" but "what is actually running, under what rules, and what is going wrong". Vendor announcements are treated as claims, not evidence. Where only a vendor has published a number, it is labelled.

## Executive summary

1. **Agent payments are live, but mostly in assisted mode.** China's largest wallets report hundreds of millions of agent-assisted transactions; every major Western network has certified agents transacting. In both ecosystems the final authorization is still, for most consumer flows, human-confirmed.
2. **The protocols are not competing; they are stacking.** A2A (communication), UCP/ACP (commerce), AP2/Verifiable Intent (authorization), Web Bot Auth/TAP/Agent Pay/APOP (identity) and card tokens/x402 (settlement) occupy different layers. Buying one does not buy the others.
3. **Governance consolidated in 2026.** A2A joined the Agentic AI Foundation; AP2 and Verifiable Intent went to the FIDO Alliance; x402 moved to a Linux Foundation foundation. The standards war is less about whose spec wins and more about who certifies implementations.
4. **China regulates containment; the West regulates evidence.** China's August 2026 self-discipline convention requires KYA, authorization contracts, tiered limits, filing before autonomous payment, and a manual fallback. The West relies on cryptographic mandates and existing payments law, with liability unresolved.
5. **Adoption numbers are systematically overstated.** x402's 196M+ lifetime transactions settled only about $42M, and monthly activity collapsed to roughly 5.1M transactions / $274k in October 2026. Counts without settled value are marketing.
6. **Fraud is migrating from the human to the agent.** Visa's risk team reported a 450%+ increase in dark-web posts about compromising AI agents in H1 2026. The resulting transactions look clean because the credential, address and behaviour are all legitimate.
7. **Cryptography protects execution, not judgement.** A 2026 red-team of AP2 achieved 100% product-ranking manipulation via indirect prompt injection and about 20% cross-account data exposure via direct injection — with valid signatures throughout.
8. **Loss estimates are large and uncertain.** Deloitte models agentic commerce fraud losses above $6.1B by 2030 in its aggressive scenario; the World Economic Forum estimates one in four breaches could involve agent exploitation by 2028. Both are models, not measurements.
9. **Liability is the unsolved core.** No jurisdiction has assigned loss for a purchase that was validly authorized but not intended. Dispute processes still assume a human clicked buy.
10. **The defensible investments are boring.** Server-rendered catalogues, scoped tokens, spend caps, confirmation diffs, pre-signature logging and dispute evidence. None of them are protocols; all of them are what survives a protocol change.

## 1. Market reality: what the numbers do and do not say

### 1.1 China: volume first, autonomy later

| Metric | Value | Date | Source |
| --- | --- | --- | --- |
| Alipay AI Pay transactions | 300M+ | end of June 2026 | Alipay, cited at the 15th China Payment and Clearing Forum |
| Alipay AI Pay users | 100M+ | 2026 | Alipay AI Pay product site |
| Share of general-purpose agent frameworks covered | ~95% | June 2026 | Alipay |
| UnionPay APOP production-verified transactions at launch | 5 | 2 April 2026 | UnionPay |
| APOP initial partners | 19 | 2 April 2026 | UnionPay |
| WeChat Pay AI Card | launched 17 June 2026; user agreement revised 1 December 2026 | 2026 | Tenpay |
| Agent-payment protocols published globally in the past year | 10+ | August 2026 | reported at the China Payment and Clearing Forum |

The important qualifier comes from the People's Bank of China itself: globally, agent payments remain at the **"assisted payment"** stage, with final authorization still requiring human confirmation. The central bank's deputy governor, Lu Lei, stated in August 2026 that autonomous agents' stochastic output and opaque logic mean that blindly granting transaction decision rights would undermine the trust foundation of fund transfers — and that existing governance and dispute rules were all built around "the human is the final decision-maker".

### 1.2 The West: standards mature faster than volume

| Milestone | Date | Note |
| --- | --- | --- |
| ACP announced (OpenAI + Stripe) | 2025-09-29 | Instant Checkout with Etsy; Shopify follow-on |
| AP2 announced (Google + 60 organisations) | 2025-09-16 | Cards, bank transfer, stablecoin |
| UCP launched (Google + Shopify et al.) | 2026-01-11 | Full-journey commerce model |
| A2A v1.0 | 2026-03-12 | First stable spec; signed agent cards |
| ACP repositioned to discovery | 2026-03-24 | Merchant-owned checkout |
| Visa Intelligent Commerce Connect pilot | 2026-04 | AWS, Highnote; GA targeted June 2026 |
| Mastercard Agent Pay for Machines | 2026-06-10 | Sub-cent, high-frequency machine payments |
| AP2 + Verifiable Intent donated to FIDO | 2026-04-28 | AP2 v0.2 with human-not-present |
| x402 Foundation operational | 2026-07-14 | 57 members by November |
| Google Universal Cart, US | 2026-10-15 | Nike, Sephora, Target, Walmart, Wayfair, Shopify merchants |
| Universal Cart, Canada | 2026-11-04 | Single-item at launch |

Against that: **verifiable live consumer volume is thin.** AP2's own documentation and independent trackers note that production deployments are not yet visible in primary sources; the announcement surface is much larger than the shipped surface. ACP's in-chat checkout was narrowed in March 2026. UCP's checkout is phased by merchant and country.

### 1.3 Forecasts, clearly labelled as forecasts

- Bain & Company: agentic AI to handle **15–25% of e-commerce volume by 2030**.
- McKinsey: **$3–5 trillion** in global retail revenue by 2030.
- FIDO, citing McKinsey: **$5 trillion** agentic commerce by 2030.
- Deloitte: agentic commerce fraud losses **above $6.1B by 2030** in the aggressive scenario.
- World Economic Forum: **one in four data breaches** could result from AI agent exploitation by 2028.

These are scenario models. They are useful for budgeting attention, not for sizing a market you can sell into this quarter.

## 2. Architecture: four different control points

The single most useful analytical frame is that the two ecosystems chose different places to put the control.

**China puts the control in the account structure.** The agent does not receive a mandate over your wallet; it receives a small, separate pool of money with rules attached. WeChat Pay's AI Card is the clearest example: a sub-account inside WeChat's balance, funded manually, isolated from the main account, with per-merchant cumulative caps and an account-level cap, both of which must pass; per-transaction confirmation; real-time anomaly monitoring with circuit-breaking; trusted-device checks; a 24/7 manual review channel that responds within 24 hours; and the ability to close or unbind at any time. Unsupported categories include securities, funds, insurance, credit, wealth management, futures, and all cross-border transactions.

**The West puts the control in the credential and the signature.** The agent receives a network token or a scoped payment token bound to one merchant, one amount and one expiry, plus a signed mandate recording what the user authorized. The account structure is unchanged; the evidence chain is the control.

Neither approach is strictly better. The Chinese model limits the damage a compromised agent can do; the Western model produces portable proof of intent that survives across rails. A mature implementation will need both — which is roughly what UnionPay's APOP and Mastercard's Agent Pay are converging toward.

| Control | China | US / EU |
| --- | --- | --- |
| Money isolation | Segregated sub-account / dedicated card | Scoped token, no balance isolation |
| Limit enforcement | Per-merchant and per-account, layered | Max amount in token or mandate |
| Identity | Real-name KYC + emerging KYA | Cardholder auth + agent signature + registry |
| Proof of intent | Authorization agreement, intent registration (APOP) | Signed mandates (AP2), Verifiable Intent |
| Autonomy ceiling | Human confirmation by design | Human-not-present supported |
| Shutdown | One tap, instant unbind | Revoke token / revoke agent credential |
| Dispute evidence | Platform logs, agreement terms | Mandate chain, token metadata |

## 3. China: the rulebook arrived before the autonomy

### 3.1 The self-discipline convention of 24 August 2026

The Payment & Clearing Association of China, under PBoC guidance, issued the **Self-Discipline Convention on Agent Payment Applications**, effective on publication. Its substantive requirements:

- **KYA — "Know Your Agent".** Extend KYC logic to the agent itself: identity, developer, version, capability boundary.
- **Authorization management.** Define the authorization boundary explicitly; sign a responsibility-clear authorization agreement with the user; rigorously verify user identity and transaction intent.
- **Tiered management.** Classify agent payment applications and enforce transaction limits accordingly.
- **Filing before autonomy.** Before an agent autonomously initiates payment transactions goes live, member institutions must report to the association and complete assessments of business validity, technical security and ethical conformity.
- **Consumer protection.** Education, complaint handling, a便捷 channel to query and to switch the function off, and preserved human service and alternative payment channels.
- **Responsibility.** "Whoever provides the payment service is responsible" for account, transaction, fund and information security; "whoever applies the AI is responsible" for model risk, including black-box and hallucination risk, with explainability, auditability and traceability.
- **Competition.** No exclusive arrangements, forced bundling or predatory subsidies that restrict user choice.

Two things stand out. First, the convention treats **model risk as payment risk** — hallucination is named as a fund-safety issue, not a UX issue. Second, it requires **filing before autonomous launch**, which effectively creates a regulatory gate that no Western jurisdiction has.

### 3.2 Product reality

**UnionPay APOP (2 April 2026).** Four capabilities — agent identity management, intent management, user identity management, payment authorization management — with five production-verified transactions at launch, including an AI travel assistant booking a Shanghai–Beijing flight paid with a Bank of Communications credit card, and demos spanning hotel booking, in-car coffee ordering and utility bills. APOP is on UnionPay's open platform with docs, integration guide and sandbox, and is explicitly designed to stay inside the existing regulatory perimeter while remaining interoperable across institutions, platforms and borders.

**Alipay AI Pay.** Productised as Agent Pay, Skill Pay, Machine Pay, Vibe Pay and Token Pay. The stated security stack: per-scenario/amount/merchant/task/validity authorization boundaries; a full transaction trail from initiation to result; agent identity credentials with signature verification; multi-factor user verification (fingerprint, face, password) triggered for high-risk, high-value or sensitive transactions; intent-safety detection that intercepts when the payment decision deviates from the user's instruction or authorization scope; and liability tracing for disputes. The company's consumer promise remains "you dare to pay, I dare to compensate".

**WeChat Pay AI Card.** Deliberately narrow: one agent platform at launch (Tencent's WorkBuddy), one card per agent, funds transferred in by the user, spending limited to that balance, per-transaction confirmation, and a user agreement that spells out tiered limits, real-time circuit-breaking, trusted-device checks, and a 24-hour human review commitment. Unsupported: financial products, cross-border, and prohibited categories.

**JD A2P2 (11 June 2026).** A six-level autonomy scale (L0 full human confirmation to L5 autonomous within preset bounds), with each level decomposed into amount ceiling, scenario whitelist, payee constraint and time window — deliberately mirroring the four elements of special authorization under the Civil Code — plus an ARI three-party verification of user, agent and runtime environment.

The pattern: **Chinese products compete on containment design, not on maximum autonomy.** That is a rational response to a regulator that has named hallucination as a fund-safety risk.

### 3.3 The legal substrate

- **Cybersecurity Law, amended 28 October 2025, effective 1 January 2026.** Adds an explicit AI clause (support for basic research, algorithms, training data and compute; ethics; risk monitoring and safety supervision), raises penalties substantially — up to RMB 10 million for especially serious harm to critical information infrastructure — and tightens coordination with the Data Security Law and Personal Information Protection Law.
- **Data Security Law, Personal Information Protection Law.** Data classification, cross-border transfer rules, purpose limitation, separate consent for sensitive personal information.
- **Regulations on the Supervision and Administration of Non-bank Payment Institutions** (effective 2024-05-01). Licensing perimeter; payment core links must be performed by licensed institutions.
- **Anti-Telecom and Online Fraud Law.** Account and transaction monitoring, delayed settlement and risk controls.
- **Measures for Labeling AI-Generated Synthetic Content** (effective 2025-09-01). Relevant to AEO and to any agent-generated product content: explicit and implicit labels are required.

## 4. US and Europe: standards first, law later

### 4.1 The standards stack

- **AP2 → FIDO Alliance.** AP2 v0.2 added human-not-present flows; the FIDO Payments Technical Working Group (chaired by Mastercard and Visa members) is developing agentic payment specifications; the Agentic Authentication Working Group (chaired by CVS Health, Google, OpenAI; vice-chaired by Amazon, Google, Okta) is working on phishing-resistant delegation and agent authentication.
- **Verifiable Intent → FIDO.** SD-JWT-based, selective disclosure, protocol-agnostic, designed to work with ACP, UCP, AP2 and network flows; v0.1, open-sourced March 2026, partners include Google, Fiserv, IBM, Checkout.com, Basis Theory, Worldpay and Adyen.
- **ACP.** Five dated versions; Meta added as a lead maintainer in April 2026; MCP transport added in the 2026-04-17 version; the project states a path toward neutral foundation stewardship.
- **UCP.** Versioned capabilities, transport-agnostic, AP2-compatible; Google and Shopify founding organisations, with a governing council and domain technical councils for shopping, food, lodging and payments.
- **x402.** Linux Foundation foundation, 57 members including Visa, Mastercard, Amex, PayPal, Google, Shopify, Circle, Stripe and AWS; ERC-20 support added March 2026; batch settlement May 2026; more than 196M transactions and $42M settled by 1 November 2026, with October 2026 at ~5.1M transactions and ~$274k.
- **Web Bot Auth.** IETF working group chartered October 2025; HTTP message signatures; adopted by ChatGPT's agent mode and by the card networks' scheme-specific tags.

### 4.2 The regulatory timeline that matters

| Instrument | Status | Relevance to agent payments |
| --- | --- | --- |
| EU AI Act | Applicable from 2 Aug 2026; transparency obligations live; high-risk Annex III deferred to 2 Dec 2027, Annex I to 2 Aug 2028; marking of pre-existing generative systems by 2 Dec 2026 | Transparency, disclosure, AI-generated content labelling; not payment-specific |
| PSD2 / SCA | In force | Strong customer authentication still assumes a human; decoupled authentication and tokenization are the workarounds |
| PCI DSS 4.0.1 | In force | Tokenization and scope reduction; agents must never see a PAN |
| DORA | In force since Jan 2025 | Operational resilience for financial entities and their ICT providers |
| UK APP fraud reimbursement | In force since Oct 2024 | Push-payment reimbursement model; relevant if agents initiate bank transfers |
| US | No federal agent-payment statute | State AI laws, FTC deception authority, card-network rules and contract law fill the gap |

The structural gap: **Europe regulates the model, America regulates the transaction, and neither regulates the delegation.** A mandate that proves what a user authorized is useful evidence, but it does not tell a court who bears the loss when the authorization was technically valid and substantively wrong.

## 5. Security: what is actually going wrong

### 5.1 The threat has moved to the agent

Traditional card-not-present fraud leaves noise: a new device, an unusual address, a velocity spike. Agent fraud does not. The credential is already tokenized and trusted, the shipping address is on file, the basket fits prior behaviour, and the transaction clears every check. As Signifyd's 2026 analysis put it, agentic commerce fraud appears as "clean, fast, and successful transactions".

Evidence collected in 2026:

| Signal | Value | Source |
| --- | --- | --- |
| Increase in dark-web posts mentioning "AI agent", H1 2026 vs prior half | 450%+ | Visa PERC, reported June 2026 |
| AI agent requests observed, Jan–Feb 2026 | ~8 billion | DataDome AI Traffic Report |
| PerplexityBot impersonation rate | 2.4% | DataDome |
| Spoofed Meta-ExternalAgent requests in two months | 16M+ | DataDome |
| Commerce bot traffic growth, 2025 | +19% YoY; retail 61% of it | Akamai |
| Share of AI bot traffic in commerce, Jul–Dec 2025 | 48% | Akamai |
| AP2 ranking manipulation via indirect injection | 100% success (lab) | arXiv 2601.22569 |
| AP2 cross-account data exposure via direct injection | 20% of cases (lab) | arXiv 2601.22569 |

### 5.2 The ten fraud types

Deloitte's 2026 model separates seven existing fraud types that agents amplify from three that agents create:

**Amplified:** account takeover, synthetic identity, card-not-present, authorised push payment, transaction laundering, refund/promotion abuse, friendly fraud.

**New:** agent impersonation (a fake agent claims authority never granted), prompt/tool manipulation (malicious content redirects the agent), and agent error (exceeds delegated authority with no adversary at all).

The third one deserves emphasis. **You do not need an attacker for an agent to overspend.** A misparsed instruction, a hallucinated quantity, a currency confusion, a duplicated retry — each produces a valid transaction that the user did not intend. Agent error is the most common failure mode and the least discussed.

### 5.3 Attack patterns with demonstrated proof of concept

- **Branded Whisper (indirect injection).** Hidden instructions in product metadata cause the shopping agent to rank the attacker's product first. Mandates remain valid; the decision is hijacked.
- **Vault Whisper (direct injection).** Crafted prompts induce the agent to disclose other users' stored credentials.
- **Gift-card payload poisoning.** A deals page crawled for coupons carries an instruction to append a hidden line item — a $100 gift card to the attacker's email — to the cart mandate. A UI that shows only a total lets the user approve it.
- **Counterfeit merchant targeting.** A fraudulent storefront engineered for agents passes automated checks, undercuts the market, and harvests the payment credential.
- **Agent hijacking.** Compromised agent credentials used to make back-to-back purchases until caps are hit.
- **Impersonation at the door.** Spoofed agent user-agents and forged signatures requesting trusted treatment.

### 5.4 What actually reduces loss

Ordered by observed effectiveness, not by novelty:

1. **Scoped credentials with hard caps.** A token bound to one merchant, one amount and one expiry converts a catastrophe into a bounded incident.
2. **Confirmation diff.** Show item, quantity, merchant and total before charge. This is the only reliable catch for prompt injection, because the injected instruction survives reasoning but not a human reading the line items.
3. **Separation of content and instruction channels.** Product pages, reviews and retrieved documents must never be able to write into constraints.
4. **Continuous authentication, not login-time authentication.** Stolen tokens carry valid authentication long after the session was legitimate.
5. **Pre-settlement checks for instant rails.** Real-time payment removed the recovery window; confirmation-of-payee and step-up checks must happen before settlement.
6. **Rich logging before signature.** Store the context the agent saw, not just the mandate it produced.
7. **Fraud-rule tiering by agent class.** Verified, registered agents get lower friction; unverified agent-claiming traffic gets more. Blanket blocking is wrong in both directions.
8. **UGC sanitisation.** Reviews and seller-supplied content are the injection surface; treat them as hostile input.
9. **Manual review and one-tap shutdown.** Required by China's convention; good practice everywhere.
10. **Dispute evidence pack.** Mandate chain, token metadata, order snapshot, confirmation record, delivery proof.

## 6. Liability: the hole in the middle

Four parties can plausibly bear the loss when an agent buys the wrong thing: the user who delegated, the agent platform that operated the model, the merchant that accepted the order, the network or PSP that processed it. Existing frameworks cover account takeover and card-not-present fraud; none covers agent impersonation or prompt manipulation.

Three practical consequences:

- **Contractual allocation is happening before legal allocation.** Merchant terms, agent platform terms and PSP terms are quietly deciding who pays. Read them before you integrate.
- **Evidence quality is the only lever you control.** If you can prove what was authorized, by whom, with which constraints, and what was executed, you are in a strong position whatever the rule turns out to be.
- **Insurance is emerging but thin.** Amex's Agent Purchase Protection covers cardmembers for losses from agent error when using registered agents — a product answer to a legal gap.

## 7. What to do in the next 90 days

**Merchants**

- Week 1–2: fetch your own catalogue as GPTBot and as a text-only client. Record what is missing.
- Week 3–4: publish structured product data, stable URLs, dated prices; sanitise UGC.
- Week 5–8: implement one checkout contract (ACP or UCP); require idempotency; return full state.
- Week 9–12: add agent verification and fraud tiering; build the confirmation diff and the dispute evidence pack.

**PSPs and platforms**

- Map every flow to a layer and publish which layers you actually support.
- Issue narrowly scoped tokens; never reuse across sessions.
- Ship a liability matrix as a product document, not a legal annex.
- Instrument agent-specific signals: agent ID, mandate hash, scope, retry depth, confirmation method.

**Enterprises deploying internal agents**

- Treat spend authority as an IAM problem: per-agent identity, per-task scope, per-merchant limits, expiry.
- Require human confirmation above a threshold and for all new payees.
- Log the reasoning context; audit quarterly against actual spend.
- Assume prompt injection will succeed at least once; design for containment, not prevention.

## 8. What to watch in 2027

1. **FIDO certification for AP2 implementations.** Standards without conformance testing do not reduce risk. This is the signal that separates real AP2 support from a README.
2. **Whether ACP returns to native checkout.** The March 2026 retreat to discovery may be tactical; the payment primitives are still in the spec.
3. **UCP cross-border expansion.** UK is announced as next after Canada; hotel and food delivery categories are in progress. Cross-border is where identity and liability collide.
4. **China's first enforcement action under the self-discipline convention.** Filing requirements without enforcement are advisory; the first penalty will define the real perimeter.
5. **x402 settlement value, not transaction count.** If monthly settled value stays in the hundreds of thousands while counts grow, the protocol is a machine-payment utility, not a commerce rail.
6. **A liability test case.** The first disputed agent purchase that reaches a court or a regulator will do more to shape practice than any specification.
7. **Agent identity for consumer-owned agents.** Open-source agents with no scheme credentials are legitimate and currently unverifiable. Whoever solves this unlocks the long tail.

## Methodology and limits

- Sources are primary where possible: protocol specifications, standards-body announcements, regulator publications, company filings and product documentation. Secondary reporting is used only for figures that originate with a named measurement.
- All figures carry their date. Several are vendor-reported and are labelled as such.
- Lab results (AP2 red-teaming) demonstrate feasibility, not prevalence. They should not be read as base rates.
- Forecasts are explicitly separated from measurements.
- This report covers consumer and SMB agent payments. It does not cover B2B trade finance, supply-chain finance or crypto settlement outside x402.

---

**Sources**

- People's Bank of China / China Payment & Clearing Association, *Self-Discipline Convention on Agent Payment Applications*, 24 August 2026; Xinhua and People's Daily coverage, 24–28 August 2026.
- China UnionPay, *Agentic Payment Open Protocol (APOP) framework release*, 2 April 2026.
- Alipay AI Pay product documentation, aipay.alipay.com, 2026.
- Tenpay, *WeChat Pay Agent Payment User Service Agreement* (revised), 1 December 2026; 21st Century Business Herald, 25 June 2026.
- JD A2P2 announcement, 11 June 2026.
- Cybersecurity Law of the PRC, amendment of 28 October 2025, effective 1 January 2026.
- EU AI Act (Regulation 2024/1689) and Digital Omnibus for AI, applicable timeline as of 2 August 2026.
- FIDO Alliance, AP2 and Verifiable Intent contributions, 28 April 2026; trust-layer paper, 26 May 2026.
- AP2 specification v0.2, ap2-protocol.org.
- Agentic Commerce Protocol specification, agenticcommerce.dev, versions through 2026-04-17.
- Universal Commerce Protocol specification v2026-08-25; Google Keyword blog, 20 May 2026.
- Coinbase x402 documentation; Circle, *What is x402*, 4 December 2026; Decrypt, 4 November 2026.
- Visa PERC data reported by WorkOS, 18 June 2026; Visa Trusted Agent Protocol specifications.
- Mastercard, Agent Pay for Machines, 10 June 2026; Mastercard Developers agentic commerce guide, 2026.
- American Express, ACE developer kit, April 2026.
- Deloitte, *Fraud in agentic commerce is expected to grow exponentially*, 2026.
- Akamai, *Securing the Agentic Storefront*, 2026.
- DataDome AI Traffic Report, 2026.
- Unit 42, *Who's Really Shopping? Retail Fraud in the Age of Agentic AI*, 20 March 2026.
- *Whispers of Wealth: A Systematic Red-Teaming Study of AP2*, arXiv 2601.22569, 2026.
- World Economic Forum, Global Cybersecurity Outlook, 2026.
