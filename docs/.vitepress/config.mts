import { readFileSync } from 'node:fs'
import { defineConfig } from 'vitepress'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SITE = 'https://dotwellknown.io'
const BRAND = 'DotWellKnown'

/** 仓库根：docs/.vitepress/config.mts 往上两级 */
const ROOT = fileURLToPath(new URL('../..', import.meta.url))

/**
 * 三份可选配置，缺失或写坏都不该让构建失败：
 *   identity.json      站外实体锚点（sameAs），补一条就多一句"这个页面也是我"
 *   verification.json  各站长平台的验证串，粘进去即生效，不用改 TS
 *   lastmod.json       scripts/lastmod.mjs 生成的每页真实最后提交时间
 */
function readJsonConfig<T extends Record<string, any>>(name: string, fallback: T): T {
  try {
    const raw = readFileSync(fileURLToPath(new URL(`./${name}`, import.meta.url)), 'utf8')
    return { ...fallback, ...JSON.parse(raw) }
  } catch {
    return fallback
  }
}

const IDENTITY = readJsonConfig('identity.json', { sameAs: [] as string[] })
const VERIFICATION = readJsonConfig('verification.json', {
  google: '',
  bing: '',
  baidu: '',
  sogou: '',
  so: '',
  toutiao: ''
})
const LASTMOD = readJsonConfig<Record<string, string>>('lastmod.json', {})

/** sitemap 的 url（'' / 'about' / 'zh/'）→ docs 下的 md 文件路径 */
function mdFileFor(url: string): string {
  const p = url.replace(/^\//, '')
  if (!p) return 'docs/index.md'
  if (p.endsWith('/')) return `docs/${p}index.md`
  return `docs/${p}.md`
}

/**
 * 把每页的源 Markdown 复制进产物目录，路径与页面 URL 对齐：
 *   docs/writing/what-is-geo.md      → dist/writing/what-is-geo.md
 *   docs/zh/index.md                 → dist/zh/index.md
 * Worker 在 `Accept: text/markdown` 时直接发这份文件，不再让爬虫去剥 HTML。
 * frontmatter 去掉：那是构建元数据，不是正文；正文本身第一行就是 H1。
 */
async function emitMarkdown(outDir: string): Promise<void> {
  const SKIP_AT_ROOT = new Set(['.vitepress', 'public', 'node_modules'])

  const walk = async (dir: string, rel = ''): Promise<number> => {
    let written = 0
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (!rel && SKIP_AT_ROOT.has(entry.name)) continue
      if (entry.isDirectory()) {
        written += await walk(join(dir, entry.name), `${rel}${entry.name}/`)
        continue
      }
      if (!entry.name.endsWith('.md')) continue
      const raw = await readFile(join(dir, entry.name), 'utf8')
      const frontMatter = raw.match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n?/)
      const title = frontMatter?.[1].match(/^title:\s*(.+)$/m)?.[1]?.trim().replace(/^["']|["']$/g, '')
      const body = raw.replace(/^---\r?\n[\s\S]*?\r?\n---[ \t]*\r?\n?/, '').trimStart()
      // 首页这类用 hero 布局的页面，正文里没有 H1；给爬虫补一行标题，
      // 否则第一行就是「## What this site is」，机器不知道这一页是谁
      const content = body.startsWith('# ') || !title ? body : `# ${title}\n\n${body}`
      const target = join(outDir, rel, entry.name)
      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, content)
      written++
    }
    return written
  }

  const count = await walk(resolve(ROOT, 'docs'))
  console.log(`  markdown copies: ${count}`)
}

/** 每个语言版本的公共主题标签 */
interface LocaleLabels {
  outline: string
  prev: string
  next: string
  lastUpdated: string
  returnToTop: string
  menu: string
  theme: string
  edit: string
}

