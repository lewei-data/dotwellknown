#!/usr/bin/env node
/**
 * `npm run docs:build` 的末尾步骤：保证 docs/.vitepress/dist/agent/ 始终存在。
 * （注意：Cloudflare Workers Builds 不执行 wrangler.jsonc 里的自定义 build，所以必须挂在 docs:build 里。）
 *
 * 背景：仓库连着 Cloudflare Workers Builds，push main 自动部署时构建机只跑 `npm run docs:build`，
 * 没有同级 wellknown-agent 仓库，也就没有 /agent 静态产物。本脚本让自动构建自己把产物补齐：
 *
 *   1) 本机开发：显式 AGENT_DIST 或同级 ../wellknown-agent/frontend/dist 已存在 → 直接复用，不克隆不构建；
 *   2) CI 构建机（没有同级仓库）：git clone 公开仓库 lewei-data/wellknown-agent 到 .cache/wellknown-agent，
 *      在 frontend 下 `npm ci` → `VITE_BASE_PATH=/agent/ npm run build`，得到 dist 与 assets；
 *   3) 调 scripts/sync-agent-dist.mjs 把产物与 4 个发现文件同步进 docs/.vitepress/dist/agent/。
 *
 * 任何一步失败都直接非零退出，让 wrangler deploy 失败、线上保持旧版本，而不是静默部署一个缺 /agent 的版本。
 * 可用环境变量覆盖：WELLKNOWN_AGENT_DIR、AGENT_DIST、AGENT_ASSETS、AGENT_REPO_URL。
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const AGENT_REPO_URL = process.env.AGENT_REPO_URL || 'https://github.com/lewei-data/wellknown-agent.git'

function log(msg) {
  console.log(`[build-agent-dist] ${msg}`)
}

function run(cmd, args, opts = {}) {
  log(`$ ${cmd} ${args.join(' ')}${opts.cwd ? `  (cwd=${opts.cwd})` : ''}`)
  const res = spawnSync(cmd, args, {
    stdio: 'inherit',
    cwd: opts.cwd || repoRoot,
    env: { ...process.env, ...(opts.env || {}) },
    // Windows 上 npm 是 .cmd，需要 shell 解析；node / git 直接执行，避免带空格的 node.exe 路径被 shell 截断
    shell: process.platform === 'win32' && (cmd === 'npm' || cmd === 'npx'),
  })
  if (res.error) throw res.error
  if (res.status !== 0) {
    const err = new Error(`${cmd} ${args.join(' ')} exited with code ${res.status}`)
    err.exitCode = res.status ?? 1
    throw err
  }
}

function sync(agentDist, agentAssets) {
  run(process.execPath, [path.join(repoRoot, 'scripts', 'sync-agent-dist.mjs')], {
    env: { AGENT_DIST: agentDist, AGENT_ASSETS: agentAssets },
  })
}

async function main() {
  const localAgentDir = process.env.WELLKNOWN_AGENT_DIR || path.resolve(repoRoot, '..', 'wellknown-agent')
  const explicitDist = process.env.AGENT_DIST || ''
  const localDist = explicitDist || path.join(localAgentDir, 'frontend', 'dist')
  const localAssets = process.env.AGENT_ASSETS || path.join(localAgentDir, 'assets')

  // 1) 本机：同级仓库产物已存在，直接复用
  if (existsSync(path.join(localDist, 'index.html')) && existsSync(localAssets)) {
    log(`使用本地产物：${localDist}`)
    sync(localDist, localAssets)
    return
  }

  // 2) CI 构建机：克隆公开仓库并构建前端
  log(`本地产物不存在（${localDist}），改为克隆 ${AGENT_REPO_URL} 并构建`)
  const ciDir = path.join(repoRoot, '.cache', 'wellknown-agent')
  await rm(ciDir, { recursive: true, force: true })
  run('git', ['clone', '--depth', '1', '--branch', 'main', AGENT_REPO_URL, ciDir])

  const frontendDir = path.join(ciDir, 'frontend')
  run('npm', ['ci', '--no-audit', '--no-fund'], { cwd: frontendDir })
  run('npm', ['run', 'build'], {
    cwd: frontendDir,
    env: {
      VITE_BASE_PATH: '/agent/',
      NODE_OPTIONS: /--max-old-space-size/.test(process.env.NODE_OPTIONS || '')
        ? process.env.NODE_OPTIONS
        : `${process.env.NODE_OPTIONS || ''} --max-old-space-size=4096`.trim(),
    },
  })

  const ciDist = path.join(frontendDir, 'dist')
  const ciAssets = path.join(ciDir, 'assets')
  if (!existsSync(path.join(ciDist, 'index.html'))) throw new Error(`agent 前端构建后没有产物：${ciDist}`)
  sync(ciDist, ciAssets)
}

main().catch((err) => {
  console.error(`[build-agent-dist] FAILED: ${err instanceof Error ? err.stack || err.message : String(err)}`)
  process.exit(err && Number.isInteger(err.exitCode) ? err.exitCode : 1)
})
