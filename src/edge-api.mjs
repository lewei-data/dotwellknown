/**
 * DotWellKnown — Edge API v2（Cloudflare 原生轻后台 PoC）
 *
 * 挂载点：/api/v2/*（src/index.ts 在 /agent、/mcp 等路由之前分发过来）
 * 存储：
 *   EDGE_DB           D1 数据库 wellknown-edge（leads / diagnose_cache / catalog）
 *   EDGE_RATE_LIMIT   KV 命名空间（按 IP 的分钟级限流计数，非原子，仅作粗限流）
 * 可选：
 *   EDGE_ADMIN_TOKEN  secret，配置后允许 POST /api/v2/catalog 写入；未配置返回 503
 *
 * 不承接：wellknown-agent 的账号/租户/知识库/文档解析/向量检索/聊天（仍在 206 Go 后端）。
 */

import { diagnose, normalizeTarget } from './diagnose.mjs'

const SERVICE = 'dotwellknown-edge-api'
const VERSION = '0.1.0'

const V2_CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
}

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/
const ID_RE = /^[a-z0-9][a-z0-9_-]{1,63}$/
const MAX_BODY_BYTES = 64 * 1024
const MAX_CACHE_PAYLOAD_CHARS = 200 * 1024
const DIAGNOSE_TTL_SECONDS = 24 * 60 * 60
const CATALOG_KINDS = new Set(['site', 'agent', 'agent-card'])

function jsonV2(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...V2_CORS,
      ...extraHeaders,
    },
  })
}

async function readJsonBody(request) {
  const len = Number(request.headers.get('content-length') || 0)
  if (len && len > MAX_BODY_BYTES) return { tooLarge: true }
  try {
    const text = await request.text()
    if (text.length > MAX_BODY_BYTES) return { tooLarge: true }
    return { body: text ? JSON.parse(text) : {} }
  } catch {
    return { invalid: true }
  }
}

function clientIp(request) {
  return request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'unknown'
}

async function sha256Short(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf))
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * KV 分钟级粗限流（固定窗口）。KV 最终一致，并发高时可能多放几个请求，
 * 作为 PoC 的粗粒度保护足够；要精确限流可换 Durable Object / D1 计数。
 */
async function checkRateLimit(env, request, bucket, limit, windowSeconds) {
  if (!env.EDGE_RATE_LIMIT) return null
  const windowId = Math.floor(Date.now() / 1000 / windowSeconds)
  const key = `rl:${bucket}:${windowId}:${await sha256Short(clientIp(request))}`
  let n = 0
  try {
    const raw = await env.EDGE_RATE_LIMIT.get(key)
    n = raw ? parseInt(raw, 10) || 0 : 0
  } catch {
    return null
  }
  if (n >= limit) {
    return jsonV2(
      { ok: false, error: 'rate_limited', bucket, limit, windowSeconds },
      429,
      { 'Retry-After': String(windowSeconds) },
    )
  }
  try {
    await env.EDGE_RATE_LIMIT.put(key, String(n + 1), { expirationTtl: windowSeconds * 2 })
  } catch {
    /* 写 KV 失败不影响业务，按放行处理 */
  }
  return null
}

function requireD1(env) {
  if (env.EDGE_DB) return null
  return jsonV2({ ok: false, error: 'edge_db_not_configured' }, 503)
}

/**
 * /api/v2 入口。返回 null 表示不是 v2 路径（交回 index.ts 继续分发）。
 */
export async function handleApiV2(request, env, url) {
  const p = url.pathname
  if (p !== '/api/v2' && !p.startsWith('/api/v2/')) return null
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: V2_CORS })

  const path = p.length > 1 ? p.replace(/\/+$/, '') : p

  try {
    if (path === '/api/v2') return await handleIndex(request, env)
    if (path === '/api/v2/health') return await handleHealth(request, env)
    if (path === '/api/v2/leads') return await handleLeads(request, env)
    if (path === '/api/v2/unsubscribe') return await handleUnsubscribe(request, env)
    if (path === '/api/v2/diagnose') return await handleDiagnoseCached(request, env, url)
    if (path === '/api/v2/diagnose-cache') return await handleDiagnoseCacheRead(request, env, url)
    if (path === '/api/v2/catalog') return await handleCatalog(request, env, url)
    if (path === '/api/v2/stats') return await handleStats(request, env)
    return jsonV2({ ok: false, error: 'not_found', path }, 404)
  } catch (err) {
    return jsonV2({ ok: false, error: 'internal_error', message: err instanceof Error ? err.message : String(err) }, 500)
  }
}

