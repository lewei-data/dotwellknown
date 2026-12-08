import { defineConfig } from 'vitepress'

const SITE = 'https://dotwellknown.io'
const BRAND = 'DotWellKnown'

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
  en: {
    outline: 'On this page',
    prev: 'Previous',
    next: 'Next',
    lastUpdated: 'Last updated',
    returnToTop: 'Return to top',
    menu: 'Menu',
    theme: 'Theme',
    edit: 'Edit this page on GitHub'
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
  root: { message: '让每一个 Agent 都知道你。', copyright: '© 2026 DotWellKnown' },
  'zh-tw': { message: '讓每一個 Agent 都認識你。', copyright: '© 2026 DotWellKnown' },
  en: { message: 'Make every agent know you.', copyright: '© 2026 DotWellKnown' },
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
 */
const PAGE_ALT: Record<string, Record<string, string>> = {
  home: {
    'zh-CN': '/',
    'zh-TW': '/zh-tw/',
    en: '/en/',
    ja: '/ja/',
    ko: '/ko/',
    de: '/de/',
    fr: '/fr/',
    es: '/es/',
    pt: '/pt/',
    ru: '/ru/',
    ar: '/ar/'
  },
  'writing/': { 'zh-CN': '/writing/', en: '/en/writing/' },
  'writing/what-is-geo': { 'zh-CN': '/writing/what-is-geo', en: '/en/writing/what-is-geo' },
  'writing/agent-card': { 'zh-CN': '/writing/agent-card', en: '/en/writing/agent-card' },
  'writing/a2a-vs-mcp': { 'zh-CN': '/writing/a2a-vs-mcp', en: '/en/writing/a2a-vs-mcp' },
  'agent-card': { 'zh-CN': '/agent-card', en: '/en/agent-card' },
  about: { 'zh-CN': '/about', en: '/en/about' },
  'a2a-channel': { 'zh-CN': '/a2a-channel', en: '/en/a2a-channel' },
  'video/': { 'zh-CN': '/video/', en: '/en/video/' }
}

/** 由源文件相对路径推出页面 key：去掉两字母或 zh-TW 形式的语种前缀，index.md 归一为 home */
function pageKey(relative: string): string {
  const m = relative.match(/^[a-z]{2}(?:-[a-z]{2})?\/(.+)$/i)
  const rest = m ? m[1] : relative
  if (rest === 'index.md') return 'home'
  return rest.replace(/index\.md$/, '').replace(/\.md$/, '')
}

export default defineConfig({
  lang: 'zh-CN',
  title: BRAND,
  titleTemplate: `:title · ${BRAND}`,
  description: 'Agent 可发现性审计与 Agent Card 托管。让每一个 Agent 都知道你。',

  cleanUrls: true,
  lastUpdated: true,
  metaChunk: true,

  sitemap: {
    hostname: SITE
  },

  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    ['meta', { name: 'author', content: BRAND }],
    ['meta', { name: 'robots', content: 'index, follow, max-image-preview:large' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:site_name', content: BRAND }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['meta', { name: 'theme-color', content: '#0a0a0a' }],
    ['link', { rel: 'alternate', type: 'application/json', href: '/.well-known/agent-card.json' }]
  ],

  transformHead({ pageData, title, description }) {
    const relative = pageData.relativePath
    const path = relative.replace(/index\.md$/, '').replace(/\.md$/, '')
    const url = `${SITE}/${path}`

    const langMatch = relative.match(/^([a-z]{2}(?:-[a-z]{2})?)\//i)
    const pageLang = langMatch
      ? langMatch[1].replace(/-([a-z]{2})$/i, (_, p) => '-' + p.toUpperCase())
      : 'zh-CN'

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

    return head
  },

  locales: {
    root: {
      label: '简体中文',
      lang: 'zh-CN',
      title: BRAND,
      description: 'Agent 可发现性审计与 Agent Card 托管。让每一个 Agent 都知道你。',
      themeConfig: themeFor(
        'root',
        [
          { text: '文章', link: '/writing/', activeMatch: '/writing/' },
          { text: '视频', link: '/video/', activeMatch: '/video/' },
          { text: 'A2A 通道', link: '/a2a-channel' },
          { text: 'Agent Card', link: '/agent-card' },
          { text: '关于', link: '/about', activeMatch: '/about' }
        ],
        {
          '/writing/': [
            {
              text: '文章',
              items: [
                { text: '全部文章', link: '/writing/' },
                { text: '什么是 GEO', link: '/writing/what-is-geo' },
                { text: 'Agent Card 是什么', link: '/writing/agent-card' },
                { text: 'A2A 与 MCP 的关系', link: '/writing/a2a-vs-mcp' }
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
      description:
        'Agent 可發現性稽核與 Agent Card 託管。讓每一個 Agent 都認識你。',
      themeConfig: themeFor('zh-tw', [
        { text: '首頁', link: '/zh-tw/' },
        { text: '文章（簡體）', link: '/writing/' },
        { text: 'Agent Card', link: '/en/agent-card' }
      ])
    },

    en: {
      label: 'English',
      lang: 'en',
      link: '/en/',
      title: BRAND,
      description:
        'Agent discoverability audit and agent card hosting. Make every agent know you.',
      themeConfig: themeFor(
        'en',
        [
          { text: 'Articles', link: '/en/writing/', activeMatch: '/en/writing/' },
          { text: 'Videos', link: '/en/video/', activeMatch: '/en/video/' },
          { text: 'A2A channel', link: '/en/a2a-channel' },
          { text: 'Agent Card', link: '/en/agent-card' },
          { text: 'About', link: '/en/about', activeMatch: '/en/about' }
        ],
        {
          '/en/writing/': [
            {
              text: 'Articles',
              items: [
                { text: 'All articles', link: '/en/writing/' },
                { text: 'What is GEO', link: '/en/writing/what-is-geo' },
                { text: 'What is an Agent Card', link: '/en/writing/agent-card' },
                { text: 'A2A vs MCP', link: '/en/writing/a2a-vs-mcp' }
              ]
            }
          ]
        }
      )
    },

    ja: {
      label: '日本語',
      lang: 'ja',
      link: '/ja/',
      title: BRAND,
      description:
        'エージェント可視性の監査と Agent Card のホスティング。すべてのエージェントにあなたを知らせる。',
      themeConfig: themeFor('ja', [
        { text: 'ホーム', link: '/ja/' },
        { text: '記事（英語）', link: '/en/writing/' },
        { text: 'Agent Card', link: '/en/agent-card' }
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
        { text: '홈', link: '/ko/' },
        { text: '글 (영문)', link: '/en/writing/' },
        { text: 'Agent Card', link: '/en/agent-card' }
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
        { text: 'Start', link: '/de/' },
        { text: 'Artikel (Englisch)', link: '/en/writing/' },
        { text: 'Agent Card', link: '/en/agent-card' }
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
        { text: 'Accueil', link: '/fr/' },
        { text: 'Articles (anglais)', link: '/en/writing/' },
        { text: 'Agent Card', link: '/en/agent-card' }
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
        { text: 'Inicio', link: '/es/' },
        { text: 'Artículos (inglés)', link: '/en/writing/' },
        { text: 'Agent Card', link: '/en/agent-card' }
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
        { text: 'Início', link: '/pt/' },
        { text: 'Artigos (inglês)', link: '/en/writing/' },
        { text: 'Agent Card', link: '/en/agent-card' }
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
        { text: 'Главная', link: '/ru/' },
        { text: 'Статьи (англ.)', link: '/en/writing/' },
        { text: 'Agent Card', link: '/en/agent-card' }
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
        { text: 'الرئيسية', link: '/ar/' },
        { text: 'المقالات (بالإنجليزية)', link: '/en/writing/' },
        { text: 'Agent Card', link: '/en/agent-card' }
      ])
    }
  },

  themeConfig: {
    logo: '/favicon.svg',
    siteTitle: BRAND,
    footer: {
      message: '让每一个 Agent 都知道你。',
      copyright: '© 2026 DotWellKnown'
    }
  }
})
