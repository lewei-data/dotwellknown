#!/usr/bin/env node
/**
 * 中国出海品牌 AI 可见性基准 —— 采集 + 计分
 *
 * 这不是「跑一遍就出结论」的脚本。它做的是一件事：
 * 把「某个中国品牌在一组商业发现型 query 里，被哪些引擎提到、提到几次」变成可复现的数字。
 *
 * 用法：
 *   node scripts/benchmark/collect.mjs --dry                  # 只打印计划，不调 API
 *   node scripts/benchmark/collect.mjs --engines=perplexity   # 只跑一家
 *   node scripts/benchmark/collect.mjs --limit=3              # 只跑前 3 条 query
 *
 * 需要环境变量（按引擎取，缺哪个跳过哪个）：
 *   OPENAI_API_KEY        OPENAI_MODEL=gpt-4.1
 *   PERPLEXITY_API_KEY    PERPLEXITY_MODEL=sonar-pro
 *   GEMINI_API_KEY        GEMINI_MODEL=gemini-2.5-flash
 *   ANTHROPIC_API_KEY     ANTHROPIC_MODEL=claude-sonnet-4-5
 *
 * 各家 API 形态会变。所有适配器都包在 try/catch 里，一家报错不会毁掉整轮采集，
 * 错误会原样记进 run 文件。适配器集中在 PROVIDERS 里，改起来只有一处。
 *
 * 输出：data/benchmark/runs/run-<timestamp>.json，以及同名的 -summary.json
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = 'data/benchmark'
const brands = JSON.parse(readFileSync(join(ROOT, 'brands.json'), 'utf8'))
const querySet = JSON.parse(readFileSync(join(ROOT, 'queries.json'), 'utf8'))

const args = process.argv.slice(2)
const dry = args.includes('--dry')
const limit = Number(args.find((a) => a.startsWith('--limit='))?.split('=')[1] || 0)
const only = args.find((a) => a.startsWith('--engines='))?.split('=')[1]?.split(',') || null
const repeats = Number(args.find((a) => a.startsWith('--repeats='))?.split('=')[1] || querySet.repeats || 1)

const ALL = ['openai', 'perplexity', 'gemini', 'anthropic']
const engines = (only || ALL).filter((e) => e !== 'copilot')

/* ------------------------------------------------------------------ 适配器 */

const PROVIDERS = {
  async openai(prompt, key) {
    const model = process.env.OPENAI_MODEL || 'gpt-4.1'
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
        tools: [{ type: 'web_search' }],
        tool_choice: 'auto'
      })
    })
    if (!res.ok) throw new Error(`openai ${res.status}: ${(await res.text()).slice(0, 200)}`)
    const j = await res.json()
    return {
      text: j.choices?.[0]?.message?.content || '',
      citations: (j.choices?.[0]?.message?.annotations || [])
        .map((a) => a.url_citation?.url)
        .filter(Boolean)
    }
  },

  async perplexity(prompt, key) {
    const model = process.env.PERPLEXITY_MODEL || 'sonar-pro'
    const res = await fetch('https://api.perplexity.ai/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: 'Answer the question directly. List concrete product and brand names, with reasons.' },
          { role: 'user', content: prompt }
        ],
        web_search_options: { search_context_size: 'high' }
      })
    })
    if (!res.ok) throw new Error(`perplexity ${res.status}: ${(await res.text()).slice(0, 200)}`)
    const j = await res.json()
    return {
      text: j.choices?.[0]?.message?.content || '',
      citations: j.citations || (j.search_results || []).map((r) => r.url).filter(Boolean)
    }
  },

  async gemini(prompt, key) {
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash'
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          tools: [{ google_search: {} }]
        })
      }
    )
    if (!res.ok) throw new Error(`gemini ${res.status}: ${(await res.text()).slice(0, 200)}`)
    const j = await res.json()
    const cand = j.candidates?.[0]
    return {
      text: (cand?.content?.parts || []).map((p) => p.text || '').join(''),
      citations: (cand?.groundingMetadata?.groundingChunks || []).map((c) => c.web?.uri).filter(Boolean)
    }
  },

  async anthropic(prompt, key) {
    const model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5'
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model,
        max_tokens: 1024,
        messages: [{ role: 'user', content: prompt }],
        tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }]
      })
    })
    if (!res.ok) throw new Error(`anthropic ${res.status}: ${(await res.text()).slice(0, 200)}`)
    const j = await res.json()
    const blocks = j.content || []
    return {
      text: blocks.filter((b) => b.type === 'text').map((b) => b.text).join('\n'),
      citations: blocks
        .filter((b) => b.type === 'web_search_tool_result')
        .flatMap((b) => (b.content || []).map((c) => c.url))
        .filter(Boolean)
    }
  }
}

const ENV_KEY = {
  openai: 'OPENAI_API_KEY',
  perplexity: 'PERPLEXITY_API_KEY',
  gemini: 'GEMINI_API_KEY',
  anthropic: 'ANTHROPIC_API_KEY'
}

/* -------------------------------------------------------------------- 计分 */

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const patterns = brands.brands.map((b) => ({
  name: b.name,
  category: b.category,
  re: new RegExp(`(^|[^A-Za-z0-9])(${b.aliases.map(esc).join('|')})([^A-Za-z0-9]|$)`, 'i')
}))