async function handleIndex(request, env) {
  if (request.method !== 'GET') return jsonV2({ ok: false, error: 'method_not_allowed' }, 405)
  return jsonV2({
    ok: true,
    service: SERVICE,
    version: VERSION,
    storage: { d1: Boolean(env.EDGE_DB), kv: Boolean(env.EDGE_RATE_LIMIT) },
    endpoints: {
      'GET /api/v2/health': 'D1 + KV 连通性',
      'POST /api/v2/leads': '订阅登记（D1 leads），带蜜罐字段 hp 与 KV 限流',
      'GET|POST /api/v2/unsubscribe?t=<token>': '退订',
      'GET|POST /api/v2/diagnose?url=example.com&lang=zh': '带 D1 缓存的诊断（24h TTL）',
      'GET /api/v2/diagnose-cache?domain=example.com&lang=en': '只读诊断缓存',
      'GET /api/v2/catalog?kind=agent&limit=20': '公开目录',
      'POST /api/v2/catalog': '目录写入（需 Authorization: Bearer <EDGE_ADMIN_TOKEN>）',
      'GET /api/v2/stats': '各表行数',
    },
  })
}

async function handleHealth(request, env) {
  if (request.method !== 'GET') return jsonV2({ ok: false, error: 'method_not_allowed' }, 405)
  let d1 = 'unavailable'
  let kv = 'unavailable'
  if (env.EDGE_DB) {
    try {
      const row = await env.EDGE_DB.prepare('SELECT 1 AS ok').first()
      d1 = row && row.ok === 1 ? 'ok' : 'unavailable'
    } catch {
      d1 = 'error'
    }
  }
  if (env.EDGE_RATE_LIMIT) {
    try {
      await env.EDGE_RATE_LIMIT.get('__healthz__')
      kv = 'ok'
    } catch {
      kv = 'error'
    }
  }
  return jsonV2({ ok: d1 === 'ok', service: SERVICE, version: VERSION, d1, kv, checkedAt: new Date().toISOString() })
}

