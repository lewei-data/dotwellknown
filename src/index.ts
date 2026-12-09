/**
 * DotWellKnown — Cloudflare Worker 入口
 *
 * 静态站（VitePress）照旧由 ASSETS 提供。本文件只接管两条动态路由：
 *
 *   POST /a2a                A2A JSON-RPC 端点，x402 付费墙
 *   GET  /.well-known/x402   x402 支付要求发现
 *
 * 网络固定为 base-sepolia（测试网 USDC，无真实价值，不可兑换）。
 * 验证与结算交给外部 facilitator，Worker 自身不接触链、不持有私钥。
 */

import { diagnose } from './diagnose.mjs'

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  PAY_TO: string;
  NETWORK: string;
  PRICE_ATOMIC: string;
  ASSET_ADDRESS: string;
  FACILITATOR_URL: string;
}

const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-PAYMENT',
  'Access-Control-Expose-Headers': 'X-PAYMENT-RESPONSE',
};

/** 每次调用交付的东西：一份可直接用的自查清单。 */
const CHECKLIST = {
  version: '1.0',
  generatedBy: 'dotwellknown.io/a2a',
  network: 'base-sepolia',
  items: [
    {
      id: 'robots',
      question: 'robots.txt 是否对 GPTBot / ClaudeBot / PerplexityBot 放行？',
      check: 'curl -s https://<your-domain>/robots.txt | grep -i -E "gptbot|claudebot|perplexitybot"',
    },
    {
      id: 'llms-txt',
      question: '是否提供 /llms.txt 或 /llms-full.txt？',
      check: 'curl -sI https://<your-domain>/llms.txt',
    },
    {
      id: 'ssr',
      question: '正文是否在首屏 HTML 里，而不是靠 JS 渲染？',
      check: 'curl -s https://<your-domain>/ | wc -c   # 与浏览器里看到的字数做个量级对比',
    },
    {
      id: 'agent-card',
      question: '是否有 /.well-known/agent-card.json，且字段完整？',
      check: 'curl -s https://<your-domain>/.well-known/agent-card.json | jq .',
    },
    {
      id: 'structured-data',
      question: '关键页面是否有 JSON-LD（Organization / Article / FAQPage）？',
      check: 'curl -s https://<your-domain>/ | grep -o \'"@type":"[^"]*"\'',
    },
    {
      id: 'sitemap',
      question: 'sitemap.xml 是否可用且条目数与实际页面一致？',
      check: 'curl -s https://<your-domain>/sitemap.xml | grep -c "<loc>"',
    },
  ],
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    try {
      if (url.pathname === '/a2a' || url.pathname === '/a2a/') {
        return await handleA2A(request, env);
      }
      if (url.pathname === '/.well-known/x402' || url.pathname === '/.well-known/x402.json') {
        return await handleDiscovery(request, env);
      }
      if (url.pathname === '/api/diagnose' || url.pathname === '/api/diagnose/') {
        return await handleDiagnose(request);
      }
    } catch (err) {
      return json(
        { error: 'internal_error', message: err instanceof Error ? err.message : String(err) },
        500,
      );
    }
    // 其余全部交回静态资源，VitePress 的行为不受影响
    return env.ASSETS.fetch(request);
  },
};

/* ---------------------------------------------------------------- 发现端点 */

async function handleDiscovery(request: Request, env: Env): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const origin = new URL(request.url).origin;
  return json(
    {
      x402Version: 1,
      accepts: [buildRequirements(origin, env)],
      instructions:
        'POST the same JSON body to /a2a without an X-PAYMENT header to receive the challenge, ' +
        'then retry with X-PAYMENT = base64(JSON(paymentPayload)).',
    },
    200,
  );
}

/* -------------------------------------------------------------- 诊断端点 */

/**
 * GET /api/diagnose?url=example.com&lang=zh
 *
 * 完全无状态：没有账号、没有队列、没有数据库。一次请求出去六个子请求，
 * 把结果算完直接返回。这样它既能跑在 Worker 上，也能原样跑在一台 Node 机器上。
 */
async function handleDiagnose(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'GET' && request.method !== 'POST') {
    return json({ error: 'method_not_allowed', hint: 'GET /api/diagnose?url=example.com' }, 405);
  }

  const u = new URL(request.url);
  let target = u.searchParams.get('url') ?? '';
  if (!target && request.method === 'POST') {
    try {
      const body = (await request.json()) as { url?: string };
      target = body?.url ?? '';
    } catch {
      /* 忽略，走下面的 missing_url */
    }
  }
  const lang = u.searchParams.get('lang') === 'zh' ? 'zh' : 'en';

  if (!target) {
    return json({ error: 'missing_url', hint: 'GET /api/diagnose?url=example.com&lang=zh' }, 400);
  }

  try {
    const result = await diagnose(target, { lang });
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS },
    });
  } catch (err) {
    return json(
      { error: 'diagnose_failed', message: err instanceof Error ? err.message : String(err) },
      400,
    );
  }
}

/* -------------------------------------------------------------- A2A 端点 */

