/**
 * DotWellKnown — Cloudflare Worker 入口
 *
 * 静态站（VitePress）照旧由 ASSETS 提供。本文件接管以下动态路由：
 *
 *   POST /mcp                MCP Streamable HTTP 端点（diagnose_site / get_agent_card）
 *   POST /a2a                A2A JSON-RPC 端点，x402 付费墙
 *   GET  /.well-known/x402   x402 支付要求发现
 *   GET  /api/diagnose       一次性就绪度诊断
 *   POST /api/subscribe      定期报告登记
 *   GET  /api/unsubscribe    退订
 *   /api/v2/*                Edge API v2（Cloudflare 原生轻后台 PoC：D1 + KV + Workers）
 *   /agent/*                  WellKnown Agent：静态走 ASSETS（dist/agent/），API/文件/MCP/healthz 反代到 ai.boraydata.com
 *
 * 网络固定为 base-sepolia（测试网 USDC，无真实价值，不可兑换）。
 * 验证与结算交给外部 facilitator，Worker 自身不接触链、不持有私钥。
 */

import { diagnose, normalizeTarget } from './diagnose.mjs'
import { handleMcp } from './mcp.mjs'
import { handleApiV2 } from './edge-api.mjs'

/**
 * 内容协商：`Accept: text/markdown` 直接拿 Markdown，不拿 HTML。
 *
 * 为什么值得单独做一层：一个不执行 JS 的检索管线拿到 33 KB 的 HTML，
 * 要先剥导航、目录、脚本，才能碰到正文；同一页的 Markdown 通常只有几 KB，
 * 没有噪声，也没有标签边界问题。这不是「优化排名」，是少一步解析。
 *
 * 规则只有三条：只在 GET/HEAD 上生效；只认 Accept 里明确写了 text/markdown
 * 且不比 text/html 更不想要的情况；找不到对应 .md 就原样回落 HTML。
 */
function acceptsMarkdown(accept: string | null): boolean {
  if (!accept) return false
  const q = (type: string): number => {
    for (const part of accept.split(',')) {
      const [rawType, ...params] = part.trim().split(';')
      if (rawType.trim().toLowerCase() !== type) continue
      let weight = 1
      for (const p of params) {
        const [k, v] = p.split('=').map((s) => s.trim())
        if (k.toLowerCase() === 'q') weight = Number(v)
      }
      return Number.isFinite(weight) ? weight : 1
    }
    return 0
  }
  const md = q('text/markdown')
  if (md <= 0) return false
  return md >= q('text/html')
}

/** `/a/b` → `/a/b.md`；`/a/` 与 `/a` 都先试 `/a/index.md`，再试 `/a.md` */
function markdownCandidates(pathname: string): string[] {
  if (pathname.endsWith('/')) return [`${pathname}index.md`]
  const last = pathname.slice(pathname.lastIndexOf('/') + 1)
  if (last.includes('.')) return []
  return [`${pathname}/index.md`, `${pathname}.md`]
}

async function serveMarkdown(request: Request, env: Env, url: URL): Promise<Response | null> {
  for (const candidate of markdownCandidates(url.pathname)) {
    const probe = new URL(candidate, url)
    const res = await env.ASSETS.fetch(new Request(probe.toString(), request))
    if (!res.ok) continue
    return new Response(res.body, {
      status: 200,
      headers: {
        'content-type': 'text/markdown; charset=utf-8',
        'vary': 'Accept',
        'cache-control': 'no-store',
        'x-content-negotiated': 'markdown'
      }
    })
  }
  return null
}