async function handleLeads(request, env) {
  if (request.method !== 'POST') return jsonV2({ ok: false, error: 'method_not_allowed' }, 405)
  const missing = requireD1(env)
  if (missing) return missing

  const limited = await checkRateLimit(env, request, 'leads', 10, 60)
  if (limited) return limited

  const parsed = await readJsonBody(request)
  if (parsed.tooLarge) return jsonV2({ ok: false, error: 'payload_too_large' }, 413)
  if (parsed.invalid) return jsonV2({ ok: false, error: 'invalid_json' }, 400)
  const body = parsed.body || {}

  if (body.hp) return jsonV2({ ok: true, accepted: true })

  const email = String(body.email ?? '').trim().toLowerCase()
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return jsonV2({ ok: false, error: 'invalid_email' }, 400)
  }

  const rawDomain = String(body.domain ?? '').trim()
  if (!rawDomain) return jsonV2({ ok: false, error: 'missing_domain' }, 400)
  let domain
  try {
    domain = normalizeTarget(rawDomain).hostname.toLowerCase().replace(/^www\./, '')
  } catch (err) {
    return jsonV2({ ok: false, error: 'invalid_domain', message: err instanceof Error ? err.message : 'invalid domain' }, 400)
  }

  const lang = body.lang === 'zh' ? 'zh' : 'en'
  const interval = body.interval === 'monthly' ? 'monthly' : 'weekly'
  const scoreNum = Number(body.score)
  const score = Number.isFinite(scoreNum) ? Math.max(0, Math.min(100, Math.round(scoreNum))) : null
  const grade = typeof body.grade === 'string' && /^[A-F]$/.test(body.grade) ? body.grade : null

  const now = new Date().toISOString()
  const token = crypto.randomUUID().replace(/-/g, '')
  const country = request.cf?.country ?? null

  await env.EDGE_DB.prepare(
    `INSERT INTO leads
       (email, domain, lang, interval, score, grade, status, token, ip_country, source, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, 'edge-v2', ?, ?)
     ON CONFLICT(email, domain) DO UPDATE SET
       lang       = excluded.lang,
       interval   = excluded.interval,
       score      = COALESCE(excluded.score, leads.score),
       grade      = COALESCE(excluded.grade, leads.grade),
       status     = CASE WHEN leads.status = 'unsubscribed' THEN 'pending' ELSE leads.status END,
       updated_at = excluded.updated_at`,
  )
    .bind(email, domain, lang, interval, score, grade, token, country, now, now)
    .run()

  let storedToken = token
  try {
    const row = await env.EDGE_DB.prepare('SELECT token FROM leads WHERE email = ? AND domain = ?')
      .bind(email, domain)
      .first()
    if (row?.token) storedToken = row.token
  } catch {
    /* 取不到就用新生成的 */
  }

  return jsonV2({
    ok: true,
    email,
    domain,
    interval,
    lang,
    unsubscribe: `${url0(request)}/api/v2/unsubscribe?t=${storedToken}`,
  })
}

function url0(request) {
  return new URL(request.url).origin
}

async function handleUnsubscribe(request, env) {
  if (request.method !== 'GET' && request.method !== 'POST') {
    return jsonV2({ ok: false, error: 'method_not_allowed' }, 405)
  }
  const missing = requireD1(env)
  if (missing) return missing

  const u = new URL(request.url)
  let token = (u.searchParams.get('t') ?? u.searchParams.get('token') ?? '').trim()
  if (!token && request.method === 'POST') {
    const parsed = await readJsonBody(request)
    if (parsed.body?.t || parsed.body?.token) token = String(parsed.body.t ?? parsed.body.token).trim()
  }
  if (!token) return jsonV2({ ok: false, error: 'missing_token' }, 400)

  const res = await env.EDGE_DB.prepare(
    `UPDATE leads SET status = 'unsubscribed', updated_at = ? WHERE token = ?`,
  )
    .bind(new Date().toISOString(), token)
    .run()
  const changed = res?.meta?.changes ?? 0
  return jsonV2({ ok: changed > 0 }, changed > 0 ? 200 : 404)
}

function resolveTarget(u, body) {
  let target = u.searchParams.get('url') ?? u.searchParams.get('domain') ?? ''
  if (!target && body && typeof body.url === 'string') target = body.url
  if (!target && body && typeof body.domain === 'string') target = body.domain
  return target
}