async function handleA2A(request: Request, env: Env): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'POST') {
    return json({ error: 'method_not_allowed', hint: 'A2A uses JSON-RPC 2.0 over POST' }, 405);
  }

  let rpc: any;
  try {
    rpc = await request.json();
  } catch {
    return json(rpcError(null, -32700, 'Parse error'), 400);
  }

  if (!rpc || rpc.jsonrpc !== '2.0' || typeof rpc.method !== 'string') {
    return json(rpcError(rpc?.id ?? null, -32600, 'Invalid Request'), 400);
  }

  switch (rpc.method) {
    case 'message/send':
      return await handleMessageSend(rpc, request, env);
    case 'tasks/get':
      return json({
        jsonrpc: '2.0',
        id: rpc.id,
        result: {
          kind: 'task',
          id: rpc.params?.id ?? 'unknown',
          contextId: 'dotwellknown',
          status: { state: 'completed', timestamp: new Date().toISOString() },
          artifacts: [],
          metadata: { note: 'task state is not persisted; this endpoint is stateless' },
        },
      });
    case 'agent/getCard':
    case 'agent/card':
      return json({ jsonrpc: '2.0', id: rpc.id, result: await loadAgentCard(request, env) });
    default:
      return json(rpcError(rpc.id, -32601, `Method not found: ${rpc.method}`), 200);
  }
}

async function handleMessageSend(rpc: any, request: Request, env: Env): Promise<Response> {
  const message = rpc.params?.message;
  if (!message || !Array.isArray(message.parts)) {
    return json(rpcError(rpc.id, -32602, 'params.message.parts is required'), 200);
  }

  const origin = new URL(request.url).origin;
  const requirements = buildRequirements(origin, env);
  const paymentHeader = request.headers.get('X-PAYMENT');

  /* 第一轮：没有付款凭证 —— 返回 HTTP 402 与付款要求 */
  if (!paymentHeader) {
    return json(
      {
        x402Version: 1,
        error: 'X-PAYMENT header is required',
        accepts: [requirements],
      },
      402,
    );
  }

  /* 解析凭证 */
  let paymentPayload: any;
  try {
    paymentPayload = JSON.parse(b64decode(paymentHeader));
  } catch {
    return json(rpcError(rpc.id, -32602, 'X-PAYMENT is not valid base64 JSON'), 400);
  }

  /* 验签 */
  const verify = await callFacilitator(env, 'verify', paymentPayload, requirements);
  if (!verify?.isValid) {
    return json(
      {
        ...rpcError(rpc.id, -32001, 'Payment verification failed'),
        paymentError: verify,
      },
      402,
    );
  }

  /* 结算 */
  const settlement = await callFacilitator(env, 'settle', paymentPayload, requirements);
  if (!settlement?.success) {
    return json(
      {
        ...rpcError(rpc.id, -32002, 'Payment settlement failed'),
        paymentError: settlement,
      },
      402,
    );
  }

  /* 交付：把付款凭证与结果一起写回 A2A Task */
  const text = extractText(message);
  const receipt = {
    success: true,
    transaction: settlement.transaction,
    network: settlement.network,
    payer: verify.payer ?? paymentPayload?.payload?.authorization?.from,
  };

  const result = {
    kind: 'task',
    id: `task_${crypto.randomUUID()}`,
    contextId: message.contextId ?? 'dotwellknown',
    status: {
      state: 'completed',
      timestamp: new Date().toISOString(),
      message: {
        role: 'agent',
        messageId: crypto.randomUUID(),
        parts: [
          {
            kind: 'text',
            text: 'Payment settled on ' + (settlement.network ?? env.NETWORK) + '. Checklist delivered.',
          },
        ],
      },
    },
    artifacts: [
      {
        artifactId: 'geo-readiness-checklist',
        name: 'GEO readiness checklist',
        parts: [
          {
            kind: 'data',
            data: {
              ...CHECKLIST,
              echo: text.slice(0, 500),
            },
          },
        ],
      },
      {
        artifactId: 'payment-receipt',
        name: 'payment receipt',
        parts: [{ kind: 'data', data: receipt }],
      },
    ],
    metadata: {
      'x402.payment.status': 'payment-settled',
      'x402.payment.receipts': [receipt],
    },
  };

  return new Response(JSON.stringify({ jsonrpc: '2.0', id: rpc.id, result }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'X-PAYMENT-RESPONSE': b64encode(JSON.stringify(receipt)),
      ...CORS,
    },
  });
}

/* ------------------------------------------------------------ facilitator */

async function callFacilitator(env: Env, action: 'verify' | 'settle', paymentPayload: any, requirements: any) {
  const res = await fetch(`${env.FACILITATOR_URL}/${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      x402Version: 1,
      paymentPayload,
      paymentRequirements: requirements,
    }),
  });
  const body = await res.text();
  try {
    return JSON.parse(body);
  } catch {
    return { isValid: false, success: false, invalidReason: 'facilitator_non_json', raw: body.slice(0, 200) };
  }
}

/* ---------------------------------------------------------------- helpers */

function buildRequirements(origin: string, env: Env) {
  return {
    scheme: 'exact',
    network: env.NETWORK,
    maxAmountRequired: env.PRICE_ATOMIC,
    resource: `${origin}/a2a`,
    description: 'DotWellKnown A2A channel — one call, one checklist, settled in testnet USDC',
    mimeType: 'application/json',
    payTo: env.PAY_TO,
    maxTimeoutSeconds: 300,
    asset: env.ASSET_ADDRESS,
    extra: { name: 'USDC', version: '2' },
  };
}

async function loadAgentCard(request: Request, env: Env) {
  const origin = new URL(request.url).origin;
  try {
    const res = await env.ASSETS.fetch(new Request(`${origin}/.well-known/agent-card.json`));
    if (res.ok) return await res.json();
  } catch {
    /* fall through */
  }
  return { name: 'DotWellKnown', url: origin, version: '1.0.0', skills: [] };
}

function extractText(message: any): string {
  return (message.parts ?? [])
    .filter((p: any) => p?.kind === 'text' && typeof p.text === 'string')
    .map((p: any) => p.text)
    .join('\n')
    .trim();
}

function rpcError(id: any, code: number, message: string) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } };
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS },
  });
}

function b64encode(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function b64decode(b64: string): string {
  const binary = atob(b64.trim());
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