interface D1Result {
  success: boolean;
  meta?: { changes?: number };
}

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  /* 订阅登记表。绑定缺省时接口仍可访问，只是返回 storage_not_configured。 */
  DB?: {
    prepare(sql: string): {
      bind(...values: unknown[]): {
        run(): Promise<D1Result>;
        first<T = unknown>(): Promise<T | null>;
      };
    };
  };
  /* Edge API v2：D1 wellknown-edge（leads / diagnose_cache / catalog） */
  EDGE_DB?: unknown;
  EDGE_RATE_LIMIT?: unknown;
  EDGE_ADMIN_TOKEN?: string;
  PAY_TO: string;
  NETWORK: string;
  PRICE_ATOMIC: string;
  ASSET_ADDRESS: string;
  FACILITATOR_URL: string;
  /* 形态 A：Workers VPC service binding（指向家里隧道的 WellKnown 网关）。缺省时保持旧行为。 */
  AGENT_VPC?: {
    fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
  };
  AGENT_PROXY?: string;
  AGENT_VPC_WS?: string;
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
      // Edge API v2（Cloudflare 原生轻后台 PoC）：/api/v2/*
      if (url.pathname === '/api/v2' || url.pathname.startsWith('/api/v2/')) {
        const res = await handleApiV2(request, env, url);
        if (res) return res;
      }
      // WellKnown Agent：静态资源来自 ASSETS（构建时由 scripts/sync-agent-dist.mjs 拷进 dist/agent/），
      // /agent/api、/agent/files、/agent/r、/agent/mcp、/agent/healthz 透传到 ai.boraydata.com。
      if (url.pathname === '/agent' || url.pathname.startsWith('/agent/')) {
        return await handleAgent(request, env, url);
      }
      // Agent 文档站（dist/agent/docs）在构建时以 /docs/ 为资源前缀（与 ai.boraydata.com/docs/ 对齐）。
      // dotwellknown.io 没有独立的 /docs/，把它映射到 /agent/docs/，文档页的样式与脚本才能加载。
      if (url.pathname === '/docs' || url.pathname.startsWith('/docs/')) {
        const mapped = new URL(`/agent${url.pathname}${url.search}`, url.origin);
        const res = await env.ASSETS.fetch(new Request(mapped.toString(), request));
        if (res.ok) return res;
        // ASSETS 缺 /agent/docs 产物时回落源站（静态内容固定走 origin，不走 VPC 网关）
        try {
          return await proxyAgent(request, env, mapped, true);
        } catch {
          /* 继续走后续路由 */
        }
      }
      if (url.pathname === '/mcp' || url.pathname === '/mcp/') {
        return await handleMcp(request, env);
      }
      if (url.pathname === '/a2a' || url.pathname === '/a2a/') {
        return await handleA2A(request, env);
      }
      if (url.pathname === '/.well-known/x402' || url.pathname === '/.well-known/x402.json') {
        return await handleDiscovery(request, env);
      }
      if (url.pathname === '/api/diagnose' || url.pathname === '/api/diagnose/') {
        return await handleDiagnose(request);
      }
      if (url.pathname === '/api/subscribe' || url.pathname === '/api/subscribe/') {
        return await handleSubscribe(request, env);
      }
      if (url.pathname === '/api/unsubscribe' || url.pathname === '/api/unsubscribe/') {
        return await handleUnsubscribe(request, env);
      }
      // 单一报告页改为多报告体系：旧地址 301 到对应版次，避免同一内容挂两个 URL。
      // 301 而不是 302：旧地址已在 IndexNow 提交过，要让收录权重整体搬过去。
      if (url.pathname === '/report' || url.pathname === '/report/') {
        return Response.redirect(`${url.origin}/reports/avi-2026-12`, 301);
      }
      if (url.pathname === '/zh/report' || url.pathname === '/zh/report/') {
        return Response.redirect(`${url.origin}/zh/reports/avi-2026-12`, 301);
      }
      // 机器优先：请求头要 Markdown 就发 Markdown，不要就照旧发 HTML
      if (
        (request.method === 'GET' || request.method === 'HEAD') &&
        acceptsMarkdown(request.headers.get('Accept'))
      ) {
        const md = await serveMarkdown(request, env, url);
        if (md) return md;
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

/* ------------------------------------------------------- WellKnown Agent (/agent) */

/**
 * WellKnown Agent（原 https://ai.boraydata.com/agent/）同源挂到 dotwellknown.io/agent/。
 *
 * - 静态：Vue SPA 构建产物 + 文档站，构建时由 scripts/sync-agent-dist.mjs 拷进 dist/agent/，由 ASSETS 直接发；
 * - 动态：/agent/api/*、/agent/files、/agent/r/*、/agent/mcp/*、/agent/healthz 原路径透传到
 *   https://ai.boraydata.com（208 nginx → 206 Go 后端 / server.py），流式转发不缓冲（SSE / 上传都可用）；
 * - 语言：?lang=xx 写 localStorage.locale 再 replace 到去掉参数的同一路径（server.py login_page 的等价物）；
 * - 发现文件：/agent/.well-known/agent-card.json、/agent/llms.txt 等直接用 /agent/ 下的同名文件应答。
 */

const AGENT_UPSTREAM = 'https://ai.boraydata.com';
/* 形态 A：VPC service 的私有 origin（host 与 VPC service 的 --hostname 一致） */
const AGENT_VPC_ORIGIN = 'http://wk-agent.home.internal';
const AGENT_LOCALE_KEY = 'locale';
const AGENT_LOCALES = [
  'zh-CN', 'zh-TW', 'en-US', 'ru-RU', 'ko-KR', 'ja-JP', 'fr-FR', 'de-DE', 'es-ES', 'pt-BR', 'ar-SA',
];
const AGENT_LANG_PARAMS = ['lang', 'language', 'locale'];

/** 与 wellknown-agent/server.py 的 normalize_locale 保持一致 */
function normalizeAgentLocale(raw: string): string | null {
  const value = raw.trim().replace(/_/g, '-');
  if (!value) return null;
  if (AGENT_LOCALES.includes(value)) return value;
  const low = value.toLowerCase();
  if (['zh-tw', 'zh-hk', 'zh-mo'].includes(low) || low.startsWith('zh-hant')) return 'zh-TW';
  if (low.startsWith('zh')) return 'zh-CN';
  if (low.startsWith('en')) return 'en-US';
  if (low.startsWith('ru')) return 'ru-RU';
  if (low.startsWith('ko')) return 'ko-KR';
  if (low.startsWith('ja')) return 'ja-JP';
  if (low.startsWith('fr')) return 'fr-FR';
  if (low.startsWith('de')) return 'de-DE';
  if (low.startsWith('es')) return 'es-ES';
  if (low.startsWith('pt')) return 'pt-BR';
  if (low.startsWith('ar')) return 'ar-SA';
  return null;
}

/** 支持 lang / language / locale 三种键名，键名不区分大小写 */
function resolveAgentLocale(params: URLSearchParams): string | null {
  const lowered = new Map<string, string>();
  for (const [k, v] of params) {
    const key = k.toLowerCase();
    if (!lowered.has(key)) lowered.set(key, v);
  }
  for (const key of AGENT_LANG_PARAMS) {
    const raw = lowered.get(key);
    if (!raw) continue;
    const locale = normalizeAgentLocale(raw);
    if (locale) return locale;
  }
  return null;
}

function stripAgentLangParams(params: URLSearchParams): string {
  const rest = new URLSearchParams();
  for (const [k, v] of params) {
    if (!AGENT_LANG_PARAMS.includes(k.toLowerCase())) rest.append(k, v);
  }
  return rest.toString();
}

function jsStringLiteral(value: string): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 同源写入 locale 偏好后打开目标路径（对应 server.py 的 login_page） */
function agentLocalePage(locale: string, target: string): Response {
  const html = `<!doctype html>
<html lang="${escapeHtml(locale)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>正在打开页面…</title>
</head>
<body>
<p>正在以 <strong>${escapeHtml(locale)}</strong> 打开页面…</p>
<p><a href="${escapeHtml(target)}">如果没有自动跳转，请点击这里</a></p>
<script>
try { localStorage.setItem(${jsStringLiteral(AGENT_LOCALE_KEY)}, ${jsStringLiteral(locale)}); } catch (e) {}
location.replace(${jsStringLiteral(target)});
</script>
</body>
</html>`;
  return new Response(html, {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', vary: 'Accept' },
  });
}

/** Worker 不处理、必须落到 ai.boraydata.com 的路径（与 208 网关的 location 规则对齐） */
function isAgentProxyPath(pathname: string): boolean {
  return (
    pathname === '/agent/api' || pathname.startsWith('/agent/api/') ||
    pathname === '/agent/files' || pathname.startsWith('/agent/files/') ||
    pathname === '/agent/r' || pathname.startsWith('/agent/r/') ||
    pathname === '/agent/mcp' || pathname.startsWith('/agent/mcp/') ||
    pathname === '/agent/healthz'
  );
}

/** 发现文件：对外路径 → dist/agent/ 下的实际文件与 Content-Type */
const AGENT_DISCOVERY: Record<string, { file: string; type: string }> = {
  '/agent/.well-known/agent-card.json': { file: '/agent/agent-card.json', type: 'application/json; charset=utf-8' },
  '/agent/.well-known/agent.json': { file: '/agent/agent-card.json', type: 'application/json; charset=utf-8' },
  '/agent/agent-card.json': { file: '/agent/agent-card.json', type: 'application/json; charset=utf-8' },
  '/agent/.well-known/llms.txt': { file: '/agent/llms.txt', type: 'text/plain; charset=utf-8' },
  '/agent/llms.txt': { file: '/agent/llms.txt', type: 'text/plain; charset=utf-8' },
  '/agent/robots.txt': { file: '/agent/robots.txt', type: 'text/plain; charset=utf-8' },
  '/agent/sitemap.xml': { file: '/agent/sitemap.xml', type: 'application/xml; charset=utf-8' },
};

async function handleAgent(request: Request, env: Env, url: URL): Promise<Response> {
  const p = url.pathname;

  // /agent → /agent/，必须保留 query（否则 ?lang= 丢失）
  if (p === '/agent') {
    return Response.redirect(`${url.origin}/agent/${url.search}`, 301);
  }

  // 0) 带版本前缀的静态资源：/agent/r20261230/assets/* → ASSETS 的 /agent/assets/* 等
  if (p.startsWith(AGENT_ASSET_PREFIX)) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return json({ ok: false, error: 'method_not_allowed' }, 405);
    }
    const rest = p.slice(AGENT_ASSET_PREFIX.length);
    if (!rest || rest.includes('..')) return json({ ok: false, error: 'not_found' }, 404);
    const assetUrl = new URL(`/agent/${rest}${url.search}`, url);
    let res = await env.ASSETS.fetch(new Request(assetUrl.toString(), request));
    // 静态资源刚发布时个别边缘节点可能短暂 404，重试一次
    if (!res.ok) {
      await new Promise((r) => setTimeout(r, 150));
      res = await env.ASSETS.fetch(new Request(assetUrl.toString(), request));
    }
    if (res.ok) {
      const ct = res.headers.get('content-type') || '';
      return ct.includes('text/html') ? await respondAgentHtml(res, request) : res;
    }
    // 禁止边缘/浏览器缓存 404（此前负缓存导致部分用户长时间白屏）
    return new Response(JSON.stringify({ ok: false, error: 'not_found', path: p }), {
      status: 404,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'cdn-cache-control': 'no-store',
        'cloudflare-cdn-cache-control': 'no-store',
      },
    });
  }

  // 1) 后端 API / 文件 / MCP / 健康检查：原路径原 method 流式透传
  if (isAgentProxyPath(p)) {
    return await proxyAgent(request, env, url);
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return json({ ok: false, error: 'method_not_allowed' }, 405);
  }

  // 2) 发现文件
  const discovery = AGENT_DISCOVERY[p];
  if (discovery) {
    const res = await env.ASSETS.fetch(new Request(new URL(discovery.file, url).toString()));
    if (res.ok) {
      return new Response(request.method === 'HEAD' ? null : res.body, {
        status: 200,
        headers: {
          'content-type': discovery.type,
          'cache-control': 'no-cache',
          'access-control-allow-origin': '*',
        },
      });
    }
    // 静态资源缺失（例如仓库连了 Workers Builds 自动部署，构建机没有 wellknown-agent 产物）：
    // 回落源站同路径，保证 /agent/* 始终可用。固定走 origin：VPC 网关只承接后端 API 路径，不提供静态发现文件。
    return await proxyAgent(request, env, url, true);
  }

  const accept = request.headers.get('Accept') || '';
  const wantsHtml = accept.toLowerCase().includes('text/html');
  const lastSegment = p.replace(/\/+$/, '').split('/').pop() ?? '';

  // 3) ?lang= 写同源 localStorage 后回到同一路径（只处理无扩展名的页面路径）
  if (wantsHtml && !lastSegment.includes('.')) {
    const locale = resolveAgentLocale(url.searchParams);
    if (locale) {
      const qs = stripAgentLangParams(url.searchParams);
      return agentLocalePage(locale, p + (qs ? `?${qs}` : ''));
    }
  }

  // 4) 根路径：Accept 不含 text/html 时回服务索引 JSON（对应 server.py 的 INDEX）
  if (p === '/agent/' && !wantsHtml) {
    return json({
      service: 'wellknown-agent',
      status: 'live',
      subject: 'WellKnown',
      public_base: 'https://dotwellknown.io/agent',
      upstream_entry: 'https://ai.boraydata.com/agent/',
      documents: {
        '/agent/.well-known/agent-card.json': 'agent-card.json',
        '/agent/llms.txt': 'llms.txt',
        '/agent/robots.txt': 'robots.txt',
        '/agent/sitemap.xml': 'sitemap.xml',
      },
      health: '/agent/healthz',
    });
  }

  // 5) 静态文件（/agent/index.html、/agent/assets/*、/agent/docs/*、/agent/config.js 等）
  const assetRes = await env.ASSETS.fetch(request);
  if (assetRes.ok) {
    const ct = assetRes.headers.get('content-type') || '';
    return ct.includes('text/html') ? await respondAgentHtml(assetRes, request) : assetRes;
  }

  // 5b) ASSETS 的 html_handling=auto-trailing-slash 对显式 /agent/index.html 可能返回重定向/404，
  // 直接改取目录入口 /agent/，否则会回落到源站旧构建，出现 index 与 assets 版本不一致。
  if (p === '/agent/index.html') {
    const dirRes = await env.ASSETS.fetch(new Request(new URL('/agent/', url).toString()));
    if (dirRes.ok) return await respondAgentHtml(dirRes, request);
  }

  // 6) SPA fallback：无扩展名的前端路由统一回 /agent/index.html
  if (!lastSegment.includes('.')) {
    const indexRes = await env.ASSETS.fetch(new Request(new URL('/agent/', url).toString()));
    if (indexRes.ok) return await respondAgentHtml(indexRes, request);
  }

  // 7) 兜底：ASSETS 里没有 /agent 静态产物时，回落源站同路径（保证路由不 404）。
  // 典型场景：仓库启用了 Workers Builds，推送后构建机重新部署，但没有 wellknown-agent 构建产物。
  try {
    // 固定走 origin（ai.boraydata.com/nginx）：VPC 网关只承接后端 API 路径（/agent/api、healthz 等），
    // 静态页面与资源（/agent/、config.js、assets/*）需要由源站 nginx 提供，不能走 VPC。
    const proxied = await proxyAgent(request, env, url, true);
    if (proxied.status >= 400) {
      // 历史故障：源站缺新哈希资源返回 404，被边缘/浏览器按 4 小时缓存，恢复部署后仍持续 404。
      // 对 /agent 的兜底错误响应一律 no-store，禁止负缓存。
      const headers = new Headers(proxied.headers);
      headers.set('cache-control', 'no-store');
      headers.set('cdn-cache-control', 'no-store');
      headers.set('cloudflare-cdn-cache-control', 'no-store');
      return new Response(proxied.body, { status: proxied.status, statusText: proxied.statusText, headers });
    }
    return proxied;
  } catch {
    return json({ ok: false, error: 'not found', path: p }, 404);
  }
}

