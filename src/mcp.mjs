/**
 * DotWellKnown — MCP 入口（Streamable HTTP）
 *
 * 单端点：POST /mcp。不是 stdio，也不需要额外进程。
 *
 * 同时兼容两代 MCP：
 *   - 2025-11-25 及更早：initialize 握手，客户端按 session 语义使用；
 *   - 2026-07-28 及以后：无状态，每个请求用 params._meta 自带版本与客户端信息。
 *
 * 只读、无鉴权、无 session。工具调用最终落到 src/diagnose.mjs，
 * 和 /api/diagnose 是同一套判定逻辑，避免两个入口给出两套结论。
 */

import { diagnose } from './diagnose.mjs'

export const MCP_SERVER_INFO = { name: 'dotwellknown-mcp', version: '1.0.0' }

export const MCP_SUPPORTED_VERSIONS = [
  '2026-07-28',
  '2025-11-25',
  '2025-06-18',
  '2025-03-26',
  '2024-11-05',
]

const LEGACY_VERSIONS = MCP_SUPPORTED_VERSIONS.filter((v) => v !== '2026-07-28')
const MODERN_VERSION = '2026-07-28'

const MCP_INSTRUCTIONS = [
  'DotWellKnown audits whether a public site can be found, read and called by AI agents.',
  'Use diagnose_site to score a URL on six dimensions (readable HTML, robots.txt, JSON-LD, sitemap, llms.txt, Agent Card) and get a prioritized fix list.',
  'Use get_agent_card to inspect a working A2A service contract.',
  'Read-only, stateless, free. Docs: https://dotwellknown.io/',
].join(' ')

const TOOL_DEFS = [
  {
    name: 'diagnose_site',
    title: 'Diagnose a site for AI and agent readiness',
    description:
      'Fetch a public website the way an AI crawler does and score six dimensions: readable HTML, robots policy, structured data (JSON-LD), sitemap, llms.txt and A2A Agent Card. Returns a 0-100 score, letter grade, per-dimension evidence and a prioritized fix list. Read-only, no JavaScript execution; refuses private addresses and non-80/443 ports.',
    inputSchema: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          description: 'Public URL or bare domain, for example "example.com" or "https://example.com". http/https only, port 80/443 only.',
        },
        lang: {
          type: 'string',
          enum: ['en', 'zh'],
          default: 'en',
          description: 'Language for the human-readable verdict and fix list. Defaults to en.',
        },
      },
      required: ['url'],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: 'get_agent_card',
    title: 'Get the DotWellKnown A2A Agent Card',
    description:
      'Return the A2A Agent Card published at https://dotwellknown.io/.well-known/agent-card.json. It is a working example of a machine-readable agent service contract, including the single geo_readiness_check skill and the x402 payment extension.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
]

export const MCP_TOOLS = TOOL_DEFS

