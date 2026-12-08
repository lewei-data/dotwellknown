---
title: A2A paid channel
description: The A2A + x402 testnet channel on dotwellknown.io — the endpoint, how to call it, and the on-chain receipt from the first settled call.
---

# A2A paid channel

This site runs an A2A endpoint that actually charges.

Not a mock, not a demo page. On 2026-12-09 at 06:36 (UTC+8) it settled a real on-chain payment: an agent paid 0.001 USDC and received a deliverable. The transaction hash is below — verify it yourself.

## The endpoint

| Item | Value |
|---|---|
| Method | `POST` |
| URL | `https://dotwellknown.io/a2a` |
| Protocol | A2A JSON-RPC 2.0, payment via x402 |
| Price | 0.001 USDC per call |
| Network | Base Sepolia (testnet) |
| Token contract | `0x036CbD53842c5426634e7929541eC2318f3dCF7e` |
| Recipient | `0x14dbD5685255B3c8a14F077F33247D0Af01aa7a5` |
| Verify & settle | [`https://x402.org/facilitator`](https://x402.org/facilitator) |

Payment requirements are also available standalone:

```bash
curl -s https://dotwellknown.io/.well-known/x402
```

## One call is three round-trips

### 1. Ask without credentials, get a 402

```bash
curl -i -X POST https://dotwellknown.io/a2a \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"message/send","params":{"message":{"role":"user","messageId":"m1","parts":[{"kind":"text","text":"check example.com"}]}}}'
```

You get `HTTP/1.1 402 Payment Required` with a payment challenge:

```json
{
  "x402Version": 1,
  "error": "X-PAYMENT header is required",
  "accepts": [
    {
      "scheme": "exact",
      "network": "base-sepolia",
      "maxAmountRequired": "1000",
      "resource": "https://dotwellknown.io/a2a",
      "payTo": "0x14dbD5685255B3c8a14F077F33247D0Af01aa7a5",
      "asset": "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
      "extra": { "name": "USDC", "version": "2" }
    }
  ]
}
```

`maxAmountRequired` is in atomic units, six decimals — `1000` means 0.001 USDC.

### 2. Sign an authorization locally

The payer needs no native gas token and no approve transaction. The signature is EIP-3009 `TransferWithAuthorization`: you authorize the recipient to pull a fixed amount from your account, and the facilitator pays the gas.

The signing domain must be exactly `name=USDC, version=2, chainId=84532, verifyingContract=<token>`. One character off and verification fails.

A working client ships in the repo:

```bash
npm i --no-save ethers
PAYER_PRIVATE_KEY=0x<your testnet key> node scripts/a2a-x402-demo.mjs
```

PowerShell:

```powershell
$env:PAYER_PRIVATE_KEY = "0x<your testnet key>"
node scripts/a2a-x402-demo.mjs
```

It runs all three steps and prints the result.

### 3. Retry with X-PAYMENT

Base64 the `paymentPayload` from step 2, put it in an `X-PAYMENT` header, and resend the exact same request body.

Server side: decode the credential → hand it to the facilitator → if valid, settle on-chain → deliver only after settlement succeeds.

On success you get `HTTP 200` with a settlement receipt in the response header:

```
X-PAYMENT-RESPONSE: {"success":true,"transaction":"0x88f8…","network":"base-sepolia","payer":"0x376f…"}
```

## What you get back

One A2A Task with `status.state = completed` and two artifacts:

- **GEO readiness checklist** — six checks covering robots.txt, llms.txt, server-side rendering, agent card, JSON-LD, sitemap, each with a runnable verification command
- **payment receipt** — the transaction hash, network, and payer for that call

## The settled call

| Item | Value |
|---|---|
| Transaction | [`0x88f8474876999336dd25f0a2b0fe26e9ea4bf2e6badc243abd27006459340556`](https://sepolia.basescan.org/tx/0x88f8474876999336dd25f0a2b0fe26e9ea4bf2e6badc243abd27006459340556) |
| Block | 69,237,608 |
| Time | 2026-12-09 06:36:30 (UTC+8) |
| Amount | 0.001 USDC |
| Payer | `0x376f36D8D841D0Bf4367D0be9a425BbcB8Cd5536` |
| Recipient | `0x14dbD5685255B3c8a14F077F33247D0Af01aa7a5` |
| Submitted by | facilitator `0xd407e409E34E0b9afb99EcCeb609bDbcD5e7f1bf` |

Verify on-chain: recipient balance +1000 atomic units, payer −1000.

## Limits

**This is a testnet.** USDC on Base Sepolia comes free from the Circle faucet, has no real value, is not redeemable, and constitutes no consideration of any kind. To reproduce, grab 20 from [faucet.circle.com](https://faucet.circle.com) (pick Base Sepolia) — that is twenty thousand calls.

**Fixed price. No subscription, no tiers, no refunds.**

**No availability commitment.** This is a verification endpoint, not a service. It may change or disappear at any time. Its purpose is to prove the protocol works.

**The endpoint is public and rate-limited.** If you want to load-test it, say so first.

## Why build it

Most of the A2A ecosystem stops at step one: publish an `agent-card.json` so you can be discovered. But discovered by whom, and to what end? There is no endpoint that actually answers — let alone charges. The business card is printed; nobody picks up the phone.

On the other side, x402 revives HTTP 402 as an on-chain micropayment rail. Cloudflare is a founding member of the x402 Foundation, and the Agents SDK ships with first-class integration — a Worker plus a few dozen lines of routing is enough.

This connects the three pieces: **discovery → payment → delivery**. It is small enough to switch off at any moment, which is exactly why it can be turned on.

If you run an agent-facing site, the whole thing is copyable. Endpoint, client, and config are all in the [repo](https://github.com/lewei-data/dotwellknown). Nothing here is private.

## Related

- [This site's Agent Card](/en/agent-card) — the channel is declared in `capabilities.extensions`
- [`/.well-known/x402`](https://dotwellknown.io/.well-known/x402) — payment requirements only, no task
- [A2A protocol](https://a2a-protocol.org/) · [x402 extension spec](https://github.com/google-agentic-commerce/a2a-x402)