/**
 * 静态资源路径版本前缀：对外用 /agent/r20261230/<原 /agent/ 下的路径>，
 * Worker 内部再映射回 ASSETS 里真实的 /agent/<路径>。
 * 目的：旧 /agent/assets/* 等 URL 可能在部分边缘节点/浏览器留下过 404 负缓存，
 * 换一个从没被请求过的路径前缀可确保缓存未命中；JS 模块的相对 import 也会自动落在新前缀下。
 */
const AGENT_ASSET_BASE = '/agent/r20261230b';
const AGENT_ASSET_PREFIX = `${AGENT_ASSET_BASE}/`;

/** 把 HTML 里入口静态资源的 /agent/ 前缀改写到带版本的路径（只改 src/href，不动接口与导航链接） */
function withAgentAssetVersion(html: string): string {
  return html.replace(
    /(\s(?:src|href)=")\/agent\/(assets\/|config\.js|wx-theme\.(?:js|css)|tdesign-icons\/|favicon\.ico)/g,
    (_m, attr: string, rest: string) => `${attr}${AGENT_ASSET_BASE}/${rest}`,
  );
}

/** Agent HTML 统一 no-store（禁止边缘/浏览器缓存旧 index），并给入口资源加版本参数 */
async function respondAgentHtml(res: Response, request: Request): Promise<Response> {
  const headers = new Headers(res.headers);
  headers.set('content-type', 'text/html; charset=utf-8');
  headers.set('cache-control', 'no-store');
  headers.set('cdn-cache-control', 'no-store');
  headers.set('cloudflare-cdn-cache-control', 'no-store');
  headers.delete('content-length');
  headers.delete('content-encoding');
  headers.delete('etag');
  if (request.method === 'HEAD') {
    return new Response(null, { status: res.status, statusText: res.statusText, headers });
  }
  const html = withAgentAssetVersion(await res.text());
  return new Response(html, { status: res.status, statusText: res.statusText, headers });
}

/**
 * 透传到 ai.boraydata.com：请求体与响应体都不整包缓冲（Worker 内存 128 MB，上传/SSE 必须流式）。
 * - WebSocket 升级请求（沙箱终端/桌面）直接返回上游 101 响应；
 * - Location 里的上游绝对地址改回同源相对路径；
 * - Set-Cookie 去掉 Domain 属性（域是 dotwellknown.io，ai.boraydata.com 的 Domain 会被浏览器拒绝）。
 */
async function proxyAgent(request: Request, env: Env, url: URL, forceOrigin = false): Promise<Response> {
  const useVpc = !forceOrigin && Boolean(env.AGENT_VPC) && (env.AGENT_PROXY ?? 'vpc') !== 'origin';
  const pathAndQuery = url.pathname + url.search;
  const target = useVpc
    ? new URL(pathAndQuery, AGENT_VPC_ORIGIN).toString()
    : new URL(pathAndQuery, AGENT_UPSTREAM).toString();
  const headers = new Headers(request.headers);
  headers.delete('host');
  headers.delete('connection');
  headers.delete('content-length');
  headers.delete('accept-encoding');

  const upgrade = request.headers.get('Upgrade');
  if (upgrade && upgrade.toLowerCase() === 'websocket') {
    // Workers VPC (beta) 对 WebSocket Upgrade 的支持未验证：默认仍走旧上游；设 vars.AGENT_VPC_WS="1" 才切 VPC
    const wsViaVpc = useVpc && env.AGENT_VPC_WS === '1';
    const wsTarget = wsViaVpc
      ? new URL(pathAndQuery, AGENT_VPC_ORIGIN).toString()
      : new URL(pathAndQuery, AGENT_UPSTREAM).toString();
    const wsInit: RequestInit = { method: 'GET', headers, redirect: 'manual' };
    return wsViaVpc
      ? await env.AGENT_VPC!.fetch(new Request(wsTarget, wsInit))
      : await fetch(wsTarget, wsInit);
  }

  const init: RequestInit & { duplex?: 'half' } = {
    method: request.method,
    headers,
    redirect: 'manual',
  };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = request.body;
    init.duplex = 'half';
  }

  const res = useVpc
    ? await env.AGENT_VPC!.fetch(new Request(target, init))
    : await fetch(target, init);
  const out = new Headers(res.headers);

  const location = out.get('Location');
  if (location) {
    for (const origin of [AGENT_UPSTREAM, AGENT_VPC_ORIGIN]) {
      if (location === origin || location.startsWith(`${origin}/`)) {
        out.set('Location', location.slice(origin.length) || '/agent/');
        break;
      }
    }
  }

  const getSetCookie = (out as unknown as { getSetCookie?: () => string[] }).getSetCookie;
  if (typeof getSetCookie === 'function') {
    const cookies = getSetCookie.call(out);
    if (cookies.length) {
      out.delete('Set-Cookie');
      for (const cookie of cookies) out.append('Set-Cookie', cookie.replace(/;\s*Domain=[^;]+/i, ''));
    }
  }

  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: out });
}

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