const labels: Record<string, LocaleLabels> = {
  root: {
    outline: 'On this page',
    prev: 'Previous',
    next: 'Next',
    lastUpdated: 'Last updated',
    returnToTop: 'Return to top',
    menu: 'Menu',
    theme: 'Theme',
    edit: 'Edit this page on GitHub'
  },
  zh: {
    outline: '本页目录',
    prev: '上一篇',
    next: '下一篇',
    lastUpdated: '最后更新',
    returnToTop: '回到顶部',
    menu: '目录',
    theme: '主题',
    edit: '在 GitHub 上编辑此页'
  },
  'zh-tw': {
    outline: '本頁目錄',
    prev: '上一篇',
    next: '下一篇',
    lastUpdated: '最後更新',
    returnToTop: '回到頂部',
    menu: '目錄',
    theme: '主題',
    edit: '在 GitHub 上編輯此頁'
  },
  ja: {
    outline: 'このページの目次',
    prev: '前へ',
    next: '次へ',
    lastUpdated: '最終更新',
    returnToTop: 'トップへ戻る',
    menu: 'メニュー',
    theme: 'テーマ',
    edit: 'GitHub でこのページを編集'
  },
  ko: {
    outline: '이 페이지 목차',
    prev: '이전',
    next: '다음',
    lastUpdated: '최종 수정',
    returnToTop: '맨 위로',
    menu: '메뉴',
    theme: '테마',
    edit: 'GitHub에서 이 페이지 편집'
  },
  de: {
    outline: 'Auf dieser Seite',
    prev: 'Zurück',
    next: 'Weiter',
    lastUpdated: 'Zuletzt aktualisiert',
    returnToTop: 'Nach oben',
    menu: 'Menü',
    theme: 'Design',
    edit: 'Diese Seite auf GitHub bearbeiten'
  },
  fr: {
    outline: 'Sur cette page',
    prev: 'Précédent',
    next: 'Suivant',
    lastUpdated: 'Dernière mise à jour',
    returnToTop: 'Haut de page',
    menu: 'Menu',
    theme: 'Thème',
    edit: 'Modifier cette page sur GitHub'
  },
  es: {
    outline: 'En esta página',
    prev: 'Anterior',
    next: 'Siguiente',
    lastUpdated: 'Última actualización',
    returnToTop: 'Volver arriba',
    menu: 'Menú',
    theme: 'Tema',
    edit: 'Editar esta página en GitHub'
  },
  pt: {
    outline: 'Nesta página',
    prev: 'Anterior',
    next: 'Próximo',
    lastUpdated: 'Última atualização',
    returnToTop: 'Voltar ao topo',
    menu: 'Menu',
    theme: 'Tema',
    edit: 'Editar esta página no GitHub'
  },
  ru: {
    outline: 'На этой странице',
    prev: 'Назад',
    next: 'Далее',
    lastUpdated: 'Обновлено',
    returnToTop: 'Наверх',
    menu: 'Меню',
    theme: 'Тема',
    edit: 'Редактировать на GitHub'
  },
  ar: {
    outline: 'في هذه الصفحة',
    prev: 'السابق',
    next: 'التالي',
    lastUpdated: 'آخر تحديث',
    returnToTop: 'إلى الأعلى',
    menu: 'القائمة',
    theme: 'المظهر',
    edit: 'تعديل هذه الصفحة على GitHub'
  }
}

const footers: Record<string, { message: string; copyright: string }> = {
  root: { message: 'Make every agent know you.', copyright: '© 2026 DotWellKnown' },
  zh: { message: '让每一个 Agent 都知道你。', copyright: '© 2026 DotWellKnown' },
  'zh-tw': { message: '讓每一個 Agent 都認識你。', copyright: '© 2026 DotWellKnown' },
  ja: { message: 'すべてのエージェントに、あなたを知らせる。', copyright: '© 2026 DotWellKnown' },
  ko: { message: '모든 에이전트가 당신을 알도록.', copyright: '© 2026 DotWellKnown' },
  de: { message: 'Damit jeder Agent Sie kennt.', copyright: '© 2026 DotWellKnown' },
  fr: { message: 'Pour que chaque agent vous connaisse.', copyright: '© 2026 DotWellKnown' },
  es: { message: 'Para que cada agente te conozca.', copyright: '© 2026 DotWellKnown' },
  pt: { message: 'Para que todo agente conheça você.', copyright: '© 2026 DotWellKnown' },
  ru: { message: 'Чтобы каждый агент знал о вас.', copyright: '© 2026 DotWellKnown' },
  ar: { message: 'ليعرفك كل وكيل.', copyright: '© 2026 DotWellKnown' }
}

function themeFor(key: string, nav: any[], sidebar?: any) {
  const l = labels[key]
  return {
    nav,
    sidebar,
    outline: { label: l.outline, level: [2, 3] as [number, number] },
    docFooter: { prev: l.prev, next: l.next },
    lastUpdatedText: l.lastUpdated,
    returnToTopLabel: l.returnToTop,
    sidebarMenuLabel: l.menu,
    darkModeSwitchLabel: l.theme,
    editLink: {
      pattern: 'https://github.com/lewei-data/dotwellknown/edit/main/docs/:path',
      text: l.edit
    },
    socialLinks: [{ icon: 'github', link: 'https://github.com/lewei-data/dotwellknown' }],
    search: { provider: 'local' as const },
    footer: footers[key]
  }
}

