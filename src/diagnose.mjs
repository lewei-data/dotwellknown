/**
 * 诊断核心 —— 纯 ESM，不依赖 Cloudflare 运行时。
 *
 * 同一份逻辑跑在两个地方：
 *   src/index.ts      Cloudflare Worker（首选）
 *   src/server.mjs    31.208 上的 Node 服务（兜底；80/443 由 nginx 转发）
 *
 * 设计约束：
 *   1. 只发 GET，不跟随到非 http(s) 的跳转；
 *   2. 所有请求并发发出，单请求 8 秒超时，避免一个死站拖垮整次诊断；
 *   3. 拒绝私网/环回地址，禁止非 80/443 端口——公网工具不该成为 SSRF 跳板；
 *   4. 不抓取需要登录的页面，也不执行 JavaScript：这恰好就是 AI 爬虫的视角。
 */

export const AI_BOTS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'PerplexityBot',
  'Google-Extended',
  'CCBot',
  'Bytespider'
]

const UA_BOT = 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.0; +https://openai.com/gptbot'
const UA_SELF = 'DotWellKnown-Diagnostic/1.0 (+https://dotwellknown.io/diagnostic)'
const TIMEOUT_MS = 8000
const MAX_BYTES = 2 * 1024 * 1024

const PRIVATE_HOST = /^(localhost$|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.0\.0\.0$|\[::1\]$)/i

/* ------------------------------------------------------------------ 归一化 */

export function normalizeTarget(input) {
  if (!input || typeof input !== 'string') throw new Error('url is required')
  let raw = input.trim()
  if (!/^https?:\/\//i.test(raw)) raw = 'https://' + raw
  let u
  try {
    u = new URL(raw)
  } catch {
    throw new Error('无法解析这个地址，检查一下域名有没有打错')
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('只支持 http/https')
  if (PRIVATE_HOST.test(u.hostname)) throw new Error('内网地址不允许诊断')
  if (u.port && u.port !== '80' && u.port !== '443') throw new Error('只支持 80 / 443 端口')
  return u
}

/* --------------------------------------------------------------------- 抓取 */

async function get(url, ua, accept) {
  const res = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    headers: {
      'user-agent': ua,
      accept: accept || 'text/html,application/xhtml+xml,application/xml,text/plain,application/json;q=0.9,*/*;q=0.8',
      'accept-language': 'en-US,en;q=0.9'
    },
    signal: AbortSignal.timeout(TIMEOUT_MS)
  })
  const contentType = res.headers.get('content-type') || ''
  const lenHeader = Number(res.headers.get('content-length') || 0)
  let body = ''
  if (res.status < 400 && (!lenHeader || lenHeader <= MAX_BYTES)) {
    try {
      body = (await res.text()).slice(0, MAX_BYTES)
    } catch {
      body = ''
    }
  }
  return {
    status: res.status,
    ok: res.ok,
    contentType,
    bytes: lenHeader || body.length,
    headers: res.headers,
    body
  }
}

/* ------------------------------------------------------------------- 提取 */

function htmlMetrics(html) {
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim()
  return {
    textChars: text.length,
    h1: (html.match(/<h1[\s>]/gi) || []).length,
    title: (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [, ''])[1].trim().slice(0, 200),
    noindex: /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html)
  }
}

function extractJsonLdTypes(html) {
  const types = new Set()
  const blocks = []
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  let m
  while ((m = re.exec(html))) {
    try {
      const obj = JSON.parse(m[1].trim())
      blocks.push(obj)
      collectTypes(obj, types)
    } catch {
      /* 单个块坏了不影响其它块 */
    }
  }
  return { types: [...types], count: blocks.length }
}

function collectTypes(node, out) {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    for (const item of node) collectTypes(item, out)
    return
  }
  const t = node['@type']
  if (typeof t === 'string') out.add(t)
  else if (Array.isArray(t)) for (const x of t) if (typeof x === 'string') out.add(x)
  for (const key of ['@graph', 'mainEntity', 'itemListElement', 'hasPart']) {
    if (node[key]) collectTypes(node[key], out)
  }
}

