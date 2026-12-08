# dotwellknown

DotWellKnown 的站点源码 —— [dotwellknown.io](https://dotwellknown.io)

一句话定位：**Agent 可发现性审计与 Agent Card 托管。让每一个 Agent 都知道你。**

这个仓库同时是内容站和技术样本：所有文章用 Markdown 写，构建成静态 HTML（保证 AI 爬虫能直接读到正文），并在 `/.well-known/agent-card.json` 上部署一份符合 A2A 规范的服务契约。

---

## 技术栈

| 部分 | 选型 |
| --- | --- |
| 站点框架 | [VitePress](https://vitepress.dev/) 1.x |
| 运行时 | Node.js >= 20 |
| 托管 | Cloudflare Pages |
| 域名 | dotwellknown.io |
| 内容格式 | Markdown（含 frontmatter） |

**刻意不使用 SSR / SPA。** 静态生成能保证正文出现在第一次 HTML 响应里——这是 GEO 的地基，因为主流 AI 爬虫不执行 JavaScript。

---

## 本地开发

```bash
npm install
npm run docs:dev        # http://localhost:5173
npm run docs:build      # 产物在 docs/.vitepress/dist
npm run docs:preview    # 预览构建产物
```

---

## 部署到 Cloudflare Pages

在 Cloudflare 后台的 Pages 项目 `dotwellknown` 里，连接本仓库的 `main` 分支，配置如下：

| 配置项 | 值 |
| --- | --- |
| Framework preset | VitePress |
| Build command | `npm run docs:build` |
| Build output directory | `docs/.vitepress/dist` |
| Node version | `20` 或更高（环境变量 `NODE_VERSION=22`） |

每次 push 到 `main` 会触发一次自动构建与部署。

**不要关闭 Bot Fight Mode 之外的 AI 爬虫访问。** 具体说：Cloudflare 的 Bot Fight Mode 必须保持关闭，否则 GPTBot、ClaudeBot、PerplexityBot 会被一并拦截，整站的 GEO 目标失效。

---

## 目录结构

```
.
├── docs/
│   ├── .vitepress/
│   │   ├── config.mts          # 站点配置：语言、sitemap、导航、SEO meta
│   │   └── theme/
│   │       ├── index.ts         # 主题入口
│   │       └── custom.css       # 品牌色与排版微调
│   ├── index.md                 # 首页
│   ├── writing/                 # 文章区
│   │   ├── index.md             # 文章列表
│   │   ├── what-is-geo.md
│   │   ├── agent-card.md
│   │   └── a2a-vs-mcp.md
│   ├── video/index.md           # 视频页（嵌入 B 站，不存视频文件）
│   ├── agent-card.md            # 本站 Agent Card 的说明页
│   ├── about.md
│   └── public/                  # 原样复制到站点根目录
│       ├── robots.txt
│       ├── favicon.svg
│       └── .well-known/
│           └── agent-card.json  # 对外公开的服务契约
├── package.json
└── README.md
```

---

## 写一篇新文章

1. 在 `docs/writing/` 下新建 `xxx.md`
2. 写 frontmatter：

```yaml
---
title: 文章标题
description: 一句话摘要，会进 SEO description 和 og:description
date: 2026-12-09
---
```

3. 在 `docs/writing/index.md` 里加一条链接
4. 在 `docs/.vitepress/config.mts` 的 `sidebar` 里加一项（如果需要出现在侧边栏）

**写作约定：**

- 正文第一段就要给定义或结论，不要铺垫
- 用二级标题切分，每节只讲一件事
- 数据必须带来源，不确定的数字不要写
- 代码块用真实可跑的命令，不要写 `your-domain` 之外的空壳

---

## 关键路径

| 路径 | 说明 |
| --- | --- |
| `/.well-known/agent-card.json` | Agent 服务契约，A2A 规范路径 |
| `/robots.txt` | 明确放行各类 AI 爬虫 |
| `/sitemap.xml` | 由 VitePress 自动生成 |
| `/agent-card` | 卡片的人类可读说明页 |

---

## 验证站点是否对 AI 可读

```bash
# 1. 正文是否在原始 HTML 里（不是靠 JS 渲染）
curl -s https://dotwellknown.io/writing/what-is-geo | grep -c "GEO"

# 2. Agent Card 是否可访问且是 JSON
curl -i https://dotwellknown.io/.well-known/agent-card.json

# 3. sitemap 是否存在
curl -s -o /dev/null -w "%{http_code}\n" https://dotwellknown.io/sitemap.xml
```

第一条返回 0，说明内容没有预渲染进 HTML，需要检查构建配置。

---

## 许可

Apache License 2.0，见 [LICENSE](./LICENSE)。
