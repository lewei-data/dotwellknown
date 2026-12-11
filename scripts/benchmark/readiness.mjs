#!/usr/bin/env node
// AI readiness index for the 50-brand sample.
// Uses the same checks as /api/diagnose, but needs no model API keys:
// every number here comes from an HTTP fetch of the public site.

import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { diagnose } from '../../src/diagnose.mjs'
import { computeIndices, summarizeIndices } from './indices.mjs'

const args = process.argv.slice(2)
const getArg = (name, fallback) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.split('=')[1] : fallback
}

const CONCURRENCY = Number(getArg('concurrency', 6))
const LIMIT = Number(getArg('limit', 0)) || Infinity
const DATE = getArg('date', new Date().toISOString().slice(0, 10))
const OUT = getArg('out', `data/benchmark/readiness-${DATE}.json`)

const ORG_TYPES = new Set([
  'Organization', 'Corporation', 'LocalBusiness', 'OnlineStore', 'Store',
  'Brand', 'NGO', 'EducationalOrganization', 'GovernmentOrganization',
])

const brands = JSON.parse(await readFile('data/benchmark/brands.json', 'utf8'))
const sample = brands.brands.slice(0, LIMIT)

const rows = []
let cursor = 0
let done = 0

async function worker() {
  while (cursor < sample.length) {
    const brand = sample[cursor++]
    let result
    try {
      result = await diagnose(brand.domain, { lang: 'en' })
    } catch (err) {
      result = null
      console.warn(`FAIL ${brand.name} (${brand.domain}): ${err.message}`)
    }
    if (result) {
      const dims = Object.fromEntries(result.dimensions.map((d) => [d.id, d]))
      rows.push({
        name: brand.name,
        category: brand.category,
        domain: brand.domain,
        score: result.score,
        grade: result.grade,
        readableChars: dims.readable?.evidence?.textChars ?? 0,
        readableScore: dims.readable?.score ?? 0,
        readableStatus: dims.readable?.evidence?.httpStatus ?? null,
        cdnChallenge: dims.readable?.evidence?.cdnChallenge ?? null,
        robotsScore: dims.robots?.score ?? 0,
        blockedBots: dims.robots?.evidence?.blocked ?? [],
        structuredScore: dims.structured?.score ?? 0,
        structuredTypes: dims.structured?.evidence?.types ?? [],
        hasOrganization: (dims.structured?.evidence?.types ?? []).some((t) => ORG_TYPES.has(t)),
        sitemapScore: dims.sitemap?.score ?? 0,
        sitemapUrls: dims.sitemap?.evidence?.urls ?? 0,
        hasLastmod: Boolean(dims.sitemap?.evidence?.hasLastmod),
        hasLlms: (dims.llms?.score ?? 0) >= 60,
        llmsScore: dims.llms?.score ?? 0,
        llmsBytes: dims.llms?.evidence?.bytes ?? 0,
        agentCardScore: dims.agentCard?.score ?? 0,
        hasAgentCard: (dims.agentCard?.score ?? 0) >= 60,
      })
    } else {
      rows.push({ name: brand.name, category: brand.category, domain: brand.domain, score: null, grade: 'ERR' })
    }
    done++
    if (done % 5 === 0) console.log(`  ${done}/${sample.length}`)
  }
}

await Promise.all(Array.from({ length: Math.min(CONCURRENCY, sample.length) }, worker))

const scored = rows.filter((r) => typeof r.score === 'number')
const sorted = [...scored].sort((a, b) => b.score - a.score)
const mean = scored.length ? scored.reduce((s, r) => s + r.score, 0) / scored.length : 0
const median = scored.length ? [...scored].sort((a, b) => a.score - b.score)[Math.floor(scored.length / 2)].score : 0

const byGrade = {}
for (const r of rows) byGrade[r.grade] = (byGrade[r.grade] || 0) + 1

const dims = ['readable', 'robots', 'structured', 'sitemap', 'llms', 'agentCard']
const dimIds = { readable: 'readable', robots: 'robots', structured: 'structured', sitemap: 'sitemap', llms: 'llms', agentCard: 'agentCard' }
const dimMeans = {}
for (const d of dims) {
  const key = `${d}Score`
  const vals = scored.map((r) => r[key] ?? 0)
  dimMeans[d] = vals.length ? Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 10) / 10 : 0
}

const counters = {
  hasLlms: scored.filter((r) => r.hasLlms).length,
  hasAgentCard: scored.filter((r) => r.hasAgentCard).length,
  hasOrganization: scored.filter((r) => r.hasOrganization).length,
  robotsClean: scored.filter((r) => r.blockedBots.length === 0).length,
  robotsBlocksSomething: scored.filter((r) => r.blockedBots.length > 0).length,
  sitemapWithLastmod: scored.filter((r) => r.hasLastmod).length,
  chineseCdnChallenge: scored.filter((r) => r.cdnChallenge).length,
  readableUnderJsFree: scored.filter((r) => r.readableChars >= 300).length,
}

const byCategory = {}
for (const r of scored) {
  const c = (byCategory[r.category] ??= { n: 0, total: 0 })
  c.n++
  c.total += r.score
}
const categoryMeans = Object.entries(byCategory)
  .map(([category, v]) => ({ category, n: v.n, mean: Math.round((v.total / v.n) * 10) / 10 }))
  .sort((a, b) => b.mean - a.mean)

const gradeOf = (s) => (s >= 85 ? 'A' : s >= 70 ? 'B' : s >= 55 ? 'C' : s >= 40 ? 'D' : 'F')

const payload = {
  generatedAt: new Date().toISOString(),
  date: DATE,
  sample: sample.length,
  scored: scored.length,
  failed: rows.length - scored.length,
  mean: Math.round(mean * 10) / 10,
  median,
  grades: byGrade,
  dimensionMeans: dimMeans,
  counters,
  categoryMeans,
  brands: rows.sort((a, b) => (b.score ?? -1) - (a.score ?? -1)),
}

/* 顺手算出 AVI / API / ATI 三支指数，报告页直接引用，避免事后手工重算 */
payload.brands = payload.brands.map((b) => ({ ...b, indices: computeIndices(b) }))
payload.indices = summarizeIndices(payload.brands)

await mkdir('data/benchmark', { recursive: true })
await writeFile(OUT, JSON.stringify(payload, null, 2))

console.log(`\n${OUT}`)
console.log(`n=${payload.scored}/${payload.sample}  mean=${payload.mean}  median=${payload.median}  grades=${JSON.stringify(byGrade)}`)
console.log(`dims=${JSON.stringify(dimMeans)}`)
console.log(`llms=${counters.hasLlms}  agentCard=${counters.hasAgentCard}  org=${counters.hasOrganization}  robotsClean=${counters.robotsClean}`)
console.log(`\nTop 5:`)
for (const r of sorted.slice(0, 5)) console.log(`  ${r.grade} ${r.score}  ${r.name} (${r.domain})`)
console.log(`\nBottom 5:`)
for (const r of sorted.slice(-5)) console.log(`  ${r.grade} ${r.score}  ${r.name} (${r.domain})`)
