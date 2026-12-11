#!/usr/bin/env node
/**
 * 部署后抓取自检 —— 确认"机器能读到这个站"，而不是"浏览器能打开"。
 *
 * 查四件事：
 *   1. 关键端点是否 200，内容类型对不对（robots / sitemap / llms.txt / agent-card / feed）
 *   2. 各家爬虫 UA 请求首页是否都被放行（Cloudflare 的机器人规则最容易在这里误伤）
 *   3. sitemap 的 URL 数量与 lastmod 分布（全站同一个时间 = lastmod 失效）
 *   4. 首页的 title / canonical / JSON-LD / hreflang 是否齐全
 *
 * 用法：npm run crawl-check
 *       SITE=https://预览域名 npm run crawl-check
 * 退出码：0 全部通过；1 有关键项失败。
 */

const SITE = (process.env.SITE ?? 'https://dotwellknown.io').replace(/\/$/, '')
const TIMEOUT = 20000

const UAS = [
  ['Googlebot', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'],
  ['Bingbot', 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)'],
  ['Baiduspider', 'Mozilla/5.0 (compatible; Baiduspider/2.0; +http://www.baidu.com/search/spider.html)'],
  ['Sogou', 'Sogou web spider/4.0(+http://www.sogou.com/docs/help/webmasters.htm#07)'],
  ['360Spider', 'Mozilla/5.0 (Windows NT 6.1; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/38.0.2125.111 Safari/537.36 360Spider'],
  ['Bytespider', 'Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)'],
  ['GPTBot', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot'],
  ['OAI-SearchBot', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot'],
  ['ClaudeBot', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ClaudeBot/1.0; +claudebot@anthropic.com'],
  ['PerplexityBot', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)'],
  ['Applebot', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1.1 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)']
]

const ENDPOINTS = [
  ['/', 'text/html'],
  ['/robots.txt', 'text/plain'],
  ['/sitemap.xml', 'xml'],
  ['/llms.txt', 'text/plain'],
  ['/.well-known/agent-card.json', 'json'],
  ['/reports.json', 'json'],
  ['/reports/feed.xml', 'xml']
]

let failures = 0
const ok = (msg) => console.log(`  \u2713 ${msg}`)
const bad = (msg) => {
  failures++
  console.log(`  \u2717 ${msg}`)
}
const note = (msg) => console.log(`    ${msg}`)

async function get(path, ua) {
  const res = await fetch(`${SITE}${path}`, {
    redirect: 'follow',
    headers: { 'user-agent': ua ?? UAS[0][1], accept: '*/*' },
    signal: AbortSignal.timeout(TIMEOUT)
  })
  const body = await res.text()
  return { status: res.status, type: res.headers.get('content-type') ?? '', body }
}

console.log(`\nDotWellKnown · 抓取自检\n站点 ${SITE}\n时间 ${new Date().toISOString()}\n`)

/* ---------- 1. 端点 ---------- */
console.log('[1] 关键端点')
for (const [path, expect] of ENDPOINTS) {
  try {
    const r = await get(path)
    const good = r.status === 200 && r.type.includes(expect)
    const size = `${(r.body.length / 1024).toFixed(1)} KB`
    good ? ok(`${path.padEnd(28)} ${r.status}  ${r.type.split(';')[0]}  ${size}`)
        : bad(`${path.padEnd(28)} ${r.status}  ${r.type}`)
  } catch (err) {
    bad(`${path.padEnd(28)} 请求失败：${err.message}`)
  }
}

/* ---------- 2. 爬虫 UA ---------- */
console.log('\n[2] 爬虫 UA 放行')
for (const [name, ua] of UAS) {
  try {
    const r = await get('/', ua)
    r.status === 200 ? ok(`${name.padEnd(15)} 200`) : bad(`${name.padEnd(15)} ${r.status}（被拦了，查 Cloudflare 的机器人规则）`)
  } catch (err) {
    bad(`${name.padEnd(15)} 请求失败：${err.message}`)
  }
}

/* ---------- 3. sitemap ---------- */
console.log('\n[3] sitemap')
let sitemapBody = ''
try {
  sitemapBody = (await get('/sitemap.xml')).body
  const locs = [...sitemapBody.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1])
  const lastmods = [...sitemapBody.matchAll(/<lastmod>\s*([^<\s]+)\s*<\/lastmod>/g)].map((m) => m[1])
  const unique = [...new Set(lastmods)].sort()
  ok(`${locs.length} 条 URL，${unique.length} 个不同的 lastmod`)
  if (unique.length === 1 && locs.length > 1) {
    bad('所有页面 lastmod 相同 —— 说明构建机是浅克隆且没有 lastmod.json，这个字段会被检索管线忽略')
  } else {
    note(`${unique[0] ?? '—'} … ${unique[unique.length - 1] ?? '—'}`)
  }
  const future = lastmods.filter((d) => Date.parse(d) > Date.now() + 864e5)
  future.length ? bad(`有 ${future.length} 条 lastmod 在未来，会被判为不可信`) : ok('没有未来日期')
  const alts = [...sitemapBody.matchAll(/hreflang="([^"]+)"/g)].map((m) => m[1])
  alts.length ? ok(`hreflang 备用版本 ${alts.length} 条`) : bad('sitemap 里没有 hreflang 标注')
} catch (err) {
  bad(`读取失败：${err.message}`)
}

/* ---------- 4. 首页标记 ---------- */
console.log('\n[4] 首页标记')
try {
  const html = (await get('/')).body
  const titleMatch = html.match(/<title>([^<]*)<\/title>/)
  if (titleMatch) {
    ok(`title：${titleMatch[1]}`)
  } else {
    bad('缺少 <title>')
  }

  const canonical = html.match(/rel="canonical"[^>]*href="([^"]+)"/)
  if (canonical) {
    ok(`canonical：${canonical[1]}`)
  } else {
    bad('缺少 canonical')
  }

  const ld = [...html.matchAll(/application\/ld\+json/g)].length
  if (ld > 0) {
    ok(`JSON-LD：${ld} 段`)
  } else {
    bad('缺少 JSON-LD')
  }

  if (/hreflang="zh-CN"/.test(html)) {
    ok('hreflang 中文备用存在')
  } else {
    bad('首页缺少 hreflang')
  }

  if (/<html[^>]*lang="en/.test(html)) {
    ok('<html lang="en…">')
  } else {
    note('未识别到 <html lang>')
  }
} catch (err) {
  bad(`读取失败：${err.message}`)
}

/* ---------- 5. robots ---------- */
console.log('\n[5] robots.txt')
try {
  const robots = (await get('/robots.txt')).body
  if (/sitemap:\s*https:\/\/dotwellknown\.io\/sitemap\.xml/i.test(robots)) {
    ok('Sitemap 指令指向本域 sitemap')
  } else {
    bad('robots.txt 里没有正确的 Sitemap 指令')
  }
  const agents = [...robots.matchAll(/^user-agent:\s*(\S+)/gim)].map((m) => m[1])
  ok(`共 ${agents.length} 条 User-agent 段`)
} catch (err) {
  bad(`读取失败：${err.message}`)
}

console.log('')
if (failures) {
  console.error(`\u2717 ${failures} 项未通过\n`)
  process.exit(1)
}
console.log('\u2713 全部通过\n')
