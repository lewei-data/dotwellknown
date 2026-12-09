/**
 * 31.208 兜底服务 —— 和 Worker 跑同一份 src/diagnose.mjs。
 *
 * 用法：
 *   node src/server.mjs                     # 只提供 /api/diagnose
 *   PORT=8080 STATIC_DIR=docs/.vitepress/dist node src/server.mjs   # 顺带托管静态站
 *
 * 前面挂 nginx 把 80/443 反代到 PORT 即可。之所以要这台机器：
 * Worker 只能发 HTTP 请求，遇到需要固定出口 IP、或者要绕开某些区域网络限制的目标站，
 * 走自己的机房更稳。两边的判定逻辑是同一份代码，结果应当一致。
 */

import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { createServer } from 'node:http'
import { diagnose } from './diagnose.mjs'

const PORT = Number(process.env.PORT || 8787)
const STATIC_DIR = process.env.STATIC_DIR ? resolve(process.env.STATIC_DIR) : ''

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2'
}

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS })
  res.end(JSON.stringify(body))
}

async function handleDiagnose(req, res, url) {
  let target = url.searchParams.get('url') || ''
  if (!target && req.method === 'POST') {
    try {
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
      target = body.url || ''
    } catch {
      /* ignore */
    }
  }
  const lang = url.searchParams.get('lang') === 'zh' ? 'zh' : 'en'
  if (!target) return sendJson(res, 400, { error: 'missing_url', hint: 'GET /api/diagnose?url=example.com' })

  try {
    const result = await diagnose(target, { lang })
    sendJson(res, 200, result)
  } catch (err) {
    sendJson(res, 400, { error: 'diagnose_failed', message: err instanceof Error ? err.message : String(err) })
  }
}

async function serveStatic(pathname, res) {
  const rel = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '')
  const base = join(STATIC_DIR, rel)
  if (!base.startsWith(STATIC_DIR)) return notFound(res)

  const candidates = rel.endsWith('/')
    ? [join(base, 'index.html')]
    : [base, base + '.html', join(base, 'index.html')]

  for (const file of candidates) {
    try {
      const s = await stat(file)
      if (s.isFile()) {
        res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' })
        return createReadStream(file).pipe(res)
      }
    } catch {
      /* try next */
    }
  }
  return notFound(res)
}

async function notFound(res) {
  if (STATIC_DIR) {
    try {
      const s = await stat(join(STATIC_DIR, '404.html'))
      if (s.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' })
        return createReadStream(join(STATIC_DIR, '404.html')).pipe(res)
      }
    } catch {
      /* fall through */
    }
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
  res.end('not found')
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)

  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS)
    return res.end()
  }
  if (url.pathname === '/healthz') return sendJson(res, 200, { ok: true, uptime: process.uptime() })
  if (url.pathname === '/api/diagnose' || url.pathname === '/api/diagnose/') {
    return handleDiagnose(req, res, url)
  }
  if (STATIC_DIR) return serveStatic(url.pathname, res)
  return sendJson(res, 404, { error: 'not_found', hint: 'set STATIC_DIR to serve the site as well' })
})

server.listen(PORT, () => {
  console.log(`[diagnose] listening on :${PORT}${STATIC_DIR ? `  static=${STATIC_DIR}` : ''}`)
})