export async function handleMcp(request, env) {
  const cors = corsHeaders(request)

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors })
  }

  if (request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { ...cors, Allow: 'POST' } })
  }

  if (!isAllowedOrigin(request.headers.get('Origin'))) {
    return rpcHttp(rpcError(null, -32600, 'Invalid Origin'), 403, cors)
  }

  let body
  try {
    body = await request.json()
  } catch {
    return rpcHttp(rpcError(null, -32700, 'Parse error'), 400, cors)
  }

  if (Array.isArray(body)) {
    return rpcHttp(rpcError(null, -32600, 'Batch requests are not supported'), 400, cors)
  }
  if (!body || body.jsonrpc !== '2.0') {
    return rpcHttp(rpcError(body?.id, -32600, 'Invalid Request'), 400, cors)
  }

  // 客户端发来的 JSON-RPC response 没有 method；按规范接受并返回 202。
  if (typeof body.method !== 'string') {
    if ('result' in body || 'error' in body) {
      return new Response(null, { status: 202, headers: cors })
    }
    return rpcHttp(rpcError(body.id, -32600, 'Invalid Request'), 400, cors)
  }

  const hasId = Object.prototype.hasOwnProperty.call(body, 'id')
  if (!hasId) {
    // notification：初始化完成、取消等，一律接受，不回 body。
    return new Response(null, { status: 202, headers: cors })
  }

  const id = body.id
  if (id === null) {
    return rpcHttp(rpcError(null, -32600, 'Request id must not be null'), 400, cors)
  }

  const params = body.params ?? {}
  if (typeof params !== 'object' || Array.isArray(params)) {
    return rpcHttp(rpcError(id, -32602, 'params must be an object'), 200, cors)
  }

  const meta = params._meta && typeof params._meta === 'object' ? params._meta : {}
  const metaVersion = typeof meta['io.modelcontextprotocol/protocolVersion'] === 'string'
    ? meta['io.modelcontextprotocol/protocolVersion']
    : undefined
  const headerVersion = request.headers.get('MCP-Protocol-Version') || undefined
  const isModern = metaVersion === MODERN_VERSION || headerVersion === MODERN_VERSION

  if (metaVersion && !MCP_SUPPORTED_VERSIONS.includes(metaVersion)) {
    return rpcHttp(
      rpcError(id, -32022, 'Unsupported protocol version', {
        supported: MCP_SUPPORTED_VERSIONS,
        requested: metaVersion,
      }),
      400,
      cors,
    )
  }
  if (!isModern && headerVersion && !LEGACY_VERSIONS.includes(headerVersion)) {
    return rpcHttp(
      rpcError(id, -32022, 'Unsupported protocol version', {
        supported: LEGACY_VERSIONS,
        requested: headerVersion,
      }),
      400,
      cors,
    )
  }

  try {
    switch (body.method) {
      case 'initialize':
        return rpcHttp({ jsonrpc: '2.0', id, result: initializeResult(params) }, 200, cors)

      case 'server/discover':
        return rpcHttp({ jsonrpc: '2.0', id, result: discoverResult() }, 200, cors)

      case 'ping':
        return respond(id, {}, isModern, cors)

      case 'tools/list':
        return respond(id, { tools: TOOL_DEFS }, isModern, cors)

      case 'tools/call': {
        const result = await callTool(params, request, env)
        return respond(id, result, isModern, cors)
      }

      // 没声明 resources / prompts 能力，但不少客户端会先探一下。
      // 返回空列表比 -32601 更容易接入，也不会误导模型。
      case 'resources/list':
        return respond(id, { resources: [] }, isModern, cors)

      case 'resources/templates/list':
        return respond(id, { resourceTemplates: [] }, isModern, cors)

      case 'prompts/list':
        return respond(id, { prompts: [] }, isModern, cors)

      case 'logging/setLevel':
        return respond(id, {}, isModern, cors)

      default:
        return rpcHttp(rpcError(id, -32601, `Method not found: ${body.method}`), 200, cors)
    }
  } catch (err) {
    if (err instanceof McpToolError) {
      return rpcHttp(rpcError(id, err.code, err.message), 200, cors)
    }
    return rpcHttp(rpcError(id, -32603, 'Internal error'), 200, cors)
  }
}

/* ------------------------------------------------------------------ tools */

async function callTool(params, request, env) {
  const name = params?.name
  const args = params?.arguments ?? {}

  if (typeof name !== 'string' || !name) {
    throw new McpToolError(-32602, 'Tool name is required')
  }
  if (args === null || typeof args !== 'object' || Array.isArray(args)) {
    throw new McpToolError(-32602, 'Tool arguments must be an object')
  }

  if (name === 'diagnose_site') {
    const url = typeof args.url === 'string' ? args.url.trim() : ''
    if (!url) throw new McpToolError(-32602, 'url is required')
    if (url.length > 2048) throw new McpToolError(-32602, 'url is too long')
    const lang = args.lang === 'zh' ? 'zh' : 'en'

    try {
      const result = await diagnose(url, { lang })
      return {
        content: [{ type: 'text', text: formatDiagnose(result, lang) }],
        structuredContent: result,
        isError: false,
      }
    } catch (err) {
      return toolFailure(err)
    }
  }

  if (name === 'get_agent_card') {
    try {
      const card = await loadAgentCard(request, env)
      return {
        content: [{ type: 'text', text: JSON.stringify(card, null, 2) }],
        structuredContent: card,
        isError: false,
      }
    } catch (err) {
      return toolFailure(err)
    }
  }

  throw new McpToolError(-32602, `Unknown tool: ${name}`)
}

function toolFailure(err) {
  return {
    content: [
      {
        type: 'text',
        text: `Tool execution failed: ${err instanceof Error ? err.message : String(err)}`,
      },
    ],
    isError: true,
  }
}

async function loadAgentCard(request, env) {
  if (!env?.ASSETS || typeof env.ASSETS.fetch !== 'function') {
    throw new Error('ASSETS binding is not available')
  }
  const url = new URL('/.well-known/agent-card.json', request.url)
  const res = await env.ASSETS.fetch(
    new Request(url.toString(), { headers: { accept: 'application/json' } }),
  )
  if (!res.ok) throw new Error(`Agent Card returned HTTP ${res.status}`)
  return await res.json()
}

