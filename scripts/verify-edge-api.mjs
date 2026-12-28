#!/usr/bin/env node
/**
 * Read-only smoke check for DotWellKnown Edge API v2 (production).
 *
 *   node scripts/verify-edge-api.mjs
 *   BASE_URL=https://dotwellknown.io node scripts/verify-edge-api.mjs
 *
 * 不写数据：只打 GET 接口 + 无 token 的 POST /api/v2/catalog（预期 401/503）。
 */
const BASE = (process.env.BASE_URL || 'https://dotwellknown.io').replace(/\/+$/, '')

const results = []

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

async function check(name, fn) {
  const started = Date.now()
  try {
    await fn()
    results.push({ name, ok: true, ms: Date.now() - started })
  } catch (err) {
    results.push({ name, ok: false, ms: Date.now() - started, error: err instanceof Error ? err.message : String(err) })
  }
}

async function getJson(path, init) {
  const res = await fetch(`${BASE}${path}`, init)
  const text = await res.text()
  let body = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = null
  }
  return { res, body, text }
}

await check('GET /api/v2 returns service index', async () => {
  const { res, body } = await getJson('/api/v2')
  assert(res.status === 200, `status=${res.status}`)
  assert(body?.ok === true && body?.service === 'dotwellknown-edge-api', 'unexpected body')
  assert(body?.endpoints && typeof body.endpoints === 'object', 'missing endpoints')
})

await check('GET /api/v2/health reports D1 + KV ok', async () => {
  const { res, body } = await getJson('/api/v2/health')
  assert(res.status === 200, `status=${res.status}`)
  assert(body?.ok === true, `ok=${body?.ok}`)
  assert(body?.d1 === 'ok', `d1=${body?.d1}`)
  assert(body?.kv === 'ok', `kv=${body?.kv}`)
})

await check('GET /api/v2/stats returns numeric counts', async () => {
  const { res, body } = await getJson('/api/v2/stats')
  assert(res.status === 200, `status=${res.status}`)
  assert(body?.ok === true, 'ok!=true')
  for (const key of ['leads', 'pendingLeads', 'cachedDomains', 'catalog']) {
    assert(typeof body?.counts?.[key] === 'number', `counts.${key} not number`)
  }
})

await check('GET /api/v2/catalog returns seeded catalog entries', async () => {
  const { res, body } = await getJson('/api/v2/catalog?limit=100')
  assert(res.status === 200, `status=${res.status}`)
  assert(body?.ok === true && Array.isArray(body?.items), 'items missing')
  assert(body.items.some((item) => item.id === 'dotwellknown'), 'seed row dotwellknown missing')
  assert(body.items.every((item) => item.id && item.url), 'catalog item missing fields')
})

await check('GET /api/v2/catalog?kind=agent filters by kind', async () => {
  const { res, body } = await getJson('/api/v2/catalog?kind=agent')
  assert(res.status === 200 && body?.ok === true, `status=${res.status}`)
  assert(body.items.every((item) => item.kind === 'agent'), 'non-agent item returned')
})

await check('GET /api/v2/diagnose-cache validates input', async () => {
  const { res, body } = await getJson('/api/v2/diagnose-cache')
  assert(res.status === 400 && body?.error === 'missing_domain', `status=${res.status} error=${body?.error}`)
})

await check('GET /api/v2/nope returns JSON 404', async () => {
  const { res, body } = await getJson('/api/v2/nope')
  assert(res.status === 404 && body?.error === 'not_found', `status=${res.status}`)
})

await check('OPTIONS /api/v2/leads returns CORS preflight', async () => {
  const res = await fetch(`${BASE}/api/v2/leads`, { method: 'OPTIONS' })
  assert(res.status === 204, `status=${res.status}`)
  assert(res.headers.get('access-control-allow-origin') === '*', 'missing ACAO header')
})

await check('POST /api/v2/catalog without admin token is rejected', async () => {
  const { res, body } = await getJson('/api/v2/catalog', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: 'verify-should-not-write', kind: 'site', name: 'x', url: 'https://example.com' }),
  })
  assert([401, 503].includes(res.status), `status=${res.status}`)
  assert(body?.ok === false, 'expected ok=false')
})

let failed = 0
for (const r of results) {
  if (!r.ok) failed++
  const line = `${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  (${r.ms} ms)${r.ok ? '' : ' -> ' + r.error}`
  console.log(line)
}
console.log(`\n${results.length - failed}/${results.length} passed against ${BASE}`)
process.exit(failed ? 1 : 0)