async function handleDiagnoseCached(request, env, url) {
  if (request.method !== 'GET' && request.method !== 'POST') {
    return jsonV2({ ok: false, error: 'method_not_allowed' }, 405)
  }
  const missing = requireD1(env)
  if (missing) return missing

  const limited = await checkRateLimit(env, request, 'diagnose', 20, 60)
  if (limited) return limited

  let body = {}
  if (request.method === 'POST') {
    const parsed = await readJsonBody(request)
    if (parsed.tooLarge) return jsonV2({ ok: false, error: 'payload_too_large' }, 413)
    if (parsed.invalid) return jsonV2({ ok: false, error: 'invalid_json' }, 400)
    body = parsed.body || {}
  }

  const target = resolveTarget(url, body)
  if (!target) return jsonV2({ ok: false, error: 'missing_url', hint: '?url=example.com' }, 400)
  const langParam = url.searchParams.get('lang')
  const lang = langParam === 'zh' ? 'zh' : langParam === 'en' ? 'en' : body.lang === 'zh' ? 'zh' : 'en'

  let domain
  try {
    domain = normalizeTarget(target).hostname.toLowerCase().replace(/^www\./, '')
  } catch (err) {
    return jsonV2({ ok: false, error: 'invalid_url', message: err instanceof Error ? err.message : String(err) }, 400)
  }

  const now = new Date().toISOString()
  const row = await env.EDGE_DB.prepare(
    'SELECT payload, score, grade, created_at, expires_at FROM diagnose_cache WHERE domain = ? AND lang = ? AND expires_at > ?',
  )
    .bind(domain, lang, now)
    .first()

  if (row) {
    let cachedResult = null
    try {
      cachedResult = JSON.parse(row.payload)
    } catch {
      /* 坏缓存当作未命中，下面重算 */
    }
    if (cachedResult) {
      return jsonV2({ ok: true, cached: true, domain, lang, cachedAt: row.created_at, expiresAt: row.expires_at, result: cachedResult })
    }
  }

  let result
  try {
    result = await diagnose(target, { lang })
  } catch (err) {
    return jsonV2({ ok: false, error: 'diagnose_failed', message: err instanceof Error ? err.message : String(err) }, 400)
  }

  const payload = JSON.stringify(result)
  let expiresAt = null
  if (payload.length <= MAX_CACHE_PAYLOAD_CHARS) {
    expiresAt = new Date(Date.now() + DIAGNOSE_TTL_SECONDS * 1000).toISOString()
    try {
      await env.EDGE_DB.prepare(
        `INSERT INTO diagnose_cache (domain, lang, payload, score, grade, created_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(domain, lang) DO UPDATE SET
           payload = excluded.payload,
           score = excluded.score,
           grade = excluded.grade,
           created_at = excluded.created_at,
           expires_at = excluded.expires_at`,
      )
        .bind(domain, lang, payload, result.score ?? null, result.grade ?? null, now, expiresAt)
        .run()
    } catch {
      /* 缓存写失败不影响返回诊断结果 */
      expiresAt = null
    }
  }

  return jsonV2({ ok: true, cached: false, domain, lang, cachedAt: now, expiresAt, result })
}

async function handleDiagnoseCacheRead(request, env, url) {
  if (request.method !== 'GET') return jsonV2({ ok: false, error: 'method_not_allowed' }, 405)
  const missing = requireD1(env)
  if (missing) return missing

  const rawDomain = (url.searchParams.get('domain') ?? url.searchParams.get('url') ?? '').trim()
  if (!rawDomain) return jsonV2({ ok: false, error: 'missing_domain' }, 400)
  let domain
  try {
    domain = normalizeTarget(rawDomain).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return jsonV2({ ok: false, error: 'invalid_domain' }, 400)
  }
  const lang = url.searchParams.get('lang') === 'zh' ? 'zh' : 'en'

  const row = await env.EDGE_DB.prepare(
    'SELECT payload, score, grade, created_at, expires_at FROM diagnose_cache WHERE domain = ? AND lang = ?',
  )
    .bind(domain, lang)
    .first()
  if (!row) return jsonV2({ ok: true, cached: false, domain, lang }, 200)

  let result = null
  try {
    result = JSON.parse(row.payload)
  } catch {
    return jsonV2({ ok: false, error: 'corrupt_cache' }, 500)
  }
  const expired = row.expires_at <= new Date().toISOString()
  return jsonV2({ ok: true, cached: !expired, expired, domain, lang, cachedAt: row.created_at, expiresAt: row.expires_at, result })
}

function bearer(request) {
  const auth = request.headers.get('Authorization') || ''
  const m = auth.match(/^Bearer\s+(.+)$/i)
  return m ? m[1].trim() : ''
}