function formatDiagnose(result, lang) {
  const lines = []
  lines.push(`DotWellKnown diagnostic — ${result.target}`)
  lines.push(`Score: ${result.score}/100 (${result.grade})`)
  lines.push(pick(result.verdict, lang))
  lines.push('')
  lines.push('Dimensions:')

  for (const d of result.dimensions || []) {
    lines.push(`- ${pick(d.label, lang)}: ${d.score}/100 (${d.status})`)
    if (d.status !== 'pass') {
      for (const note of (d.notes || []).slice(0, 3)) {
        lines.push(`  · ${pick(note, lang)}`)
      }
    }
  }

  lines.push('')
  lines.push(lang === 'zh' ? '修复顺序：' : 'Next steps:')
  for (const [i, n] of (result.next || []).entries()) {
    lines.push(`${i + 1}. ${pick(n, lang)}`)
  }

  lines.push('')
  lines.push('Structured result:')
  lines.push(JSON.stringify(result, null, 2))
  return lines.join('\n')
}

function pick(value, lang) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value[lang] ?? value.en ?? value.zh ?? ''
  }
  return value == null ? '' : String(value)
}

/* -------------------------------------------------------------- protocol */

function initializeResult(params) {
  const requested = typeof params?.protocolVersion === 'string' ? params.protocolVersion : undefined
  const protocolVersion = requested && LEGACY_VERSIONS.includes(requested)
    ? requested
    : '2025-11-25'

  return {
    protocolVersion,
    capabilities: { tools: { listChanged: false } },
    serverInfo: MCP_SERVER_INFO,
    instructions: MCP_INSTRUCTIONS,
  }
}

function discoverResult() {
  return {
    resultType: 'complete',
    supportedVersions: MCP_SUPPORTED_VERSIONS,
    capabilities: { tools: {} },
    _meta: { 'io.modelcontextprotocol/serverInfo': MCP_SERVER_INFO },
    instructions: MCP_INSTRUCTIONS,
    ttlMs: 3600000,
    cacheScope: 'public',
  }
}

function respond(id, result, isModern, headers) {
  const payload = isModern ? { resultType: 'complete', ...result } : result
  return rpcHttp({ jsonrpc: '2.0', id, result: payload }, 200, headers)
}

function rpcError(id, code, message, data) {
  return {
    jsonrpc: '2.0',
    id: id ?? null,
    error: data ? { code, message, data } : { code, message },
  }
}

function rpcHttp(payload, status, headers) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    },
  })
}

/* ------------------------------------------------------------------ cors */

const ALLOWED_ORIGINS = new Set([
  'https://dotwellknown.io',
  'https://www.dotwellknown.io',
  'https://claude.ai',
  'https://www.claude.ai',
  'https://claude.com',
  'https://www.claude.com',
  'https://chatgpt.com',
  'https://chat.openai.com',
  'https://www.perplexity.ai',
  'https://perplexity.ai',
  'https://gemini.google.com',
  'https://copilot.microsoft.com',
  'https://chat.deepseek.com',
  'https://www.doubao.com',
  'https://doubao.com',
  'https://yuanbao.tencent.com',
  'https://kimi.moonshot.cn',
  'https://www.kimi.com',
  'https://mcp.so',
  'https://glama.ai',
  'https://smithery.ai',
  'https://inspector.modelcontextprotocol.io',
])

function isAllowedOrigin(origin) {
  if (!origin) return true
  if (ALLOWED_ORIGINS.has(origin)) return true

  try {
    const u = new URL(origin)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]') return true
    if (u.hostname === 'dotwellknown.io' || u.hostname.endsWith('.dotwellknown.io')) return true
  } catch {
    /* 不是合法 Origin，按拒绝处理 */
  }
  return false
}

function corsHeaders(request) {
  const origin = request.headers.get('Origin')
  const headers = {
    'Access-Control-Allow-Methods': 'POST, GET, DELETE, OPTIONS',
    'Access-Control-Allow-Headers':
      'Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version, Last-Event-ID, Authorization',
    'Access-Control-Expose-Headers': 'Mcp-Session-Id, MCP-Protocol-Version',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
  if (origin && isAllowedOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin
  }
  return headers
}

/* ----------------------------------------------------------------- error */

class McpToolError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'McpToolError'
    this.code = code
  }
}
