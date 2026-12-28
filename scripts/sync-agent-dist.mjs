#!/usr/bin/env node
/**
 * 把 wellknown-agent 的前端构建产物与发现文件拷进 dotwellknown 的 VitePress 产物，供 Worker 的 /agent/* 路由使用。
 *
 * 用法：node scripts/sync-agent-dist.mjs
 *   （package.json 的 deploy 已串好：docs:build → sync-agent-dist → wrangler deploy）
 *
 * 输入（默认取同级仓库，可用环境变量覆盖）：
 *   dist    ../wellknown-agent/frontend/dist   （VITE_BASE_PATH=/agent/ 的构建产物，861 文件约 120 MB）
 *   assets  ../wellknown-agent/assets          （agent-card.json / llms.txt / robots.txt / sitemap.xml）
 *
 * 输出：docs/.vitepress/dist/agent/  —— 该目录是构建产物，已在 .gitignore 里，不进仓库。
 *
 * 约束（Cloudflare Workers 静态资源）：单文件 ≤ 25 MiB，站点文件数 ≤ 20,000。超限直接报错，不静默上线。
 */

import { cp, copyFile, mkdir, readdir, rm, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const agentRepo = process.env.WELLKNOWN_AGENT_DIR || path.resolve(repoRoot, '..', 'wellknown-agent')
const srcDist = process.env.AGENT_DIST || path.join(agentRepo, 'frontend', 'dist')
const srcAssets = process.env.AGENT_ASSETS || path.join(agentRepo, 'assets')
const outRoot = path.join(repoRoot, 'docs', '.vitepress', 'dist')
const target = path.join(outRoot, 'agent')

const MAX_FILE_BYTES = 25 * 1024 * 1024 // Workers 静态资源单文件上限 25 MiB
const MAX_FILES = 20000

/** 发现文件在 /agent/ 下的对外文件名（Worker 的 AGENT_DISCOVERY 负责把 .well-known/* 映射过来） */
const DISCOVERY_FILES = [
  ['agent-card.json', 'agent-card.json'],
  ['llms.txt', 'llms.txt'],
  ['robots.txt', 'robots.txt'],
  ['sitemap.xml', 'sitemap.xml'],
]

function fail(message) {
  console.error(`[sync-agent-dist] ${message}`)
  process.exit(1)
}

async function walk(dir) {
  const out = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...(await walk(full)))
    else if (entry.isFile()) out.push(full)
  }
  return out
}

async function main() {
  if (!existsSync(srcDist)) {
    fail(`找不到 wellknown-agent 构建产物：${srcDist}\n  先在 wellknown-agent/frontend 里执行 VITE_BASE_PATH=/agent/ npm run build，或用 AGENT_DIST 指定目录。`)
  }
  if (!existsSync(path.join(srcDist, 'index.html'))) {
    fail(`${srcDist} 里没有 index.html，不是有效的 Vite 构建产物。`)
  }
  if (!existsSync(outRoot)) {
    fail(`找不到 VitePress 产物目录：${outRoot}\n  先执行 npm run docs:build。`)
  }

  await rm(target, { recursive: true, force: true })
  await mkdir(target, { recursive: true })
  await cp(srcDist, target, { recursive: true })

  // 发现文件：只拷需要的 4 个（不覆盖 dist 里同名的东西；dist 里没有这些文件）
  for (const [srcName, outName] of DISCOVERY_FILES) {
    const from = path.join(srcAssets, srcName)
    if (!existsSync(from)) fail(`找不到发现文件：${from}`)
    await copyFile(from, path.join(target, outName))
  }

  const files = await walk(target)
  let total = 0
  const oversize = []
  for (const f of files) {
    const s = await stat(f)
    total += s.size
    if (s.size > MAX_FILE_BYTES) oversize.push([path.relative(target, f), s.size])
  }

  if (oversize.length) {
    fail(`以下文件超过 25 MiB（Workers 静态资源上限）：\n` + oversize.map(([f, s]) => `  ${f} ${(s / 1024 / 1024).toFixed(1)} MiB`).join('\n'))
  }
  if (files.length > MAX_FILES) {
    fail(`文件数 ${files.length} 超过上限 ${MAX_FILES}`)
  }

  console.log(
    `[sync-agent-dist] ${path.relative(repoRoot, target)} ← ${srcDist}\n` +
    `  ${files.length} 个文件，${(total / 1024 / 1024).toFixed(1)} MiB（含发现文件 4 个）`
  )
}

main().catch((err) => fail(err instanceof Error ? err.stack || err.message : String(err)))