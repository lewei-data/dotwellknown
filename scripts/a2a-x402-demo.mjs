#!/usr/bin/env node
/**
 * DotWellKnown — A2A + x402 测试网体验脚本
 *
 * 跑之前：
 *   npm i --no-save ethers
 *   $env:PAYER_PRIVATE_KEY = "0x你的付款钱包私钥"     # PowerShell
 *
 * 不设私钥也行，脚本会临时生成一个并打印地址；
 * 去 https://faucet.circle.com 领 5 个 Base Sepolia USDC 给那个地址，再跑一次。
 *
 * 它做的事：拿 402 -> 签 EIP-3009 -> 带 X-PAYMENT 重试 -> 打印交付结果。
 */

import { Wallet, randomBytes, hexlify } from 'ethers';

const ENDPOINT = process.env.A2A_ENDPOINT ?? 'https://dotwellknown.io/a2a';
const CHAIN_ID = { 'base-sepolia': 84532, base: 8453 };

const c = {
  dim: (s) => `\x1b[2m${s}\x1b[0m`,
  cyan: (s) => `\x1b[36m${s}\x1b[0m`,
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  red: (s) => `\x1b[31m${s}\x1b[0m`,
  bold: (s) => `\x1b[1m${s}\x1b[0m`,
};

const rpcBody = {
  jsonrpc: '2.0',
  id: 1,
  method: 'message/send',
  params: {
    message: {
      role: 'user',
      messageId: crypto.randomUUID(),
      contextId: 'demo',
      parts: [{ kind: 'text', text: 'Check whether example.com is discoverable by AI agents' }],
    },
  },
};

function b64(str) {
  return Buffer.from(str, 'utf8').toString('base64');
}

async function main() {
  let wallet;
  if (process.env.PAYER_PRIVATE_KEY) {
    wallet = new Wallet(process.env.PAYER_PRIVATE_KEY);
  } else {
    wallet = Wallet.createRandom();
    console.log(c.bold('\n没有 PAYER_PRIVATE_KEY，临时生成了一个付款钱包：'));
    console.log('  地址', c.cyan(wallet.address));
    console.log('  私钥', c.dim(wallet.privateKey));
    console.log(c.dim('\n  去 https://faucet.circle.com 选 Base Sepolia，领 5 USDC 给上面的地址，'));
    console.log(c.dim('  然后带上私钥重跑：$env:PAYER_PRIVATE_KEY="' + wallet.privateKey + '"\n'));
  }

  console.log(c.bold('\n[1/3] 请求 ' + ENDPOINT + '，不带付款凭证'));
  const first = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(rpcBody),
  });

  console.log('  HTTP', first.status);
  if (first.status !== 402) {
    console.log(c.red('  期望 402，实际拿到 ' + first.status));
    console.log(await first.text());
    return;
  }

  const challenge = await first.json();
  const req = challenge.accepts?.[0];
  if (!req) {
    console.log(c.red('  402 里没有 accepts[]'));
    console.log(JSON.stringify(challenge, null, 2));
    return;
  }

  const amount = Number(req.maxAmountRequired) / 1e6;
  console.log(c.green('  收到付款要求'));
  console.log('   网络    ', req.network);
  console.log('   金额    ', amount, 'USDC');
  console.log('   收款地址', req.payTo);
  console.log('   代币    ', req.asset);

  console.log(c.bold('\n[2/3] 签名 EIP-3009 TransferWithAuthorization'));
  const chainId = CHAIN_ID[req.network];
  if (!chainId) {
    console.log(c.red('  不认识的 network: ' + req.network));
    return;
  }

  const auth = {
    from: wallet.address,
    to: req.payTo,
    value: req.maxAmountRequired,
    validAfter: '0',
    validBefore: String(Math.floor(Date.now() / 1000) + (req.maxTimeoutSeconds ?? 300)),
    nonce: hexlify(randomBytes(32)),
  };

  const domain = {
    name: req.extra?.name ?? 'USDC',
    version: req.extra?.version ?? '2',
    chainId,
    verifyingContract: req.asset,
  };
  const types = {
    TransferWithAuthorization: [
      { name: 'from', type: 'address' },
      { name: 'to', type: 'address' },
      { name: 'value', type: 'uint256' },
      { name: 'validAfter', type: 'uint256' },
      { name: 'validBefore', type: 'uint256' },
      { name: 'nonce', type: 'bytes32' },
    ],
  };

  const signature = await wallet.signTypedData(domain, types, auth);
  const payload = {
    x402Version: 1,
    scheme: req.scheme,
    network: req.network,
    payload: { signature, authorization: auth },
  };

  console.log('  签名完成', c.dim(signature.slice(0, 24) + '…'));

  console.log(c.bold('\n[3/3] 带 X-PAYMENT 重试'));
  const second = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-PAYMENT': b64(JSON.stringify(payload)),
    },
    body: JSON.stringify(rpcBody),
  });

  console.log('  HTTP', second.status);
  const receipt = second.headers.get('X-PAYMENT-RESPONSE');
  if (receipt) {
    console.log('  结算凭证', c.green(Buffer.from(receipt, 'base64').toString('utf8')));
  }

  const out = await second.json();

  if (second.status === 200 && out.result) {
    const task = out.result;
    console.log(c.green('\n  任务状态  ' + task.status?.state));
    for (const artifact of task.artifacts ?? []) {
      console.log(c.dim('  ─ artifact: ' + artifact.name));
      const dataPart = artifact.parts?.find((p) => p.kind === 'data');
      if (dataPart) {
        const preview = JSON.stringify(dataPart.data, null, 2).split('\n').slice(0, 18).join('\n');
        console.log(
          preview
            .split('\n')
            .map((l) => '    ' + l)
            .join('\n'),
        );
      }
    }
    console.log(c.bold('\n  链路跑通了。\n'));
  } else {
    console.log(c.red('\n  未完成：'));
    console.log(JSON.stringify(out, null, 2));
  }
}

main().catch((err) => {
  console.error(c.red('\n出错：' + err.message));
  process.exit(1);
});
