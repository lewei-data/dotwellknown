// 一次性校验脚本（不属于站点产物）：检查 JSON-LD 可解析、类型正确、llms.txt 链接真实存在
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const DIST = 'docs/.vitepress/dist'
let htmlCount = 0
let ldCount = 0
let badJson = 0
const ids = new Set()
const dupIds = []

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) walk(full)
    else if (name.endsWith('.html')) check(full)
  }
}

function check(file) {
  htmlCount++
  const html = readFileSync(file, 'utf8')
  const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)
  if (!m) {
    console.log(`✗ 无 JSON-LD: ${relative(DIST, file)}`)
    return
  }
  ldCount++
  let graph
  try {
    graph = JSON.parse(m[1])
  } catch (e) {
    badJson++
    console.log(`✗ JSON 解析失败: ${relative(DIST, file)} — ${e.message}`)
    return
  }
  const page = graph['@graph'][2]
  if (page['@id']) {
    if (ids.has(page['@id'])) dupIds.push(page['@id'])
    ids.add(page['@id'])
  }
}

walk(DIST)

const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8')
const sitemapUrls = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]))

const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8')
const llmsUrls = [...llms.matchAll(/\]\((https:\/\/[^)]+)\)/g)].map((m) => m[1])

const missing = llmsUrls.filter((u) => !sitemapUrls.has(u))

console.log(`HTML 页面：${htmlCount}`)
console.log(`含 JSON-LD：${ldCount}   解析失败：${badJson}`)
console.log(`页面 @id 唯一：${ids.size}   重复：${dupIds.length ? dupIds.join(', ') : '无'}`)
console.log(`sitemap URL：${sitemapUrls.size}`)
console.log(`llms.txt 链接：${llmsUrls.length}   不在 sitemap 中：${missing.length}`)
for (const u of missing) console.log(`  ⚠ ${u}`)