/**
 * 每种页面在哪些语种里有对应版本，用于生成 hreflang。
 * key 为去掉语种前缀后的页面路径；只有确实存在对应页面的语种才列入。
 * 语言主轴：根站是英文（en），中文在 /zh，繁体在 /zh-tw。
 */
const PAGE_ALT: Record<string, Record<string, string>> = {
  home: {
    en: '/',
    'zh-CN': '/zh/',
    'zh-TW': '/zh-tw/',
    ja: '/ja/',
    ko: '/ko/',
    de: '/de/',
    fr: '/fr/',
    es: '/es/',
    pt: '/pt/',
    ru: '/ru/',
    ar: '/ar/'
  },
  'writing/': { en: '/writing/', 'zh-CN': '/zh/writing/' },
  'writing/what-is-geo': { en: '/writing/what-is-geo', 'zh-CN': '/zh/writing/what-is-geo' },
  'writing/agent-card': { en: '/writing/agent-card', 'zh-CN': '/zh/writing/agent-card' },
  'writing/a2a-vs-mcp': { en: '/writing/a2a-vs-mcp', 'zh-CN': '/zh/writing/a2a-vs-mcp' },
  'writing/what-is-aeo': { en: '/writing/what-is-aeo', 'zh-CN': '/zh/writing/what-is-aeo' },
  'writing/ap2': { en: '/writing/ap2', 'zh-CN': '/zh/writing/ap2' },
  'writing/acp': { en: '/writing/acp', 'zh-CN': '/zh/writing/acp' },
  'writing/agent-payment-stack': { en: '/writing/agent-payment-stack', 'zh-CN': '/zh/writing/agent-payment-stack' },
  'writing/agent-payment-security-report': { en: '/writing/agent-payment-security-report', 'zh-CN': '/zh/writing/agent-payment-security-report' },
  'writing/ga4-generative-ai-report': { en: '/writing/ga4-generative-ai-report', 'zh-CN': '/zh/writing/ga4-generative-ai-report' },
  'writing/bm25-lexical-search': { en: '/writing/bm25-lexical-search', 'zh-CN': '/zh/writing/bm25-lexical-search' },
  'writing/what-is-a-rank-model': { en: '/writing/what-is-a-rank-model', 'zh-CN': '/zh/writing/what-is-a-rank-model' },
  'writing/rerank-512-token-wall': { en: '/writing/rerank-512-token-wall', 'zh-CN': '/zh/writing/rerank-512-token-wall' },
  'agent-card': { en: '/agent-card', 'zh-CN': '/zh/agent-card' },
  about: { en: '/about', 'zh-CN': '/zh/about' },
  'a2a-channel': { en: '/a2a-channel', 'zh-CN': '/zh/a2a-channel' },
  'video/': { en: '/video/', 'zh-CN': '/zh/video/' },
  diagnostic: { en: '/diagnostic', 'zh-CN': '/zh/diagnostic' },
  'reports/': { en: '/reports/', 'zh-CN': '/zh/reports/' },
  'reports/avi-2026-12': { en: '/reports/avi-2026-12', 'zh-CN': '/zh/reports/avi-2026-12' }
}

/** 语种前缀 → BCP 47。根路径没有前缀，默认英文。 */
const LANG_BY_PREFIX: Record<string, string> = {
  zh: 'zh-CN',
  'zh-tw': 'zh-TW',
  ja: 'ja',
  ko: 'ko',
  de: 'de',
  fr: 'fr',
  es: 'es',
  pt: 'pt',
  ru: 'ru',
  ar: 'ar'
}

/** 由源文件相对路径推出页面 key：去掉两字母或 zh-TW 形式的语种前缀，index.md 归一为 home */
function pageKey(relative: string): string {
  const m = relative.match(/^[a-z]{2}(?:-[a-z]{2})?\/(.+)$/i)
  const rest = m ? m[1] : relative
  if (rest === 'index.md') return 'home'
  return rest.replace(/index\.md$/, '').replace(/\.md$/, '')
}

/* ------------------------------------------------------------------ *
 * JSON-LD — 把站点声明成一个可被机器消歧的实体
 *
 * 目的不是给搜索引擎看排名，是给"决定要不要引用你"的检索管线看：
 * 它需要一个稳定的 @id、一个明确的类型、一组指向站外锚点的 sameAs。
 * 三条硬规矩：@id 永不变；sameAs 只放真实存在的页面；日期一律 ISO 8601。
 * ------------------------------------------------------------------ */
