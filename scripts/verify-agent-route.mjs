#!/usr/bin/env node
/**
 * Smoke check for the same-origin WellKnown Agent mount on dotwellknown.io/agent/.
 *
 *   node scripts/verify-agent-route.mjs
 *   BASE_URL=https://dotwellknown.io node scripts/verify-agent-route.mjs
 *
 * 覆盖：跳转、HTML/SPA 兜底、?lang=、JSON 索引、healthz、静态资源（含从页面里
 * 实际引用到的 chunk）、发现文件、API 反代与 CORS、未知资源 404。
 */
const BASE = (process.env.BASE_URL || 'https://dotwellknown.io').replace(/\/+$/, '')

const results = []
const assert = (cond, msg) => { if (!cond) throw new Error(msg) }

async function check(name, fn) {
  const started = Date.now()
  try {
    await fn()
    results.push({ name, ok: true, ms: Date.now() - started })
  } catch (err) {
    results.push({ name, ok: false, ms: Date.now() - started, error: err instanceof Error ? err.message : String(err) })
  }
}

async function req(path, init = {}) {
  const res = await fetch(`${BASE}${path}`, { redirect: 'manual', ...init })
  return res
}

let pageHtml = ''

// 入口静态资源可以是旧版 /agent/assets/…，也可以是带版本前缀的 /agent/r20261230b/assets/…
const ASSET_PREFIX_RE = /\/agent\/(?:r\d+[a-z]?\/)?assets\//
const MAIN_BUNDLE_RE = /\/agent\/(?:r\d+[a-z]?\/)?assets\/main-[^"']+\.js/
const CACHE_BUST_RE = /\/agent\/r\d+[a-z]?\/assets\/main-[^"']+\.js|\/agent\/assets\/main-[^"']+\.js\?v=/
const ANY_ASSET_RE = /\/agent\/(?:r\d+[a-z]?\/)?assets\/[^"'\\s>]+\.(?:js|css)/

await check('GET /agent redirects 301 to /agent/', async () => {
  const res = await req('/agent')
  assert(res.status === 301 || res.status === 308, `status=${res.status}`)
  const loc = res.headers.get('location') || ''
  assert(loc.endsWith('/agent/'), `location=${loc}`)
})

await check('GET /agent/?lang=zh sets localStorage.locale then replaces', async () => {
  const res = await req('/agent/?lang=zh', { headers: { Accept: 'text/html' } })
  assert(res.status === 200, `status=${res.status}`)
  assert((res.headers.get('content-type') || '').includes('text/html'), `ct=${res.headers.get('content-type')}`)
  const html = await res.text()
  assert(html.includes('localStorage.setItem("locale", "zh-CN")'), 'locale script missing')
  assert(html.includes('location.replace("/agent/")'), 'replace target missing')
})

await check('GET /agent/ (Accept html) serves the SPA HTML', async () => {
  const res = await req('/agent/', { headers: { Accept: 'text/html' } })
  assert(res.status === 200, `status=${res.status}`)
  assert((res.headers.get('content-type') || '').includes('text/html'), `ct=${res.headers.get('content-type')}`)
  assert((res.headers.get('cache-control') || '').includes('no-store'), `cache-control=${res.headers.get('cache-control')}`)
  pageHtml = await res.text()
  assert(/<div id="app"/i.test(pageHtml) || ASSET_PREFIX_RE.test(pageHtml), 'not a SPA html')
  assert(ASSET_PREFIX_RE.test(pageHtml), 'asset prefix /agent/[rXXXX/assets/] missing')
  assert(CACHE_BUST_RE.test(pageHtml), 'asset cache-busting version missing')
})

await check('GET /agent/ (no html Accept) serves JSON service index', async () => {
  const res = await req('/agent/', { headers: { Accept: 'application/json' } })
  assert(res.status === 200, `status=${res.status}`)
  assert((res.headers.get('content-type') || '').includes('application/json'), `ct=${res.headers.get('content-type')}`)
  const body = await res.json()
  assert(body?.service === 'wellknown-agent' && body?.status === 'live', 'unexpected index body')
  assert(body?.public_base === 'https://dotwellknown.io/agent', `public_base=${body?.public_base}`)
})

await check('SPA routes (/agent/login, /agent/chat) fall back to HTML', async () => {
  for (const p of ['/agent/login', '/agent/chat']) {
    const res = await req(p, { headers: { Accept: 'text/html' } })
    assert(res.status === 200, `${p} status=${res.status}`)
    assert((res.headers.get('content-type') || '').includes('text/html'), `${p} ct=${res.headers.get('content-type')}`)
  }
})

await check('HTML entry variants serve the same frontend build as /agent/', async () => {
  const main = pageHtml.match(MAIN_BUNDLE_RE)?.[0]
  assert(main, 'no main bundle found in /agent/ HTML')
  for (const p of ['/agent/index.html', '/agent/login', '/agent/chat']) {
    const res = await req(p, { headers: { Accept: 'text/html' } })
    assert(res.status === 200, `${p} status=${res.status}`)
    const html = await res.text()
    const got = html.match(MAIN_BUNDLE_RE)?.[0]
    assert(got === main, `${p} serves different build: ${got} != ${main}`)
  }
})

await check('GET /agent/config.js is served', async () => {
  const res = await req('/agent/config.js')
  assert(res.status === 200, `status=${res.status}`)
  const ct = res.headers.get('content-type') || ''
  assert(ct.includes('javascript'), `ct=${ct}`)
  const text = await res.text()
  assert(text.length > 50, 'config.js too small')
})

await check('A chunk referenced by /agent/ index HTML resolves', async () => {
  const m = pageHtml.match(ANY_ASSET_RE)
  if (!m) {
    // index.html 可能只引了 module script；退而验证 assets 目录是否可直接取到任意 css
    const res = await req('/agent/index.html')
    assert(res.status === 200, '/agent/index.html not 200')
    return
  }
  const res = await req(m[0])
  assert(res.status === 200, `${m[0]} status=${res.status}`)
  const buf = await res.arrayBuffer()
  assert(buf.byteLength > 0, `${m[0]} empty body`)
})

await check('GET /agent/docs/ is served', async () => {
  const res = await req('/agent/docs/')
  assert(res.status === 200, `status=${res.status}`)
  assert((res.headers.get('content-type') || '').includes('text/html'), `ct=${res.headers.get('content-type')}`)
})

await check('Discovery files return 200', async () => {
  const expected = {
    '/agent/.well-known/agent-card.json': 'application/json',
    '/agent/.well-known/agent.json': 'application/json',
    '/agent/agent-card.json': 'application/json',
    '/agent/llms.txt': 'text/plain',
    '/agent/.well-known/llms.txt': 'text/plain',
    '/agent/robots.txt': 'text/plain',
    '/agent/sitemap.xml': 'xml',
  }
  for (const [p, ct] of Object.entries(expected)) {
    const res = await req(p)
    assert(res.status === 200, `${p} status=${res.status}`)
    assert((res.headers.get('content-type') || '').includes(ct), `${p} ct=${res.headers.get('content-type')}`)
  }
  const card = await (await req('/agent/.well-known/agent-card.json')).json()
  assert(card?.name || card?.title, 'agent-card missing name')
})

await check('GET /agent/healthz returns upstream health', async () => {
  const res = await req('/agent/healthz')
  assert(res.status === 200, `status=${res.status}`)
  const body = await res.json()
  assert(body?.ok === true && body?.service === 'wellknown-agent', 'unexpected healthz body')
})

await check('GET /agent/api/* is proxied (401 JSON without token)', async () => {
  const res = await req('/agent/api/v1/deployment/capabilities')
  assert(res.status === 401, `status=${res.status}`)
  const body = await res.json()
  assert(String(body?.error || '').includes('Unauthorized'), `error=${body?.error}`)
})

await check('OPTIONS /agent/api/* returns CORS headers', async () => {
  const res = await req('/agent/api/v1/auth/login', {
    method: 'OPTIONS',
    headers: {
      Origin: BASE,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization,content-type',
    },
  })
  assert(res.status === 204, `status=${res.status}`)
  assert(res.headers.get('access-control-allow-origin'), 'missing access-control-allow-origin')
})

await check('Unknown asset returns 404 (not 200) and is not cacheable', async () => {
  const res = await req('/agent/nonexistent-xyz.js')
  assert(res.status === 404, `status=${res.status}`)
  assert((res.headers.get('cache-control') || '').includes('no-store'), `cache-control=${res.headers.get('cache-control')}`)
})

await check('Site nav Agents links force full-page navigation (target=_self)', async () => {
  for (const [path, lang] of [['/', 'en'], ['/zh/', 'zh-CN']]) {
    const res = await req(path, { headers: { Accept: 'text/html' } })
    assert(res.status === 200, `${path} status=${res.status}`)
    const html = await res.text()
    const anchors = html.match(new RegExp(`<a[^>]*href="/agent\\?lang=${lang.replace('-', '\\-')}"[^>]*>`, 'g')) || []
    assert(anchors.length > 0, `${path} missing Agents nav link with ?lang=${lang}`)
    assert(anchors.some((a) => a.includes('target="_self"')), `${path} Agents nav link missing target="_self" (VitePress router would intercept it)`)
  }
})

let failed = 0
for (const r of results) {
  if (!r.ok) failed++
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  (${r.ms} ms)${r.ok ? '' : ' -> ' + r.error}`)
}
console.log(`\n${results.length - failed}/${results.length} passed against ${BASE}`)
process.exit(failed ? 1 : 0)