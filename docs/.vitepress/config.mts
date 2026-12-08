import { defineConfig } from 'vitepress'

const SITE = 'https://dotwellknown.io'

export default defineConfig({
  lang: 'zh-CN',
  title: 'DotWellKnown',
  titleTemplate: ':title · DotWellKnown',
  description:
    'Agent 可发现性审计与 Agent Card 托管。让每一个 Agent 都知道你。',

  cleanUrls: true,
  lastUpdated: true,
  metaChunk: true,

  sitemap: {
    hostname: SITE
  },

  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    ['meta', { name: 'author', content: 'DotWellKnown' }],
    ['meta', { name: 'robots', content: 'index, follow, max-image-preview:large' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:site_name', content: 'DotWellKnown' }],
    ['meta', { property: 'og:locale', content: 'zh_CN' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['meta', { name: 'theme-color', content: '#0a0a0a' }],
    ['link', { rel: 'alternate', type: 'application/json', href: '/.well-known/agent-card.json' }]
  ],

  transformHead({ pageData, siteConfig }) {
    const path = pageData.relativePath.replace(/index\.md$/, '').replace(/\.md$/, '')
    const url = `${SITE}/${path}`
    const title = pageData.frontmatter.title || pageData.title || siteConfig.site.title
    const description =
      pageData.frontmatter.description || pageData.description || siteConfig.site.description

    return [
      ['link', { rel: 'canonical', href: url }],
      ['meta', { property: 'og:url', content: url }],
      ['meta', { property: 'og:title', content: title }],
      ['meta', { property: 'og:description', content: description }],
      ['meta', { name: 'twitter:title', content: title }],
      ['meta', { name: 'twitter:description', content: description }]
    ]
  },

  themeConfig: {
    logo: '/favicon.svg',
    siteTitle: 'DotWellKnown',

    nav: [
      { text: '文章', link: '/writing/', activeMatch: '/writing/' },
      { text: '视频', link: '/video/', activeMatch: '/video/' },
      { text: 'Agent Card', link: '/agent-card' },
      { text: '关于', link: '/about', activeMatch: '/about' }
    ],

    sidebar: {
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
    },

    socialLinks: [
      { icon: 'github', link: 'https://github.com/lewei-data/dotwellknown' }
    ],

    footer: {
      message: '让每一个 Agent 都知道你。',
      copyright: '© 2026 DotWellKnown · 北京乐微科技'
    },

    search: {
      provider: 'local'
    },

    outline: {
      label: '本页目录',
      level: [2, 3]
    },

    docFooter: {
      prev: '上一篇',
      next: '下一篇'
    },

    lastUpdatedText: '最后更新',
    returnToTopLabel: '回到顶部',
    sidebarMenuLabel: '目录',
    darkModeSwitchLabel: '主题',
    externalLinkIcon: true,

    editLink: {
      pattern: 'https://github.com/lewei-data/dotwellknown/edit/main/docs/:path',
      text: '在 GitHub 上编辑此页'
    }
  }
})