const ORG_ID = `${SITE}/#organization`
const SITE_ID = `${SITE}/#website`

const SCHEMA_ORG = {
  '@type': 'Organization',
  '@id': ORG_ID,
  name: 'DotWellKnown',
  alternateName: ['DotWellKnown.io', 'dotwellknown.io'],
  url: `${SITE}/`,
  logo: {
    '@type': 'ImageObject',
    '@id': `${SITE}/#logo`,
    url: `${SITE}/favicon.svg`,
    contentUrl: `${SITE}/favicon.svg`
  },
  email: 'hello@dotwellknown.io',
  sameAs: IDENTITY.sameAs.length
    ? IDENTITY.sameAs
    : ['https://github.com/lewei-data/dotwellknown'],
  description:
    'Agent discoverability audit and Agent Card hosting. DotWellKnown.io checks whether AI retrieval pipelines can actually read a site, and publishes a conformant A2A Agent Card at /.well-known/agent-card.json.',
  knowsAbout: [
    'Generative Engine Optimization',
    'GEO',
    'Agent Card',
    'A2A protocol',
    'Agent discoverability',
    'llms.txt',
    'Model Context Protocol'
  ]
}

const SCHEMA_WEBSITE = {
  '@type': 'WebSite',
  '@id': SITE_ID,
  url: `${SITE}/`,
  name: 'DotWellKnown.io',
  alternateName: 'DotWellKnown',
  publisher: { '@id': ORG_ID },
  inLanguage: ['zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'de', 'fr', 'es', 'pt', 'ru', 'ar']
}

/** 一种页面在 schema.org 里对应什么类型；类型错了，检索管线会直接丢掉这个节点 */
function schemaTypeFor(key: string): string {
  if (key === 'home') return 'WebPage'
  if (key === 'about') return 'AboutPage'
  if (key === 'writing/') return 'CollectionPage'
  if (key.startsWith('writing/')) return 'TechArticle'
  if (key === 'agent-card' || key === 'a2a-channel') return 'TechArticle'
  if (key === 'reports/') return 'CollectionPage'
  if (key.startsWith('reports/')) return 'Report'
  return 'WebPage'
}

const CST_OFFSET_MS = 8 * 60 * 60 * 1000

/**
 * 日期统一输出为 `YYYY-MM-DD`（schema.org 的 Date 类型）。
 *
 * 为什么不带时分和时区：VitePress 的 head 管线在写 HTML 时会重新序列化内联脚本，
 * 带完整 datetime 的字符串会被下游改写（实测 `+08:00` 版本落盘后变成了 `T00:00.000Z`）。
 * 日期形式既避免了这次改写，也足够检索管线判断新鲜度——它要的是先后，不是秒级精度。
 */
function isoDate(value: unknown): string | undefined {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    // YAML 里裸写的 2026-12-09 会被解析成 UTC 零点，取年月日即可得到作者写的那个日期
    return value.toISOString().slice(0, 10)
  }
  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10)
    const parsed = new Date(value)
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10)
  }
  return undefined
}

/** git 时间戳 → 站点时区（UTC+8）的日期，避免半夜提交被算到前一天 */
function dateInSiteTz(ms: number): string {
  return new Date(ms + CST_OFFSET_MS).toISOString().slice(0, 10)
}