function parseRobots(text) {
  const groups = []
  let cur = null
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim()
    if (!line) continue
    const i = line.indexOf(':')
    if (i < 0) continue
    const key = line.slice(0, i).trim().toLowerCase()
    const value = line.slice(i + 1).trim()
    if (key === 'user-agent') {
      if (!cur || cur.closed) {
        cur = { agents: [], rules: [], closed: false }
        groups.push(cur)
      }
      cur.agents.push(value.toLowerCase())
    } else if (key === 'disallow' || key === 'allow') {
      if (cur) cur.rules.push({ type: key, path: value })
    } else if (key === 'sitemap') {
      // 单独的 sitemap 指令不进组
    } else if (cur) {
      cur.closed = true
    }
  }
  const sitemaps = [...text.matchAll(/^\s*sitemap\s*:\s*(\S+)/gim)].map((m) => m[1])
  return { groups, sitemaps }
}

function blockedFor(bot, groups) {
  const lower = bot.toLowerCase()
  const specific = groups.filter((g) => g.agents.includes(lower))
  const wildcard = groups.filter((g) => g.agents.includes('*'))
  const use = specific.length ? specific : wildcard
  for (const g of use) {
    for (const r of g.rules) {
      if (r.type === 'disallow' && (r.path === '/' || r.path === '/*' || r.path === '')) return true
    }
  }
  return false
}

/* ------------------------------------------------------------------- 评分 */

const T = {
  readable: {
    en: 'AI-readable HTML',
    zh: 'AI 可读性'
  },
  robots: { en: 'robots.txt for AI bots', zh: 'AI 爬虫许可' },
  structured: { en: 'Structured data (JSON-LD)', zh: '结构化数据' },
  sitemap: { en: 'Sitemap', zh: '站点地图' },
  llms: { en: 'llms.txt', zh: 'llms.txt' },
  agentCard: { en: 'Agent Card', zh: 'Agent Card' }
}

function dim(id, score, weight, status, evidence, notes) {
  return { id, label: T[id], score: Math.max(0, Math.min(100, Math.round(score))), weight, status, evidence, notes }
}

function looksLikeHtml(text) {
  const head = (text || '').trimStart().slice(0, 40).toLowerCase()
  return head.startsWith('<!doctype') || head.startsWith('<html') || head.startsWith('<head') || head.startsWith('<body')
}

function statusOf(score) {
  if (score >= 85) return 'pass'
  if (score >= 50) return 'warn'
  return 'fail'
}

/* --------------------------------------------------------------- 主流程 */