/* -------------------------------------------------------------- 报告订阅 */

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
const SITE_ORIGIN = 'https://dotwellknown.io';

/**
 * POST /api/subscribe
 * body: { email, domain, lang?, interval?, score?, grade?, hp? }
 *
 * 只做登记：写一行，返回 ok。扫描、出 PDF、发信都在站外的后台任务里，
 * 它按 status = 'pending' 取队列。同一个 (email, domain) 重复登记是更新，不是新增。
 */
async function handleSubscribe(request: Request, env: Env): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'POST') {
    return json({ error: 'method_not_allowed', hint: 'POST /api/subscribe with JSON body' }, 405);
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'invalid_json' }, 400);
  }

  /* 蜜罐字段：正常表单里是空的，自动化脚本会填。填了就假装成功，不写库。 */
  if (body?.hp) return json({ ok: true, accepted: true }, 200);

  const email = String(body?.email ?? '').trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return json({ ok: false, error: 'invalid_email' }, 400);
  }

  const rawDomain = String(body?.domain ?? '').trim();
  if (!rawDomain) return json({ ok: false, error: 'missing_domain' }, 400);
  let domain: string;
  try {
    /* 去掉 www.，否则 example.com 和 www.example.com 会占两行，重复发两份报告 */
    domain = normalizeTarget(rawDomain).hostname.toLowerCase().replace(/^www\./, '');
  } catch (err) {
    return json(
      { ok: false, error: 'invalid_domain', message: err instanceof Error ? err.message : 'invalid domain' },
      400,
    );
  }

  const lang = body?.lang === 'zh' ? 'zh' : 'en';
  const interval = body?.interval === 'monthly' ? 'monthly' : 'weekly';
  const score = Number.isFinite(Number(body?.score)) ? Math.max(0, Math.min(100, Math.round(Number(body.score)))) : null;
  const grade = typeof body?.grade === 'string' && /^[A-F]$/.test(body.grade) ? body.grade : null;

  if (!env.DB) {
    return json(
      { ok: false, error: 'storage_not_configured', message: 'Subscription storage is not configured yet.' },
      503,
    );
  }

  const now = new Date().toISOString();
  const token = crypto.randomUUID().replace(/-/g, '');
  const country = (request as any).cf?.country ?? null;

  try {
    await env.DB.prepare(
      `INSERT INTO subscribers
         (email, domain, lang, interval, score, grade, status, token, ip_country, source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, 'diagnostic', ?, ?)
       ON CONFLICT(email, domain) DO UPDATE SET
         lang       = excluded.lang,
         interval   = excluded.interval,
         score      = COALESCE(excluded.score, subscribers.score),
         grade      = COALESCE(excluded.grade, subscribers.grade),
         status     = CASE WHEN subscribers.status = 'unsubscribed' THEN 'pending' ELSE subscribers.status END,
         updated_at = excluded.updated_at`,
    )
      .bind(email, domain, lang, interval, score, grade, token, country, now, now)
      .run();
  } catch (err) {
    return json(
      { ok: false, error: 'store_failed', message: err instanceof Error ? err.message : String(err) },
      500,
    );
  }

  /* 重复登记沿用原来的令牌，别把已经发出去的退订链接作废 */
  let storedToken = token;
  try {
    const row = await env.DB.prepare('SELECT token FROM subscribers WHERE email = ? AND domain = ?')
      .bind(email, domain)
      .first<{ token: string }>();
    if (row?.token) storedToken = row.token;
  } catch {
    /* 取不到就用新生成的，最坏情况是退订链接失效一次 */
  }

  return json(
    {
      ok: true,
      email,
      domain,
      interval,
      lang,
      unsubscribe: `${SITE_ORIGIN}/api/unsubscribe?t=${storedToken}`,
    },
    200,
  );
}

