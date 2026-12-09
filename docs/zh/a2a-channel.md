---
title: A2A 付费通道
description: dotwellknown.io 上的 A2A + x402 测试网通道：端点、调用方式，以及已经跑通的那一笔链上凭证。
---

# A2A 付费通道

这个站点上有一条真的会收钱的 A2A 端点。

不是 mock，不是演示页。2026-12-09 06:36（UTC+8），它完成了一笔真实的链上结算：一个 agent 付了 0.001 USDC，拿回一份交付物。交易哈希在下面，可以自己去链上核对。

## 端点

| 项 | 值 |
|---|---|
| 方法 | `POST` |
| 地址 | `https://dotwellknown.io/a2a` |
| 协议 | A2A JSON-RPC 2.0，付款走 x402 |
| 计价 | 0.001 USDC / 次（不到一分钱人民币） |
| 网络 | Base Sepolia（测试网） |
| 代币合约 | `0x036CbD53842c5426634e7929541eC2318f3dCF7e` |
| 收款地址 | `0x14dbD5685255B3c8a14F077F33247D0Af01aa7a5` |
| 验签与结算 | [`https://x402.org/facilitator`](https://x402.org/facilitator) |

付款要求也可以单独取：

```bash
curl -s https://dotwellknown.io/.well-known/x402
```

## 一笔调用是三次往返

### 第一次：不带凭证，拿 402

```bash
curl -i -X POST https://dotwellknown.io/a2a \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"message/send","params":{"message":{"role":"user","messageId":"m1","parts":[{"kind":"text","text":"check example.com"}]}}}'
```

会收到 `HTTP/1.1 402 Payment Required`，正文是付款要求：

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

`maxAmountRequired` 是原子单位，6 位小数，所以 `1000` 就是 0.001 USDC。

### 第二次：在本地签一笔授权

付款方不需要持有原生代币，也不需要 approve。签名用的是 EIP-3009 的 `TransferWithAuthorization`：你签一份授权，允许收款方从你账户里划走固定金额，gas 由 facilitator 出。

签名域必须是 `name=USDC, version=2, chainId=84532, verifyingContract=代币合约`，差一个字签名就验不过。

现成的客户端在仓库里：

```bash
npm i --no-save ethers
PAYER_PRIVATE_KEY=0x你的测试钱包私钥 node scripts/a2a-x402-demo.mjs
```

Windows PowerShell：

```powershell
$env:PAYER_PRIVATE_KEY = "0x你的测试钱包私钥"
node scripts/a2a-x402-demo.mjs
```

它会跑完三步并打印结果。

### 第三次：带 X-PAYMENT 重试

把上一步的 `paymentPayload` 做 base64，放进 `X-PAYMENT` 头，请求体完全不变，重发一次。

服务端做的事：解出凭证 → 转给 facilitator 验签 → 验过就结算上链 → 结算成功才交付。

成功时返回 `HTTP 200`，响应头里带结算凭证：

```
X-PAYMENT-RESPONSE: {"success":true,"transaction":"0x88f8…","network":"base-sepolia","payer":"0x376f…"}
```

## 交付的东西

一次调用返回一个 A2A Task，`status.state = completed`，带两份 artifact：

- **GEO readiness checklist**：六项自查，覆盖 robots.txt、llms.txt、服务端渲染、Agent Card、JSON-LD、sitemap，每项都附一条可直接跑的验证命令
- **payment receipt**：这笔交易的哈希、网络、付款方

## 跑通的那一笔

| 项 | 值 |
|---|---|
| 交易哈希 | [`0x88f8474876999336dd25f0a2b0fe26e9ea4bf2e6badc243abd27006459340556`](https://sepolia.basescan.org/tx/0x88f8474876999336dd25f0a2b0fe26e9ea4bf2e6badc243abd27006459340556) |
| 区块 | 69,237,608 |
| 时间 | 2026-12-09 06:36:30（UTC+8） |
| 金额 | 0.001 USDC |
| 付款方 | `0x376f36D8D841D0Bf4367D0be9a425BbcB8Cd5536` |
| 收款方 | `0x14dbD5685255B3c8a14F077F33247D0Af01aa7a5` |
| 上链提交者 | facilitator `0xd407e409E34E0b9afb99EcCeb609bDbcD5e7f1bf` |

链上可以自己复核：收款地址余额 +1000 原子单位，付款地址 -1000。

## 边界

**这是测试网。** Base Sepolia 上的 USDC 由 Circle 水龙头免费发放，没有真实价值，不能兑换，也不构成任何形式的价款。想复现的话，去 [faucet.circle.com](https://faucet.circle.com) 选 Base Sepolia 领 20 个，够调两万次。

**固定计价，没有订阅、没有套餐、不退款。**

**不承诺可用性。** 这是一个技术验证端点，随时可能调整或关闭。它存在的意义是证明协议能跑通，不是提供一项服务。

**端点公开，会做速率限制。** 如果你要拿它做压力测试，先说一声。

## 为什么做这个

A2A 生态里，绝大多数站点只做到了第一步：放一个 `agent-card.json`，让自己"能被发现"。但被发现之后呢？没有端点能真正响应，更别说收钱。名片印好了，电话没人接。

另一边，x402 把 HTTP 402 复活成了链上微支付。Cloudflare 是 x402 Foundation 的创始成员之一，Agents SDK 里直接带着集成，一个 Worker 加几十行路由就能接上。

这里把三件事串了起来：**发现 → 付费 → 交付**。规模小到随时能关，所以敢真开。

如果你也在做 agent 相关的站点，这套东西可以照搬。端点、客户端、配置都在[仓库](https://github.com/lewei-data/dotwellknown)里，没有一行是私有的。

## 相关

- [本站的 Agent Card](/zh/agent-card) —— 这条通道在 `agent-card.json` 里用 `capabilities.extensions` 声明
- [`/.well-known/x402`](https://dotwellknown.io/.well-known/x402) —— 只取付款要求，不发任务
- [A2A 协议](https://a2a-protocol.org/) · [x402 扩展规范](https://github.com/google-agentic-commerce/a2a-x402)
