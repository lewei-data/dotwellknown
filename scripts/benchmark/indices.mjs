#!/usr/bin/env node
/**
 * 三支指数：把同一轮抓取拆成三个可读的视角，各自对应一个可测量的层。
 *
 *   层 ADO · AI Discovery Optimization  →  AVI · AI Visibility Index
 *      机器能不能找到你、抓走你、读懂你
 *   层 APO · AI Presence Optimization   →  ACI · AI Citation Index
 *      机器愿不愿意拿你当证据引用
 *   层 ATO · AI Transaction Optimization →  ATI · AI Transaction Index
 *      agent 能不能不问人直接成交
 *
 * 三者都从诊断的六维分数重算，不新增采集。权重各自归一到 0–100，
 * 所以「综合分 82」和「AVI 93」不会互相矛盾，只是切法不同。
 *
 * 归口说明：
 *   AVI = readable 30 + robots 20 + sitemap 10 + llms 5   （分母 65）
 *   ACI = structured 20                                  （分母 20）
 *   ATI = agentCard 15                                   （分母 15）
 *
 * ACI 这一支目前只覆盖「实体可挂载」这一半，另一半是引擎端真的引用你
 * （提及率研究，需要 provider key）。报告里必须写明这一点，否则 ACI 只测
 * 结构化、ATI 大面积为 0 这两件事看起来像结论，其实是覆盖不足。
 */

export const INDEX_DEFS = {
  AVI: { readable: 30, robots: 20, sitemap: 10, llms: 5 },
  ACI: { structured: 20 },
  ATI: { agentCard: 15 }
}

const FIELD = {
  readable: 'readableScore',
  robots: 'robotsScore',
  structured: 'structuredScore',
  sitemap: 'sitemapScore',
  llms: 'llmsScore',
  agentCard: 'agentCardScore'
}

export function computeIndices(row) {
  const out = {}
  for (const [id, weights] of Object.entries(INDEX_DEFS)) {
    const total = Object.values(weights).reduce((s, v) => s + v, 0)
    let acc = 0
    for (const [dim, w] of Object.entries(weights)) {
      const v = Number(row[FIELD[dim]] ?? 0)
      acc += Math.max(0, Math.min(100, v)) * w
    }
    out[id] = Math.round((acc / total) * 10) / 10
  }
  return out
}

export function summarizeIndices(rows) {
  const scored = rows.filter((r) => typeof r?.score === 'number')
  const mean = (arr) => (arr.length ? Math.round((arr.reduce((s, v) => s + v, 0) / arr.length) * 10) / 10 : 0)
  const out = {}
  for (const id of Object.keys(INDEX_DEFS)) {
    const vals = scored.map((r) => r.indices?.[id] ?? 0)
    const zeros = vals.filter((v) => v === 0).length
    out[id] = { mean: mean(vals), zero: zeros, n: vals.length }
  }
  return out
}

/* CLI：给已有的 run 文件补上 indices 字段，数字与当时的抓取保持一致 */
if (process.argv[1] && process.argv[1].endsWith('indices.mjs')) {
  const { readFile, writeFile } = await import('node:fs/promises')
  const arg = process.argv.find((a) => a.startsWith('--file='))
  const file = arg ? arg.split('=')[1] : 'data/benchmark/readiness-2026-12-09.json'
  const data = JSON.parse(await readFile(file, 'utf8'))
  data.brands = data.brands.map((b) => ({ ...b, indices: computeIndices(b) }))
  data.indices = summarizeIndices(data.brands)
  await writeFile(file, JSON.stringify(data, null, 2))
  const s = data.indices
  console.log(`patched ${file}`)
  for (const id of Object.keys(INDEX_DEFS)) {
    console.log(`  ${id}  mean=${s[id].mean}  zero=${s[id].zero}/${s[id].n}`)
  }
}