export default defineConfig({
  lang: 'en-US',
  title: BRAND,
  titleTemplate: `:title · ${BRAND}`,
  description: 'Agent discoverability audit and Agent Card hosting. Make every agent know you.',

  cleanUrls: true,
  lastUpdated: true,
  metaChunk: true,

  sitemap: {
    hostname: SITE,
    /**
     * lastmod 用每页真实提交时间，而不是构建时刻。
     * 为什么：CI 多为浅克隆，git 时间会全部等于当次提交，一次部署 43 条全变，
     * 检索管线见一次就不再信这个字段。真实时间来自 scripts/lastmod.mjs。
     */
    transformItems(items) {
      return items.map((item) => {
        const t = LASTMOD[mdFileFor(item.url)]
        return t ? { ...item, lastmod: t } : item
      })
    }
  },

  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    ['meta', { name: 'author', content: BRAND }],
    ['meta', { name: 'robots', content: 'index, follow, max-image-preview:large' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:site_name', content: BRAND }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['meta', { property: 'og:image', content: `${SITE}/og.jpg` }],
    ['meta', { property: 'og:image:type', content: 'image/jpeg' }],
    ['meta', { property: 'og:image:width', content: '1200' }],
    ['meta', { property: 'og:image:height', content: '630' }],
    ['meta', {
      property: 'og:image:alt',
      content: 'DotWellKnown — GEO audit and Agent Card hosting for AI agents'
    }],
    ['meta', { name: 'twitter:image', content: `${SITE}/og.jpg` }],
    ['meta', { name: 'twitter:image:alt', content: 'DotWellKnown — GEO audit and Agent Card hosting' }],
    ['meta', { name: 'theme-color', content: '#0a0a0a' }],
    ['link', { rel: 'alternate', type: 'application/json', href: '/.well-known/agent-card.json' }],
    /* 站长平台验证：verification.json 里填了哪个就注入哪个，空值不输出 */
    ...(([
      ['google', 'google-site-verification'],
      ['bing', 'msvalidate.01'],
      ['baidu', 'baidu-site-verification'],
      ['sogou', 'sogou_site_verification'],
      ['so', '360-site-verification'],
      ['toutiao', 'toutiao_site_verification']
    ] as const)
      .filter(([key]) => VERIFICATION[key])
      .map(([key, name]) => ['meta', { name, content: VERIFICATION[key] }]) as any)
  ],

  transformHead({ pageData, title, description }) {
    const relative = pageData.relativePath
    const path = relative.replace(/index\.md$/, '').replace(/\.md$/, '')
    const url = `${SITE}/${path}`

    const langMatch = relative.match(/^([a-z]{2}(?:-[a-z]{2})?)\//i)
    const pageLang = langMatch ? (LANG_BY_PREFIX[langMatch[1].toLowerCase()] ?? langMatch[1]) : 'en'

    const head: any[] = [
      ['link', { rel: 'canonical', href: url }],
      ['meta', { property: 'og:url', content: url }],
      ['meta', { property: 'og:title', content: title }],
      ['meta', { property: 'og:description', content: description }],
      ['meta', { property: 'og:locale', content: pageLang }],
      ['meta', { name: 'twitter:title', content: title }],
      ['meta', { name: 'twitter:description', content: description }]
    ]

    const alts = PAGE_ALT[pageKey(relative)]
    if (alts) {
      for (const [hreflang, p] of Object.entries(alts)) {
        head.push(['link', { rel: 'alternate', hreflang, href: `${SITE}${p}` }])
      }
      const fallback = alts.en || alts['zh-CN']
      if (fallback) {
        head.push(['link', { rel: 'alternate', hreflang: 'x-default', href: `${SITE}${fallback}` }])
      }
    }

    /* ---- JSON-LD：Organization + WebSite + 本页节点，一个 @graph 说清 ---- */
    const key = pageKey(relative)
    const fm = (pageData.frontmatter ?? {}) as Record<string, any>
    const schemaType = schemaTypeFor(key)
    const isArticle = schemaType === 'TechArticle'
    const cleanTitle = title.replace(new RegExp(`\\s*·\\s*${BRAND}$`), '')

    const published = isoDate(fm.date)
    const lastUpdatedRaw = (pageData as any).lastUpdated
    let modified: string | undefined =
      isoDate(fm.lastUpdated) ??
      (typeof lastUpdatedRaw === 'number' ? dateInSiteTz(lastUpdatedRaw) : undefined)
    // dateModified 不能早于 datePublished：git 时间戳通常早于作者手写的日期
    if (published && (!modified || Date.parse(modified) < Date.parse(published))) modified = published

    const pageNode: Record<string, any> = {
      '@type': schemaType,
      '@id': `${url}#page`,
      url,
      name: cleanTitle,
      description: description,
      inLanguage: pageLang,
      isPartOf: { '@id': SITE_ID },
      publisher: { '@id': ORG_ID }
    }

    if (isArticle) {
      pageNode.headline = cleanTitle
      pageNode.author = { '@id': ORG_ID }
      pageNode.mainEntityOfPage = url
      if (published) pageNode.datePublished = published
      if (modified) pageNode.dateModified = modified
    }

    const ld = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [SCHEMA_ORG, SCHEMA_WEBSITE, pageNode]
    }).replace(/</g, '\\u003c')

    head.push(['script', { type: 'application/ld+json' }, ld])

    return head
  },

  /**
   * 站外入口按本页语言补参数。
   *
   * 为什么要补：跨域跳转时 Referer 只带域名，不带 `/zh/` 这类路径，目标服务
   * 无法从来源判断页面语言，只能退化成浏览器语言。这里在构建时读本页的
   * `<html lang>`，给 ai.boraydata.com/agent 统一加上 `?lang=`，导航栏一份
   * 配置就能在 11 个语种下各自正确，不用在每个 locale 里手写一遍。
   */
  transformHtml(code) {
    const lang = (code.match(/<html[^>]*\slang="([^"]+)"/)?.[1] ?? 'en').toLowerCase()
    const serviceLang =
      lang === 'en' ? 'en' : lang.startsWith('zh-tw') ? 'zh-TW' : lang.startsWith('zh') ? 'zh-CN' : lang

    return code.replace(
      /(https:\/\/ai\.boraydata\.com\/agent)(?!\?)/g,
      `$1?lang=${serviceLang}`
    )
  },

  locales: {
    root: {
      label: 'English',
      lang: 'en',
      title: BRAND,
      description: 'Agent discoverability audit and Agent Card hosting. Make every agent know you.',
      themeConfig: themeFor(
        'root',
        [
          { text: 'Agents', link: 'https://ai.boraydata.com/agent', target: '_blank', rel: 'noopener' },
          { text: 'Articles', link: '/writing/', activeMatch: '/writing/' },
          { text: 'Diagnose', link: '/diagnostic', activeMatch: '/diagnostic' },
          { text: 'Reports', link: '/reports/', activeMatch: '/reports/' },
          { text: 'Agent Card', link: '/agent-card' },
          { text: 'About', link: '/about', activeMatch: '/about' }
        ],
        {
          '/writing/': [
            {
              text: 'Articles',
              items: [
                { text: 'All articles', link: '/writing/' },
                { text: 'What is GEO', link: '/writing/what-is-geo' },
                { text: 'What is AEO', link: '/writing/what-is-aeo' },
                { text: 'What is an Agent Card', link: '/writing/agent-card' },
                { text: 'A2A vs MCP', link: '/writing/a2a-vs-mcp' },
                { text: 'What is AP2', link: '/writing/ap2' },
                { text: 'What is ACP', link: '/writing/acp' },
                { text: 'The agent payment stack', link: '/writing/agent-payment-stack' },
                { text: 'Agent payments and security', link: '/writing/agent-payment-security-report' },
                { text: 'GA4 generative AI report', link: '/writing/ga4-generative-ai-report' },
                { text: 'BM25: The Formula That Still Runs Search', link: '/writing/bm25-lexical-search' },
                { text: 'What Is a Rank Model? Three Taxonomies, One Funnel, and a Ceiling', link: '/writing/what-is-a-rank-model' },
                { text: 'Rerank: The Silent 512-Token Wall', link: '/writing/rerank-512-token-wall' }
              ]
            }
          ]
        }
      )
    },

    zh: {
      label: '简体中文',
      lang: 'zh-CN',
      link: '/zh/',
      title: BRAND,
      description: 'Agent 可发现性审计与 Agent Card 托管。让每一个 Agent 都知道你。',
      themeConfig: themeFor(
        'zh',
        [
          { text: '智能体', link: 'https://ai.boraydata.com/agent', target: '_blank', rel: 'noopener' },
          { text: '文章', link: '/zh/writing/', activeMatch: '/zh/writing/' },
          { text: '诊断', link: '/zh/diagnostic', activeMatch: '/zh/diagnostic' },
          { text: '报告', link: '/zh/reports/', activeMatch: '/zh/reports/' },
          { text: 'A2A 通道', link: '/zh/a2a-channel' },
          { text: 'Agent Card', link: '/zh/agent-card' },
          { text: '关于', link: '/zh/about', activeMatch: '/zh/about' }
        ],
        {
          '/zh/writing/': [
            {
              text: '文章',
              items: [
                { text: '全部文章', link: '/zh/writing/' },
                { text: '什么是 GEO', link: '/zh/writing/what-is-geo' },
                { text: 'AEO 是什么', link: '/zh/writing/what-is-aeo' },
                { text: 'Agent Card 是什么', link: '/zh/writing/agent-card' },
                { text: 'A2A 与 MCP 的关系', link: '/zh/writing/a2a-vs-mcp' },
                { text: 'AP2 是什么', link: '/zh/writing/ap2' },
                { text: 'ACP 是什么', link: '/zh/writing/acp' },
                { text: '智能体支付栈', link: '/zh/writing/agent-payment-stack' },
                { text: '智能体支付与安全', link: '/zh/writing/agent-payment-security-report' },
                { text: 'GA4 生成式 AI 报告', link: '/zh/writing/ga4-generative-ai-report' },
                { text: 'BM25：一个公式，活了三十二年', link: '/zh/writing/bm25-lexical-search' },
                { text: '排序模型：三套分类法，一个漏斗，一条天花板', link: '/zh/writing/what-is-a-rank-model' },
                { text: 'Rerank：那道静默的 512 token 墙', link: '/zh/writing/rerank-512-token-wall' }
              ]
            }
          ]
        }
      )
    },

    'zh-tw': {
      label: '繁體中文',
      lang: 'zh-TW',
      link: '/zh-tw/',
      title: BRAND,
      description: 'Agent 可發現性稽核與 Agent Card 託管。讓每一個 Agent 都認識你。',
      themeConfig: themeFor('zh-tw', [
        { text: '智能體', link: 'https://ai.boraydata.com/agent', target: '_blank', rel: 'noopener' },
        { text: '首頁', link: '/zh-tw/' },
        { text: '文章（簡體）', link: '/zh/writing/' },
        { text: 'Agent Card', link: '/zh/agent-card' }
      ])
    },

    ja: {
      label: '日本語',
      lang: 'ja',
      link: '/ja/',
      title: BRAND,
      description:
        'エージェント可視性の監査と Agent Card のホスティング。すべてのエージェントにあなたを知らせる。',
      themeConfig: themeFor('ja', [
        { text: 'エージェント', link: 'https://ai.boraydata.com/agent', target: '_blank', rel: 'noopener' },
        { text: 'ホーム', link: '/ja/' },
        { text: '記事（英語）', link: '/writing/' },
        { text: 'Agent Card', link: '/agent-card' }
      ])
    },

    ko: {
      label: '한국어',
      lang: 'ko',
      link: '/ko/',
      title: BRAND,
      description:
        '에이전트 가시성 감사와 Agent Card 호스팅. 모든 에이전트가 당신을 알도록.',
      themeConfig: themeFor('ko', [
        { text: '에이전트', link: 'https://ai.boraydata.com/agent', target: '_blank', rel: 'noopener' },
        { text: '홈', link: '/ko/' },
        { text: '글 (영문)', link: '/writing/' },
        { text: 'Agent Card', link: '/agent-card' }
      ])
    },

    de: {
      label: 'Deutsch',
      lang: 'de',
      link: '/de/',
      title: BRAND,
      description:
        'Agent-Sichtbarkeitsprüfung und Agent-Card-Hosting. Damit jeder Agent Sie kennt.',
      themeConfig: themeFor('de', [
        { text: 'Agenten', link: 'https://ai.boraydata.com/agent', target: '_blank', rel: 'noopener' },
        { text: 'Start', link: '/de/' },
        { text: 'Artikel (Englisch)', link: '/writing/' },
        { text: 'Agent Card', link: '/agent-card' }
      ])
    },

    fr: {
      label: 'Français',
      lang: 'fr',
      link: '/fr/',
      title: BRAND,
      description:
        "Audit de visibilité des agents et hébergement d'Agent Card. Pour que chaque agent vous connaisse.",
      themeConfig: themeFor('fr', [
        { text: 'Agents', link: 'https://ai.boraydata.com/agent', target: '_blank', rel: 'noopener' },
        { text: 'Accueil', link: '/fr/' },
        { text: 'Articles (anglais)', link: '/writing/' },
        { text: 'Agent Card', link: '/agent-card' }
      ])
    },

    es: {
      label: 'Español',
      lang: 'es',
      link: '/es/',
      title: BRAND,
      description:
        'Auditoría de visibilidad para agentes y alojamiento de Agent Card. Para que cada agente te conozca.',
      themeConfig: themeFor('es', [
        { text: 'Agentes', link: 'https://ai.boraydata.com/agent', target: '_blank', rel: 'noopener' },
        { text: 'Inicio', link: '/es/' },
        { text: 'Artículos (inglés)', link: '/writing/' },
        { text: 'Agent Card', link: '/agent-card' }
      ])
    },

    pt: {
      label: 'Português',
      lang: 'pt',
      link: '/pt/',
      title: BRAND,
      description:
        'Auditoria de visibilidade para agentes e hospedagem de Agent Card. Para que todo agente conheça você.',
      themeConfig: themeFor('pt', [
        { text: 'Agentes', link: 'https://ai.boraydata.com/agent', target: '_blank', rel: 'noopener' },
        { text: 'Início', link: '/pt/' },
        { text: 'Artigos (inglês)', link: '/writing/' },
        { text: 'Agent Card', link: '/agent-card' }
      ])
    },

    ru: {
      label: 'Русский',
      lang: 'ru',
      link: '/ru/',
      title: BRAND,
      description:
        'Аудит видимости для агентов и хостинг Agent Card. Чтобы каждый агент знал о вас.',
      themeConfig: themeFor('ru', [
        { text: 'Агенты', link: 'https://ai.boraydata.com/agent', target: '_blank', rel: 'noopener' },
        { text: 'Главная', link: '/ru/' },
        { text: 'Статьи (англ.)', link: '/writing/' },
        { text: 'Agent Card', link: '/agent-card' }
      ])
    },

    ar: {
      label: 'العربية',
      lang: 'ar',
      link: '/ar/',
      title: BRAND,
      description:
        'تدقيق ظهور الوكلاء واستضافة Agent Card. ليعرفك كل وكيل.',
      themeConfig: themeFor('ar', [
        { text: 'وكلاء', link: 'https://ai.boraydata.com/agent', target: '_blank', rel: 'noopener' },
        { text: 'الرئيسية', link: '/ar/' },
        { text: 'المقالات (بالإنجليزية)', link: '/writing/' },
        { text: 'Agent Card', link: '/agent-card' }
      ])
    }
  },

  themeConfig: {
    logo: '/favicon.svg',
    siteTitle: BRAND,
    footer: {
      message: 'Make every agent know you.',
      copyright: '© 2026 DotWellKnown'
    }
  },

  /**
   * 报告目录与订阅源的唯一真相是 data/reports/catalog.json。
   * 构建时从它生成两个机器入口，避免页面列表和 JSON 各写一遍然后走形：
   *   /reports.json     全部报告 + 系列定义 + 排期
   *   /reports/feed.xml Atom 订阅源（新一期先到这里）
   * 目录变了忘了改这两个文件这件事，从此不会发生——它是构建产物。
   */
  async buildEnd(siteConfig) {
    await emitMarkdown(siteConfig.outDir)

    const catalog = JSON.parse(await readFile(resolve(ROOT, 'data/reports/catalog.json'), 'utf8'))
    const esc = (s: string) =>
      String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

    const reports = [...catalog.reports].sort((a, b) => (a.published < b.published ? 1 : -1))
    const latest = reports[0]

    const payload = {
      version: catalog.version,
      site: SITE,
      generated: new Date().toISOString().slice(0, 10),
      layers: catalog.layers,
      series: catalog.series,
      reports: reports.map((r) => ({
        ...r,
        url: SITE + r.url,
        urlZh: SITE + r.urlZh
      })),
      planned: catalog.planned,
      machine: {
        feed: `${SITE}/reports/feed.xml`,
        catalog: `${SITE}/reports.json`,
        diagnostic: `${SITE}/api/diagnose`
      }
    }
    await writeFile(join(siteConfig.outDir, 'reports.json'), JSON.stringify(payload, null, 2) + '\n')

    const entries = reports
      .map(
        (r) => `  <entry>
    <title>${esc(r.title)}</title>
    <id>${SITE}${r.url}</id>
    <link rel="alternate" type="text/html" hreflang="en" href="${SITE}${r.url}"/>
    <link rel="alternate" type="text/html" hreflang="zh-CN" href="${SITE}${r.urlZh}"/>
    <published>${r.published}T00:00:00Z</published>
    <updated>${r.updated ?? r.published}T00:00:00Z</updated>
    <category term="${esc(r.series)}"/>
    <summary type="text">${esc(r.headline)}</summary>
  </entry>`
      )
      .join('\n')

    const feed = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>DotWellKnown — Reports</title>
  <subtitle>Dated reports on whether machines can find, quote and transact with a brand.</subtitle>
  <id>${SITE}/reports/</id>
  <link rel="self" type="application/atom+xml" href="${SITE}/reports/feed.xml"/>
  <link rel="alternate" type="text/html" href="${SITE}/reports/"/>
  <updated>${latest.published}T00:00:00Z</updated>
  <author>
    <name>DotWellKnown</name>
    <uri>${SITE}/</uri>
  </author>
  <rights>CC BY 4.0</rights>
${entries}
</feed>
`
    await mkdir(join(siteConfig.outDir, 'reports'), { recursive: true })
    await writeFile(join(siteConfig.outDir, 'reports/feed.xml'), feed)
  }
})