/**
 * GET /api/unsubscribe?t=<token>
 *
 * 退订链接要能直接在邮件里点开，所以 GET 就会执行（邮件客户端会预取 GET，
 * 预取最多让某人重新点一次，但不会造成别的后果）。加 format=json 给程序用。
 */
async function handleUnsubscribe(request: Request, env: Env): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const u = new URL(request.url);
  const token = (u.searchParams.get('t') ?? u.searchParams.get('token') ?? '').trim();
  const wantsJson = u.searchParams.get('format') === 'json';

  const fail = (msg: string, status = 400) =>
    wantsJson
      ? json({ ok: false, error: msg }, status)
      : new Response(page('Unsubscribe', msg), {
          status,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });

  if (!token) return fail('missing_token');
  if (!env.DB) return fail('storage_not_configured', 503);

  try {
    const res = await env.DB.prepare(
      `UPDATE subscribers SET status = 'unsubscribed', updated_at = ? WHERE token = ?`,
    )
      .bind(new Date().toISOString(), token)
      .run();
    const changed = res?.meta?.changes ?? 0;
    if (wantsJson) return json({ ok: changed > 0 }, 200);
    return new Response(
      page(
        changed > 0 ? 'Unsubscribed' : 'Link expired',
        changed > 0
          ? 'This address will not receive any further reports. 已退订，之后不会再收到报告。'
          : 'We could not find an active subscription for this link. 这个退订链接找不到对应的订阅。',
      ),
      { status: changed > 0 ? 200 : 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    );
  } catch (err) {
    return fail(err instanceof Error ? err.message : String(err), 500);
  }
}

function page(title: string, message: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>${title} — DotWellKnown</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0e0d0c;color:#f5f3f0;
font:16px/1.7 system-ui,-apple-system,"Segoe UI","Noto Sans SC",sans-serif}
main{max-width:520px;padding:40px 24px}
h1{font-size:20px;margin:0 0 12px}
p{color:#b9b4ae;margin:0 0 20px}
a{color:#f07a3c;text-decoration:none}
</style></head><body><main><h1>${title}</h1><p>${message}</p>
<p><a href="/">← dotwellknown.io</a></p></main></body></html>`;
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