async function handleCatalog(request, env, url) {
  const missing = requireD1(env)
  if (missing) return missing

  if (request.method === 'GET') {
    const kind = (url.searchParams.get('kind') ?? '').trim()
    const rawLimit = parseInt(url.searchParams.get('limit') ?? '50', 10)
    const limit = Math.max(1, Math.min(100, Number.isFinite(rawLimit) ? rawLimit : 50))
    const rows = kind
      ? await env.EDGE_DB.prepare(
          `SELECT id, kind, name, url, description, updated_at FROM catalog WHERE status = 'published' AND kind = ? ORDER BY updated_at DESC, id ASC LIMIT ?`,
        ).bind(kind, limit).all()
      : await env.EDGE_DB.prepare(
          `SELECT id, kind, name, url, description, updated_at FROM catalog WHERE status = 'published' ORDER BY updated_at DESC, id ASC LIMIT ?`,
        ).bind(limit).all()
    const items = rows?.results ?? []
    return jsonV2({ ok: true, count: items.length, items })
  }

  if (request.method === 'POST') {
    if (!env.EDGE_ADMIN_TOKEN) {
      return jsonV2({ ok: false, error: 'admin_not_configured', message: 'Set EDGE_ADMIN_TOKEN secret to enable catalog writes.' }, 503)
    }
    if (bearer(request) !== env.EDGE_ADMIN_TOKEN) {
      return jsonV2({ ok: false, error: 'unauthorized' }, 401)
    }
    const limited = await checkRateLimit(env, request, 'catalog-write', 30, 60)
    if (limited) return limited

    const parsed = await readJsonBody(request)
    if (parsed.tooLarge) return jsonV2({ ok: false, error: 'payload_too_large' }, 413)
    if (parsed.invalid) return jsonV2({ ok: false, error: 'invalid_json' }, 400)
    const body = parsed.body || {}

    const id = String(body.id ?? '').trim()
    const kind = String(body.kind ?? '').trim()
    const name = String(body.name ?? '').trim()
    const targetUrl = String(body.url ?? '').trim()
    const description = body.description == null ? null : String(body.description).slice(0, 1000)
    const status = body.status === 'hidden' ? 'hidden' : 'published'

    if (!ID_RE.test(id)) return jsonV2({ ok: false, error: 'invalid_id' }, 400)
    if (!CATALOG_KINDS.has(kind)) return jsonV2({ ok: false, error: 'invalid_kind', allowed: [...CATALOG_KINDS] }, 400)
    if (!name || name.length > 200) return jsonV2({ ok: false, error: 'invalid_name' }, 400)
    try {
      const u = normalizeTarget(targetUrl)
      if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('bad scheme')
    } catch {
      return jsonV2({ ok: false, error: 'invalid_url' }, 400)
    }

    const now = new Date().toISOString()
    await env.EDGE_DB.prepare(
      `INSERT INTO catalog (id, kind, name, url, description, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         kind = excluded.kind,
         name = excluded.name,
         url = excluded.url,
         description = excluded.description,
         status = excluded.status,
         updated_at = excluded.updated_at`,
    )
      .bind(id, kind, name, targetUrl, description, status, now, now)
      .run()
    return jsonV2({ ok: true, id, kind, name, url: targetUrl, status, updated_at: now })
  }

  return jsonV2({ ok: false, error: 'method_not_allowed' }, 405)
}

async function handleStats(request, env) {
  if (request.method !== 'GET') return jsonV2({ ok: false, error: 'method_not_allowed' }, 405)
  const missing = requireD1(env)
  if (missing) return missing

  const one = async (sql) => {
    try {
      const row = await env.EDGE_DB.prepare(sql).first()
      return row?.n ?? 0
    } catch {
      return null
    }
  }
  const [leads, pendingLeads, cachedDomains, catalog] = await Promise.all([
    one('SELECT COUNT(*) AS n FROM leads'),
    one("SELECT COUNT(*) AS n FROM leads WHERE status = 'pending'"),
    one('SELECT COUNT(*) AS n FROM diagnose_cache WHERE expires_at > ' + "'" + new Date().toISOString() + "'"),
    one("SELECT COUNT(*) AS n FROM catalog WHERE status = 'published'"),
  ])
  return jsonV2({
    ok: true,
    counts: { leads, pendingLeads, cachedDomains, catalog },
    generatedAt: new Date().toISOString(),
  })
}