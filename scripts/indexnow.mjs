#!/usr/bin/env node
/**
 * IndexNow 主动推送 —— 让 Bing 立刻知道你改了哪一页，而不是等它自己来。
 *
 * 为什么只用它：IndexNow 是全链路里唯一一个「站点主动推、引擎立刻收」的接口。
 * Google 没有对等入口（只能靠 sitemap + Search Console 请求编索引）；GPTBot
 * 这类训练爬虫也没有提交入口。所以这里只做能做的部分。
 *
 * 前置条件（缺一不可）：
 *   1. docs/public/<KEY>.txt 已随站点部署，且线上可访问
 *      https://dotwellknown.io/<KEY>.txt  ← 内容必须正好是 KEY，多余的换行都不行
 *   2. 推送的 URL 必须属于该 host，且返回 200
 *
 * 用法：
 *   npm run docs:build            # 先构建，脚本读 dist/sitemap.xml
 *   npm run indexnow -- --dry-run # 只看要推哪些，不发请求
 *   npm run indexnow              # 真推
 *   npm run indexnow -- --since=2026-12-01        # 只推 lastmod 在此之后的
 *   npm run indexnow -- --urls=https://dotwellknown.io/,https://dotwellknown.io/about
 *
 * 退出码：0 全部成功；1 有失败；2 前置条件不满足。
 */

import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const HOST = 'dotwellknown.io'
const KEY = '19aafd6d620f5b2a5e7d6279ee3db8b4'
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`
const ENDPOINT = 'https://api.indexnow.org/indexnow'
const SITEMAP = resolve('docs/.vitepress/dist/sitemap.xml')
const KEY_FILE = resolve(`docs/public/${KEY}.txt`)

/** IndexNow 单次请求上限 10000 条；切小一点，失败时更容易定位 */
const BATCH = 1000

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const sinceArg = args.find((a) => a.startsWith('--since='))?.slice('--since='.length)
const urlsArg = args.find((a) => a.startsWith('--urls='))?.slice('--urls='.length)

function fail(msg) {
  console.error(`\n✗ ${msg}\n`)
  process.exit(2)
}

/* ---------- 前置检查 ---------- */

if (!existsSync(KEY_FILE)) fail(`缺少密钥文件：${KEY_FILE}`)
const keyFileBody = readFileSync(KEY_FILE, 'utf8').trim()
if (keyFileBody !== KEY) fail(`密钥文件内容不匹配，应为 ${KEY}`)

/* ---------- 取 URL 列表 ---------- */

function urlsFromSitemap() {
  if (!existsSync(SITEMAP)) fail(`找不到 ${SITEMAP}，先跑 npm run docs:build`)
  const xml = readFileSync(SITEMAP, 'utf8')
  const out = []
  for (const block of xml.match(/<url>[\s\S]*?<\/url>/g) ?? []) {
    const loc = block.match(/<loc>\s*([^<\s]+)\s*<\/loc>/)?.[1]
    const lastmod = block.match(/<lastmod>\s*([^<\s]+)\s*<\/lastmod>/)?.[1]
    if (loc) out.push({ loc, lastmod })
  }
  return out
}

let targets = []

if (urlsArg) {
  targets = urlsArg
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((loc) => ({ loc, lastmod: undefined }))
} else {
  targets = urlsFromSitemap()
  if (sinceArg) {
    const since = new Date(sinceArg)
    if (Number.isNaN(since.getTime())) fail(`--since 不是有效日期：${sinceArg}`)
    targets = targets.filter((t) => (t.lastmod ? new Date(t.lastmod) >= since : true))
  }
}

targets = [...new Map(targets.map((t) => [t.loc, t])).values()]

if (targets.length === 0) {
  console.log('没有需要推送的 URL。')
  process.exit(0)
}

/* 只推本 host，且必须是 https —— IndexNow 会直接拒掉其它形式 */
const urlList = targets
  .map((t) => t.loc)
  .filter((u) => {
    try {
      const parsed = new URL(u)
      return parsed.protocol === 'https:' && parsed.hostname === HOST
    } catch {
      return false
    }
  })

if (urlList.length === 0) fail('没有合法的本域 URL 可推送')

console.log(`\nIndexNow · ${HOST}`)
console.log(`密钥位置：${KEY_LOCATION}`)
console.log(`待推送：${urlList.length} 条${dryRun ? '（dry-run，不发送）' : ''}\n`)
for (const u of urlList) console.log(`  ${u}`)

if (dryRun) {
  console.log('\n前置条件提醒：确认线上 https://dotwellknown.io/' + KEY + '.txt 已可访问（返回 200 且内容等于密钥）。\n')
  process.exit(0)
}

/* ---------- 分批推送 ---------- */

async function push(batch) {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host: HOST,
      key: KEY,
      keyLocation: KEY_LOCATION,
      urlList: batch
    })
  })

  const body = await res.text().catch(() => '')
  return { status: res.status, ok: res.status === 200 || res.status === 202, body: body.trim() }
}

const statusHint = {
  200: '已接收',
  202: '已接收，等待校验',
  400: '请求格式错误',
  403: '密钥校验失败 —— 线上密钥文件没部署好，或内容不等于密钥',
  422: 'URL 不属于该 host 或格式非法',
  429: '请求过多，稍后重试'
}

let failures = 0

for (let i = 0; i < urlList.length; i += BATCH) {
  const batch = urlList.slice(i, i + BATCH)
  const label = `[${i + 1}-${i + batch.length}/${urlList.length}]`
  try {
    const r = await push(batch)
    const hint = statusHint[r.status] ?? ''
    console.log(`${label} HTTP ${r.status} ${hint}${r.body ? ` · ${r.body.slice(0, 200)}` : ''}`)
    if (!r.ok) failures++
  } catch (err) {
    console.log(`${label} 请求失败：${err.message}`)
    failures++
  }
}

console.log('')
if (failures > 0) {
  console.error(`✗ ${failures} 个批次失败。403 通常是密钥文件还没部署上线。\n`)
  process.exit(1)
}
console.log('✓ 全部批次已提交。Bing / Yandex 等参与方会在数分钟到数小时内重新抓取。\n')