export async function diagnose(input, options = {}) {
  const lang = options.lang === 'zh' ? 'zh' : 'en'
  const u = normalizeTarget(input)
  const origin = u.origin
  const pageUrl = u.href

  const [pageR, robotsR, sitemapR, llmsR, cardR, cardLegacyR] = await Promise.allSettled([
    get(pageUrl, UA_BOT),
    get(origin + '/robots.txt', UA_SELF, 'text/plain'),
    get(origin + '/sitemap.xml', UA_SELF, 'application/xml,text/xml,text/plain'),
    get(origin + '/llms.txt', UA_SELF, 'text/plain'),
    get(origin + '/.well-known/agent-card.json', UA_SELF, 'application/json'),
    get(origin + '/.well-known/agent.json', UA_SELF, 'application/json')
  ])

  const val = (r) => (r.status === 'fulfilled' ? r.value : null)
  const page = val(pageR)
  const robots = val(robotsR)
  const sitemap = val(sitemapR)
  const llms = val(llmsR)
  const card = val(cardR)
  const cardLegacy = val(cardLegacyR)

  /* 1. 可读性 */
  let readableScore = 0
  const readableNotes = []
  const challenge = page?.headers?.get('cf-mitigated')
  const evidence = {
    httpStatus: page?.status ?? null,
    bytes: page?.bytes ?? 0,
    textChars: 0,
    h1: 0,
    title: '',
    cdnChallenge: challenge || null
  }
  if (!page) {
    readableNotes.push({ en: 'The page did not respond within 8 seconds.', zh: '页面在 8 秒内没有响应。' })
  } else if (page.status >= 400) {
    readableNotes.push({
      en: `Homepage returned HTTP ${page.status} to a GPTBot user agent.${challenge ? ' A CDN challenge (cf-mitigated) was present.' : ''}`,
      zh: `以 GPTBot 身份请求首页返回 HTTP ${page.status}。${challenge ? ' 响应里带了 CDN 挑战标记（cf-mitigated）。' : ''}`
    })
  } else {
    const m = htmlMetrics(page.body)
    Object.assign(evidence, { textChars: m.textChars, h1: m.h1, title: m.title })
    if (m.noindex) {
      readableNotes.push({ en: 'The page is marked noindex.', zh: '页面标了 noindex。' })
    }
    if (m.textChars < 200) {
      readableScore = 10
      readableNotes.push({
        en: 'Almost no body text reached us. This is what a JavaScript-only page looks like to a crawler.',
        zh: '正文几乎为空。这就是纯 JS 渲染的站在爬虫眼里的样子。'
      })
    } else if (m.textChars < 800) {
      readableScore = 55
      readableNotes.push({
        en: `Only ${m.textChars} characters of body text in the first response. Thin, but readable.`,
        zh: `首屏响应里只有 ${m.textChars} 个字符的正文。偏薄，但能读。`
      })
    } else {
      readableScore = 100
      readableNotes.push({
        en: `${m.textChars} characters of body text available without JavaScript.`,
        zh: `不执行 JavaScript 也能拿到 ${m.textChars} 个字符的正文。`
      })
    }
    if (m.h1 === 0 && readableScore > 0) {
      readableScore = Math.min(readableScore, 80)
      readableNotes.push({ en: 'No <h1> on the page.', zh: '页面没有 <h1>。' })
    }
  }

  /* 2. robots */
  let robotsScore = 0
  const robotsNotes = []
  const blocked = []
  const robotsEvidence = { status: robots?.status ?? null, explicitGroups: 0, sitemaps: [] }
  const robotsSoft = robots && robots.status < 400 && looksLikeHtml(robots.body)
  if (!robots || robots.status >= 400 || robotsSoft) {
    robotsScore = 60
    robotsEvidence.status = !robots || robots.status >= 400 ? (robots?.status ?? 'no response') : 'html page (soft 404)'
    robotsNotes.push({
      en: robotsSoft
        ? 'The /robots.txt path returns an HTML page with status 200 — a soft 404. Treat it as no robots.txt.'
        : 'No robots.txt. Crawlers fall back to allow-all, which works but gives you no control.',
      zh: robotsSoft
        ? '请求 /robots.txt 返回的是一个状态 200 的 HTML 页面——软 404。等同于没有 robots.txt。'
        : '没有 robots.txt。爬虫默认全放行，能用，但你没有控制权。'
    })
  } else {
    const parsed = parseRobots(robots.body)
    robotsEvidence.sitemaps = parsed.sitemaps
    for (const g of parsed.groups) if (!g.agents.includes('*')) robotsEvidence.explicitGroups++
    for (const bot of AI_BOTS) if (blockedFor(bot, parsed.groups)) blocked.push(bot)
    const blockAll = blocked.includes('GPTBot') && blocked.includes('ClaudeBot') && blocked.includes('PerplexityBot')
    if (blockAll) robotsScore = 0
    else if (blocked.length >= 3) robotsScore = 30
    else if (blocked.length > 0) robotsScore = 70
    else robotsScore = 100
    robotsEvidence.blocked = blocked
    robotsNotes.push(
      blocked.length
        ? {
            en: `Blocked for: ${blocked.join(', ')}.`,
            zh: `被拦的爬虫：${blocked.join('、')}。`
          }
        : {
            en: 'No AI crawler is disallowed at the root.',
            zh: '没有任何 AI 爬虫在根路径被禁。'
          }
    )
  }

  /* 3. 结构化数据 */
  let structuredScore = 0
  const structuredNotes = []
  const ld = page && page.status < 400 ? extractJsonLdTypes(page.body) : { types: [], count: 0 }
  const structuredEvidence = { blocks: ld.count, types: ld.types.slice(0, 20) }
  const hasOrg = ld.types.some((t) => /Organization|Corporation|LocalBusiness/.test(t))
  const hasSite = ld.types.some((t) => /WebSite/.test(t))
  const hasPage = ld.types.some((t) => /Article|WebPage|FAQPage|HowTo|Product|Service/.test(t))
  if (ld.count === 0) {
    structuredScore = 0
    structuredNotes.push({ en: 'No JSON-LD at all.', zh: '完全没有 JSON-LD。' })
  } else {
    structuredScore = 40
    if (hasOrg) structuredScore += 25
    if (hasSite) structuredScore += 20
    if (hasPage) structuredScore += 15
    structuredNotes.push({
      en: `Found ${ld.count} block(s): ${ld.types.slice(0, 8).join(', ') || 'no recognisable @type'}.`,
      zh: `找到 ${ld.count} 个块：${ld.types.slice(0, 8).join('、') || '没有可识别的 @type'}。`
    })
    if (!hasOrg)
      structuredNotes.push({ en: 'No Organization node — the entity has no stable @id.', zh: '没有 Organization 节点——实体没有稳定的 @id。' })
  }

  /* 4. sitemap */
  let sitemapScore = 0
  const sitemapNotes = []
  let sitemapUrls = 0
  let lastmod = 0
  const sitemapEvidence = { status: sitemap?.status ?? null, urls: 0, hasLastmod: false }
  if (sitemap && sitemap.status < 400) {
    sitemapUrls = (sitemap.body.match(/<loc>/g) || []).length
    lastmod = (sitemap.body.match(/<lastmod>/g) || []).length
    sitemapEvidence.urls = sitemapUrls
    sitemapEvidence.hasLastmod = lastmod > 0
    sitemapScore = sitemapUrls === 0 ? 0 : lastmod > 0 ? 100 : 70
    sitemapNotes.push({
      en: `${sitemapUrls} URLs, ${lastmod} with lastmod.`,
      zh: `${sitemapUrls} 条 URL，其中 ${lastmod} 条带 lastmod。`
    })
  } else {
    sitemapNotes.push({ en: 'No sitemap.xml at the root.', zh: '根路径没有 sitemap.xml。' })
    if (robotsEvidence.sitemaps.length)
      sitemapNotes.push({
        en: `robots.txt points to ${robotsEvidence.sitemaps.length} sitemap(s); check those separately.`,
        zh: `robots.txt 里声明了 ${robotsEvidence.sitemaps.length} 个 sitemap，需要单独核对。`
      })
  }

  /* 5. llms.txt */
  let llmsScore = 0
  const llmsNotes = []
  const llmsEvidence = { status: llms?.status ?? null, bytes: 0, links: 0 }
  const llmsReal =
    llms &&
    llms.status < 400 &&
    llms.body.length > 0 &&
    !looksLikeHtml(llms.body) &&
    (/text\/plain|text\/markdown|text\/x-markdown/i.test(llms.contentType) || llms.body.trimStart().startsWith('#'))
  if (llmsReal) {
    const links = (llms.body.match(/\]\(https?:\/\//g) || []).length
    llmsEvidence.bytes = llms.body.length
    llmsEvidence.links = links
    llmsScore = llms.body.length < 200 ? 50 : 100
    llmsNotes.push({ en: `${llms.body.length} bytes, ${links} links.`, zh: `${llms.body.length} 字节，${links} 条链接。` })
  } else {
    if (llms && llms.status < 400 && llms.body.length > 0)
      llmsNotes.push({
        en: 'The /llms.txt path returns an HTML page (soft 404) — that is not an llms.txt.',
        zh: '请求 /llms.txt 返回的是 HTML 页面（软 404）——那不算 llms.txt。'
      })
    llmsNotes.push({
      en: 'No llms.txt. Note: most retrieval bots never ask for it — this is a cheap extra, not a lever.',
      zh: '没有 llms.txt。提醒：多数检索爬虫根本不会来取它——这是廉价加分项，不是杠杆。'
    })
  }

  /* 6. Agent Card */
  let cardScore = 0
  const cardNotes = []
  const chosen = card && card.status < 400 ? card : cardLegacy && cardLegacy.status < 400 ? cardLegacy : null
  const cardEvidence = {
    status: card?.status ?? null,
    legacyStatus: cardLegacy?.status ?? null,
    name: null,
    skills: 0,
    fields: []
  }
  if (chosen) {
    try {
      const json = JSON.parse(chosen.body)
      cardEvidence.name = json.name || null
      cardEvidence.skills = Array.isArray(json.skills) ? json.skills.length : 0
      const required = ['name', 'description', 'url', 'version', 'skills']
      cardEvidence.fields = required.filter((k) => json[k] !== undefined)
      const missing = required.filter((k) => json[k] === undefined)
      cardScore = missing.length === 0 ? 100 : missing.length <= 2 ? 60 : 30
      cardNotes.push({
        en: `Agent Card found${json.name ? `: ${json.name}` : ''}, ${cardEvidence.skills} skill(s).${missing.length ? ` Missing: ${missing.join(', ')}.` : ''}`,
        zh: `找到 Agent Card${json.name ? `：${json.name}` : ''}，${cardEvidence.skills} 个 skill。${missing.length ? `缺字段：${missing.join('、')}。` : ''}`
      })
    } catch {
      cardScore = 10
      cardNotes.push({ en: 'The file exists but is not valid JSON.', zh: '文件在，但不是合法 JSON。' })
    }
  } else {
    cardNotes.push({
      en: 'No /.well-known/agent-card.json. Nobody can call you by protocol, only by scraping.',
      zh: '没有 /.well-known/agent-card.json。没有谁能按协议调用你，只能靠抓页面。'
    })
  }

  /* 汇总 */
  const dimensions = [
    dim('readable', readableScore, 30, statusOf(readableScore), evidence, readableNotes),
    dim('robots', robotsScore, 20, statusOf(robotsScore), robotsEvidence, robotsNotes),
    dim('structured', structuredScore, 20, statusOf(structuredScore), structuredEvidence, structuredNotes),
    dim('sitemap', sitemapScore, 10, statusOf(sitemapScore), sitemapEvidence, sitemapNotes),
    dim('llms', llmsScore, 5, statusOf(llmsScore), llmsEvidence, llmsNotes),
    dim('agentCard', cardScore, 15, statusOf(cardScore), cardEvidence, cardNotes)
  ]

  const score = Math.round(dimensions.reduce((sum, d) => sum + d.score * d.weight / 100, 0))
  const grade = score >= 85 ? 'A' : score >= 70 ? 'B' : score >= 55 ? 'C' : score >= 40 ? 'D' : 'F'

  const verdict = {
    en:
      grade === 'A'
        ? 'Retrievable and callable. The remaining work is entity strength, not plumbing.'
        : grade === 'B'
        ? 'Mostly readable. Fix the failing checks and you are in the retrieval pool.'
        : grade === 'C'
        ? 'Partially visible. A crawler can get in, but it does not get enough to cite you confidently.'
        : 'Largely invisible to AI retrieval. Start with the first failing check, not with content.',
    zh:
      grade === 'A'
        ? '既拿得到，也调得动。剩下的工作是实体强度，不是技术管线。'
        : grade === 'B'
        ? '大体可读。把失败项修掉就进检索池了。'
        : grade === 'C'
        ? '部分可见。爬虫进得来，但拿到的东西不足以让它有把握地引用你。'
        : '对 AI 检索基本不可见。从第一个失败项开始，不要先写内容。'
  }

  const next = []
  if (readableScore < 70)
    next.push({ en: 'Make the body text appear in the first HTML response — server-side render or pre-render.', zh: '让正文出现在第一次 HTML 响应里——上 SSR 或预渲染。' })
  if (blocked.length)
    next.push({ en: `Remove the root Disallow for: ${blocked.join(', ')}.`, zh: `去掉针对 ${blocked.join('、')} 的根路径 Disallow。` })
  if (structuredScore < 70)
    next.push({ en: 'Add an Organization node with a stable @id, plus a WebSite node.', zh: '加一个带稳定 @id 的 Organization 节点，再加一个 WebSite 节点。' })
  if (sitemapScore < 70)
    next.push({ en: 'Publish /sitemap.xml with lastmod and submit it in Bing Webmaster Tools.', zh: '发布带 lastmod 的 /sitemap.xml，并提交到 Bing Webmaster Tools。' })
  if (cardScore < 100)
    next.push({ en: 'Publish a conformant Agent Card at /.well-known/agent-card.json.', zh: '在 /.well-known/agent-card.json 上发布一份合规的 Agent Card。' })
  if (!next.length)
    next.push({ en: 'Move from plumbing to entity building: Wikidata, third-party listings, consistent naming.', zh: '从管线转到实体建设：Wikidata、第三方目录、命名一致性。' })

  return {
    target: pageUrl,
    origin,
    checkedAt: new Date().toISOString(),
    score,
    grade,
    verdict,
    dimensions,
    next
  }
}

/* ------------------------------------------------------------- 一句话摘要 */

export function summarize(result) {
  return `DotWellKnown diagnostic: ${result.origin} scores ${result.score}/100 (${result.grade}).`
}

export { T as LABELS }
