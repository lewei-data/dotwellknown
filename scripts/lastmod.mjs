#!/usr/bin/env node
/**
 * 生成 docs/.vitepress/lastmod.json —— 每个 md 文件最后一次 git 提交时间。
 *
 * 为什么需要它：Cloudflare 的构建机通常是 depth=1 的浅克隆，`git log -1 -- <file>`
 * 对任何文件都返回同一个提交时间。于是每次部署，sitemap 里 43 条 lastmod 全变成
 * "刚刚"，检索管线见一次就不再把 lastmod 当新鲜度信号。
 *
 * 这里在本地（有完整历史时）算出真实时间并落盘，浅克隆构建时直接复用上一次的结果。
 *
 * 用法：npm run docs:build 会自动先跑它；也可单独 `node scripts/lastmod.mjs`。
 * 浅克隆或没有 git 时不覆盖已有文件，退出码 0，不阻塞构建。
 */

import { execFileSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = process.cwd()
const OUT = resolve(ROOT, 'docs/.vitepress/lastmod.json')

function git(args) {
  return execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore']
  }).trim()
}

try {
  const shallow = git(['rev-parse', '--is-shallow-repository'])
  if (shallow === 'true') {
    console.log('· 浅克隆仓库，保留已有 lastmod.json（不存在则由 VitePress 自行兜底）')
    process.exit(0)
  }

  const files = git(['ls-files', 'docs'])
    .split('\n')
    .map((f) => f.trim())
    .filter((f) => f.endsWith('.md'))

  const map = {}
  for (const file of files) {
    const iso = git(['log', '-1', '--format=%cI', '--', file])
    if (iso) map[file] = new Date(iso).toISOString()
  }

  const count = Object.keys(map).length
  if (count === 0) {
    console.log('· 没有取到任何 git 时间，保留已有 lastmod.json')
    process.exit(0)
  }

  writeFileSync(OUT, `${JSON.stringify(map, null, 2)}\n`)
  console.log(`✓ lastmod.json：${count} 个页面`)
} catch (err) {
  const hint = existsSync(OUT) ? '保留已有 lastmod.json' : '本次不写 lastmod'
  console.warn(`· 读取 git 时间失败（${err.message.split('\n')[0]}），${hint}`)
}
