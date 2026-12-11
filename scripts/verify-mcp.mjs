// MCP 端点的本地校验：不起 wrangler，直接调 handleMcp。
// 默认只测协议与 Agent Card；加 --live 才真的抓一个公网站点跑 diagnose_site。

import assert from 'node:assert/strict'
import { handleMcp } from '../src/mcp.mjs'

const ORIGIN = 'https://dotwellknown.io'
const LIVE = process.argv.includes('--live')

const CARD = {
  name: 'DotWellKnown',
  description: 'Agent discoverability audit and Agent Card hosting.',
  url: 'https://dotwellknown.io/a2a',
  version: '0.1.0',
  skills: [{ id: 'geo_readiness_check', name: 'GEO readiness check' }],
}

const env = {
  ASSETS: {
    fetch: async () =>
      new Response(JSON.stringify(CARD), {
        headers: { 'content-type': 'application/json' },
      }),
  },
}

function makeRequest(body, headers = {}) {
  return new Request(`${ORIGIN}/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

async function call(body, headers = {}) {
  const res = await handleMcp(makeRequest(body, headers), env)
  const text = await res.text()
  return { res, body: text ? JSON.parse(text) : null }
}

async function step(name, fn) {
  await fn()
  console.log(`✓ ${name}`)
}

const legacyMeta = {
  protocolVersion: '2025-11-25',
  capabilities: {},
  clientInfo: { name: 'verify-mcp', version: '1.0.0' },
}

const modernMeta = {
  'io.modelcontextprotocol/protocolVersion': '2026-07-28',
  'io.modelcontextprotocol/clientInfo': { name: 'verify-mcp', version: '1.0.0' },
  'io.modelcontextprotocol/clientCapabilities': {},
}

await step('legacy initialize', async () => {
  const { res, body } = await call({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: legacyMeta,
  })
  assert.equal(res.status, 200)
  assert.equal(body.result.protocolVersion, '2025-11-25')
  assert.equal(body.result.serverInfo.name, 'dotwellknown-mcp')
  assert.ok(body.result.capabilities.tools)
})

await step('initialized notification → 202', async () => {
  const res = await handleMcp(
    makeRequest({ jsonrpc: '2.0', method: 'notifications/initialized' }),
    env,
  )
  assert.equal(res.status, 202)
  assert.equal(await res.text(), '')
})

await step('legacy tools/list', async () => {
  const { body } = await call({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/list',
    params: {},
  })
  assert.equal(body.result.tools.length, 2)
  assert.deepEqual(
    body.result.tools.map((t) => t.name),
    ['diagnose_site', 'get_agent_card'],
  )
  assert.ok(!('resultType' in body.result))
})

await step('get_agent_card', async () => {
  const { body } = await call({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name: 'get_agent_card', arguments: {} },
  })
  assert.equal(body.result.isError, false)
  assert.equal(body.result.structuredContent.name, 'DotWellKnown')
})

await step('unknown tool → -32602', async () => {
  const { body } = await call({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: { name: 'nope', arguments: {} },
  })
  assert.equal(body.error.code, -32602)
})

await step('modern server/discover', async () => {
  const { body } = await call({
    jsonrpc: '2.0',
    id: 'd1',
    method: 'server/discover',
    params: { _meta: modernMeta },
  })
  assert.equal(body.result.resultType, 'complete')
  assert.ok(body.result.supportedVersions.includes('2026-07-28'))
  assert.equal(body.result._meta['io.modelcontextprotocol/serverInfo'].name, 'dotwellknown-mcp')
})

await step('modern tools/list → resultType complete', async () => {
  const { body } = await call({
    jsonrpc: '2.0',
    id: 'd2',
    method: 'tools/list',
    params: { _meta: modernMeta },
  })
  assert.equal(body.result.resultType, 'complete')
  assert.equal(body.result.tools.length, 2)
})

await step('GET /mcp → 405', async () => {
  const res = await handleMcp(new Request(`${ORIGIN}/mcp`, { method: 'GET' }), env)
  assert.equal(res.status, 405)
  assert.equal(res.headers.get('allow'), 'POST')
})

await step('OPTIONS /mcp → 204', async () => {
  const res = await handleMcp(new Request(`${ORIGIN}/mcp`, { method: 'OPTIONS' }), env)
  assert.equal(res.status, 204)
})

await step('unsupported modern version → -32022', async () => {
  const { res, body } = await call({
    jsonrpc: '2.0',
    id: 'bad-version',
    method: 'tools/list',
    params: {
      _meta: {
        ...modernMeta,
        'io.modelcontextprotocol/protocolVersion': '1900-01-01',
      },
    },
  })
  assert.equal(res.status, 400)
  assert.equal(body.error.code, -32022)
  assert.ok(body.error.data.supported.includes('2026-07-28'))
})

await step('diagnose_site without url → -32602', async () => {
  const { body } = await call({
    jsonrpc: '2.0',
    id: 'missing-url',
    method: 'tools/call',
    params: { name: 'diagnose_site', arguments: {} },
  })
  assert.equal(body.error.code, -32602)
})

await step('disallowed Origin → 403', async () => {
  const { res } = await call(
    { jsonrpc: '2.0', id: 9, method: 'tools/list', params: {} },
    { origin: 'https://evil.example' },
  )
  assert.equal(res.status, 403)
})

if (LIVE) {
  await step('live diagnose_site(example.com)', async () => {
    const { body } = await call({
      jsonrpc: '2.0',
      id: 'live',
      method: 'tools/call',
      params: {
        name: 'diagnose_site',
        arguments: { url: 'https://example.com', lang: 'en' },
      },
    })
    assert.equal(body.result.isError, false)
    const result = body.result.structuredContent
    assert.equal(typeof result.score, 'number')
    assert.ok(result.score >= 0 && result.score <= 100)
    assert.equal(result.dimensions.length, 6)
    console.log(`  score=${result.score} grade=${result.grade}`)
  })
}

console.log(`\nMCP verify passed${LIVE ? ' (live)' : ''}.`)