function mentions(text) {
  const hits = []
  for (const p of patterns) if (p.re.test(text)) hits.push(p.name)
  return hits
}

function score(runs) {
  const okRuns = runs.filter((r) => r.ok && r.text)
  const byCategory = {}
  const byBrand = {}
  const byEngine = {}
  const citationDomains = {}

  for (const r of okRuns) {
    const found = mentions(r.text)
    const q = querySet.queries.find((x) => x.id === r.queryId)
    const cat = q?.category || 'unknown'

    byCategory[cat] ??= { answers: 0, answersWithChineseBrand: 0 }
    byCategory[cat].answers++
    if (found.length) byCategory[cat].answersWithChineseBrand++

    byEngine[r.engine] ??= { answers: 0, withBrand: 0 }
    byEngine[r.engine].answers++
    if (found.length) byEngine[r.engine].withBrand++

    for (const name of found) {
      byBrand[name] ??= { mentions: 0, engines: new Set() }
      byBrand[name].mentions++
      byBrand[name].engines.add(r.engine)
    }

    for (const c of r.citations || []) {
      try {
        const host = new URL(c).hostname.replace(/^www\./, '')
        citationDomains[host] = (citationDomains[host] || 0) + 1
      } catch {
        /* 忽略坏 URL */
      }
    }
  }

  const answers = okRuns.length
  const withBrand = okRuns.filter((r) => mentions(r.text).length > 0).length

  return {
    generatedAt: new Date().toISOString(),
    sample: { brands: brands.brands.length, queries: querySet.queries.length, repeats, answers },
    headline: {
      mentionRate: answers ? +(withBrand / answers * 100).toFixed(1) : 0
    },
    byCategory: Object.fromEntries(
      Object.entries(byCategory).map(([k, v]) => [k, { ...v, rate: +(v.answersWithChineseBrand / v.answers * 100).toFixed(1) }])
    ),
    byEngine: Object.fromEntries(
      Object.entries(byEngine).map(([k, v]) => [k, { ...v, rate: +(v.withBrand / v.answers * 100).toFixed(1) }])
    ),
    byBrand: Object.fromEntries(
      Object.entries(byBrand)
        .sort((a, b) => b[1].mentions - a[1].mentions)
        .map(([k, v]) => [k, { mentions: v.mentions, engines: [...v.engines] }])
    ),
    citationDomains: Object.entries(citationDomains).sort((a, b) => b[1] - a[1]).slice(0, 30)
  }
}

/* -------------------------------------------------------------------- 主流程 */

function plan() {
  const lines = []
  lines.push(`品牌 ${brands.brands.length} 个 · query ${querySet.queries.length} 条 · 引擎 ${engines.join(', ')} · 每 query 重复 ${repeats} 次`)
  lines.push(`总调用数：${brands.brands.length * 0 + querySet.queries.length * engines.length * repeats}`)
  lines.push('')
  lines.push('缺 key 的引擎会被跳过：')
  for (const e of engines) lines.push(`  ${e.padEnd(11)} ${process.env[ENV_KEY[e]] ? '✓ 有 key' : '✗ 无 key'}`)
  lines.push('')
  const sample = limit ? querySet.queries.slice(0, limit) : querySet.queries
  for (const q of sample) lines.push(`  ${q.id} [${q.category}] ${q.en}`)
  return lines.join('\n')
}

if (dry) {
  console.log(plan())
  process.exit(0)
}

const available = engines.filter((e) => process.env[ENV_KEY[e]])
if (!available.length) {
  console.error('没有任何可用引擎（缺少 API key）。先 --dry 看计划，或配好 key 再跑。')
  process.exit(2)
}

const queries = limit ? querySet.queries.slice(0, limit) : querySet.queries
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
const dir = join(ROOT, 'runs')
if (!existsSync(dir)) mkdirSync(dir, { recursive: true })

const runs = []
let done = 0
const total = queries.length * available.length * repeats

for (const q of queries) {
  for (const engine of available) {
    for (let i = 0; i < repeats; i++) {
      done++
      const prompt = q.en
      try {
        const r = await PROVIDERS[engine](prompt, process.env[ENV_KEY[engine]])
        runs.push({ queryId: q.id, category: q.category, engine, repeat: i + 1, ok: true, ...r })
        console.log(`[${done}/${total}] ${q.id} ${engine} r${i + 1} → ${r.text.length} chars, ${(r.citations || []).length} citations`)
      } catch (err) {
        runs.push({ queryId: q.id, category: q.category, engine, repeat: i + 1, ok: false, error: String(err.message || err) })
        console.log(`[${done}/${total}] ${q.id} ${engine} r${i + 1} → ERROR ${err.message || err}`)
      }
      await new Promise((r) => setTimeout(r, 800))
    }
  }
}

const runFile = join(dir, `run-${stamp}.json`)
writeFileSync(runFile, JSON.stringify({ meta: { engines: available, repeats, startedAt: stamp }, runs }, null, 2))

const summary = score(runs)
const summaryFile = runFile.replace(/\.json$/, '-summary.json')
writeFileSync(summaryFile, JSON.stringify(summary, null, 2))

console.log('')
console.log(`答案 ${summary.sample.answers} 条，中国品牌出现率 ${summary.headline.mentionRate}%`)
console.log(`run:     ${runFile}`)
console.log(`summary: ${summaryFile}`)
