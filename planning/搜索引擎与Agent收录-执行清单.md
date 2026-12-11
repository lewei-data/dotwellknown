# 收录与引用执行清单

> 目标：让 Bing、Google、百度、搜狗，以及 Agent 侧（ChatGPT Search、Copilot、Gemini、Claude、Perplexity、豆包、元宝）能发现、收录、并引用 `dotwellknown.io`。
> 基线日期：2026-12-11。域名 2026-12-09 上线，属全新站，下面所有"预计时间"都按新站算。

---

## 0. 先看这一句

站内该做的已经做完了：静态 HTML、robots、sitemap、llms.txt、JSON-LD、Agent Card、IndexNow 密钥全部在线，11 种爬虫 UA 实测 200。
**现在缺的只有两件事：各引擎的提交入口还没开，站外还没有一条引用。** 收录靠提交，引用靠别人提到你。

---

## 1. 时间预期（新站，诚实版）

| 引擎 | 首次收录 | 稳定收录 | 说明 |
|---|---|---|---|
| Bing | 24–72 小时 | 1–2 周 | IndexNow 已推，提交 sitemap 后最快 |
| Google | 3–14 天 | 3–6 周 | 新域名有观察期，靠外链加速 |
| 百度 | 2–6 周 | 2–3 个月 | 中文页 + 中文外链是前提 |
| 搜狗 | 2–6 周 | 2–3 个月 | 索引体量小，随百度联动 |
| 头条（豆包） | 2–4 周 | 1–2 个月 | 字节自建索引 |
| Brave（Claude） | 数天–2 周 | 3–4 周 | 无后台，只能逐条提交 URL |
| AI 回答里被引用 | 2–8 周 | 3 个月+ | 前提是被索引 + 有第三方提及 |

---

## 2. 本次已经准备好的东西

| 资产 | 位置 | 状态 |
|---|---|---|
| robots.txt（含 13 条 AI 爬虫 Allow） | `docs/public/robots.txt` | 在线 |
| sitemap（43 条，带 hreflang） | 构建生成 | 在线 |
| llms.txt | `docs/public/llms.txt` | 在线 |
| Agent Card | `docs/public/.well-known/agent-card.json` | 在线 |
| IndexNow 密钥 + 推送脚本 | `docs/public/19aafd….txt`、`scripts/indexnow.mjs` | 密钥在线，43 条已推（2026-12-11） |
| 全站最后的真实提交时间 | `docs/.vitepress/lastmod.json` | 已接入 sitemap |
| 站长平台验证串注入 | `docs/.vitepress/verification.json` | 待填 |
| 站外实体锚点 | `docs/.vitepress/identity.json` | 目前只有 GitHub |
| 抓取自检 | `scripts/crawl-check.mjs` | `npm run crawl-check` |
| 一键构建部署 | `package.json` | `npm run deploy` |

常用命令：

```bash
npm run docs:build    # 构建（自动刷新 lastmod.json）
npm run deploy        # 构建 + wrangler deploy
npm run crawl-check   # 部署后自检：端点、11 种爬虫 UA、sitemap、JSON-LD
npm run indexnow      # 把 sitemap 里的 URL 全量推给 IndexNow
```

---

## 3. 五个引擎，逐个开

### 3.1 Google Search Console（优先做，一次到位）

1. 打开 <https://search.google.com/search-console>（大陆需代理，我实测本机直连不通）。
2. 添加资源 → 选 **域名**（不是"网址前缀"），输入 `dotwellknown.io`。
3. 验证方式选 **DNS**：Cloudflare → DNS → 添加记录
   - 类型 `TXT`，名称 `@`，内容 `google-site-verification=…`（GSC 给的那串），TTL 自动
   - 回 GSC 点"验证"，通常 1–5 分钟生效
4. 左侧 **索引 → 站点地图** → 提交 `sitemap.xml`。
5. **网址检查**：粘 `https://dotwellknown.io/` → "请求编入索引"。每天配额约 10 条，按这个顺序用：
   `/` → `/writing/what-is-geo` → `/writing/agent-card` → `/writing/a2a-vs-mcp` → `/reports/avi-2026-12`
6. 验收：**网页**报告里出现"已编入索引"；`site:dotwellknown.io` 能查到。

坑：
- Google 的 **Indexing API 只对招聘页（JobPosting）和直播页（BroadcastEvent）生效**，普通文章推了没用，别在这上面花时间。
- 不要用任何"快速收录"第三方服务。
- 域名属性验证一次，覆盖 http/https、www/非 www、所有子域。

### 3.2 Bing Webmaster Tools（对 Agent 最重要）

为什么最重要：ChatGPT Search、Copilot、DuckDuckGo 的索引上游是 Bing。**Bing 不收录，AI 基本不会引用你。**

1. 打开 <https://www.bing.com/webmasters>，用 Google 账号登录。
2. 首选 **"从 Google Search Console 导入"**（免二次验证，点两下完成）；没有 GSC 就手动添加站点。
3. 手动验证三选一：
   - XML 文件 `BingSiteAuth.xml` → 丢进 `docs/public/`，重新部署
   - meta `msvalidate.01` → 填 `verification.json` 的 `bing`
   - DNS TXT
4. **站点地图** → 提交 `https://dotwellknown.io/sitemap.xml`。
5. **IndexNow** → 填已有密钥 `19aafd6d620f5b2a5e7d6279ee3db8b4`，密钥位置 `https://dotwellknown.io/19aafd6d620f5b2a5e7d6279ee3db8b4.txt`。
6. 可选但推荐：**设置 → API 访问 → 生成 API key**，之后可用 URL Submission API 每天推 1 万条（比 UI 快得多）。
7. 验收：**Index Explorer** 里能看到 `dotwellknown.io` 的 URL。

### 3.3 百度搜索资源平台（中文场景的地基）

1. 打开 <https://ziyuan.baidu.com> → 用户中心 → 站点管理 → 添加网站，填 `https://dotwellknown.io`。
2. 验证三选一：
   - HTML 文件：百度给 `baidu_verify_code-xxxx.html`，**原文件名**丢进 `docs/public/`，重新部署
   - meta `baidu-site-verification` → 填 `verification.json` 的 `baidu`
   - CNAME
3. **普通收录 → sitemap** → 提交 `https://dotwellknown.io/sitemap.xml`。
4. **普通收录 → API 提交**：拿 token，然后

   ```bash
   printf 'https://dotwellknown.io/zh/\nhttps://dotwellknown.io/zh/writing/what-is-geo\n' > urls.txt
   curl -H 'Content-Type:text/plain' --data-binary @urls.txt \
     "http://data.zz.baidu.com/urls?site=https://dotwellknown.io&token=你的token"
   ```

5. 验收：**索引量**从 0 开始涨；`site:dotwellknown.io` 有结果。

坑：
- `ping.baidu.com/sitemap` 接口已废（我实测返回 500），别用。
- 不备案也能收录，但抓取慢、权重低；不建议为一个验证站去折腾备案。
- 百度看中文标题和中文正文：`/zh/` 的 title 已改成中文，正文本来就是中文。
- 中文外链（知乎、百家号、CSDN）对百度的作用远大于英文外链。

### 3.4 搜狗站长平台

1. <https://zhanzhang.sogou.com> → 添加站点 → 验证（文件 `sogousiteverification.txt` 或 meta `sogou_site_verification`）。
2. 提交 sitemap + 手动提交首页与 `/zh/` 几个核心页。
3. 搜狗索引体量小，但腾讯元宝、QQ 浏览器会用；两周看一次即可。

### 3.5 头条 / 360（可选，20 分钟）

- 头条搜索站长平台 <https://zhanzhang.toutiao.com>：验证 + sitemap。豆包的检索走字节自建索引，这条对"豆包认识你"有用。
- 360 站长平台 <https://zhanzhang.so.com>：验证 + sitemap，顺手做。

### 3.6 Brave / Yandex

- Brave 没有站长后台，唯一入口是 <https://search.brave.com/submit-url>，**一次一个 URL**，不用登录。Claude 的 web search 用它，值得手动提交 5 个核心页。
- Yandex 已被 IndexNow 覆盖，不必单独提交。

---

## 4. 验证串往哪填

| 平台给的验证方式 | 落点 | 之后做什么 |
|---|---|---|
| DNS TXT | Cloudflare DNS 加记录 | 回平台点验证 |
| HTML 文件（`google….html`、`baidu_verify_….html`、`sogousiteverification.txt`、`BingSiteAuth.xml`） | 原文件名放进 `docs/public/` | `npm run deploy` |
| meta 标签 | `docs/.vitepress/verification.json` 对应键 | `npm run deploy` |

`verification.json` 的键与 meta 名对应关系：

```json
{
  "google": "google-site-verification 的 content",
  "bing": "msvalidate.01 的 content",
  "baidu": "baidu-site-verification 的 content",
  "sogou": "sogou_site_verification 的 content",
  "so": "360-site-verification 的 content",
  "toutiao": "toutiao_site_verification 的 content"
}
```

填完部署，打开首页看源码，`<head>` 里应出现对应 `<meta>`。

---

## 5. 站外引用：决定"被引用"的那一半

AI 答案引用的往往不是排名第一的页面，而是被多个第三方页面反复指向的那个。以下按"见效速度"排序。

### 英文侧

1. **GitHub README**（今天，10 分钟）
   `lewei-data/dotwellknown` 顶部加一行：`**DotWellKnown.io** — GEO audit and Agent Card hosting. → https://dotwellknown.io`
   GitHub 是 LLM 训练语料里权重最高的来源之一，也是 Bing/Google 必爬的站。
2. **X / LinkedIn 资料页**（今天）
   Website 字段填 `https://dotwellknown.io`；发一条 launch 帖，附首页链接和那张 AVI 报告的数字。
3. **dev.to / Medium / Hashnode**（本周，3 篇）
   把 `what-is-geo`、`agent-card`、`a2a-vs-mcp` 同步过去，设置 `canonical_url` 指回原文，避免重复内容。
4. **Hacker News — Show HN**（一次）
   标题模板：`Show HN: DotWellKnown – Audit whether AI agents can read your site`。发完当天在线回评论。
5. **Reddit**（先参与再发）
   r/SEO、r/bigseo、r/LLMDevs、r/AI_Agents。别直接丢链接，用"我们扫了 50 个品牌，0 家有 Agent Card"这种数据帖切入。
6. **Product Hunt**（可选）
   launch 一次，拿到一批带域名的引用页。
7. **awesome 列表 / 目录**
   找 `awesome-ai-agents`、`awesome-mcp-servers`、A2A 生态目录，提 PR 加一行。被收录即得一条高权重外链。
8. **Wikidata**（后置）
   等有 2–3 家媒体报道再建条目，否则容易被删。建了以后 `identity.json` 的 `sameAs` 加上 Wikidata URL，实体消歧会明显变好。

### 中文侧（对百度/搜狗权重最高）

1. **知乎专栏**：同步《什么是 GEO》《Agent Card 是什么》，文末放原文链接。
2. **掘金 / CSDN**：技术向长文，标题带"GEO""A2A""Agent 可发现性"。
3. **百家号 + 公众号**：百度对百家号权重最高；公众号文章会被搜狗索引。
4. **V2EX / 即刻**：发"我做了个站，检查你的网站能不能被 AI 读到"的讨论帖。

### 每一条外链的写法

- 锚文本用 **DotWellKnown.io** 或 **DotWellKnown**，别用"点击这里"。
- 同一段里给一句可被摘走的定义：`DotWellKnown.io audits whether AI retrieval pipelines can actually read a site.`
- 链到具体文章页，不要全站只链首页。

---

## 6. 内容"可被引用"的六条硬规则

1. 每个页面第一段有一句能独立摘走的定义句（`X is …` / `X 是……`）。
2. 数字必须带口径和日期：`39.7/100，50 个品牌，2026-12-09 以 GPTBot 抓取`。
3. 对比用表格——生成式引擎最爱引用表格。
4. 有作者/机构署名与更新日期（JSON-LD 里已有 `datePublished` / `dateModified`）。
5. 一个概念一个 URL，别让 `/` 和 `/zh/` 抢同一个词。
6. 报告发布后不改数字，只出新版（这条已经在做，保持）。

---

## 7. 监控节奏

| 频率 | 动作 |
|---|---|
| 每次部署后 | `npm run crawl-check`；有新页面就 `npm run indexnow` |
| 每周一 | 在 Bing / Google / 百度 / 搜狗 各查一次 `site:dotwellknown.io`，把条数记到下表 |
| 每周 | 问 ChatGPT、Perplexity、Gemini、豆包同一句："DotWellKnown 是什么？" 记录是否提到、是否给链接 |
| 每周 | GSC 看"网页"报告：已发现未编入索引 / 已编入索引；Bing 看 Index Explorer |
| 每月 | GSC 的"查询"报告反推该写什么；对比 AVI 报告的新旧版本 |

收录追踪表（每周填一次）：

| 日期 | Bing | Google | 百度 | 搜狗 | AI 提及 |
|---|---|---|---|---|---|
| 2026-12-11 | 0 | 0 | 0 | 0 | 0 |
|  |  |  |  |  |  |

---

## 8. 不要做的事

- 买外链、站群、批量目录提交——新站最容易被判作弊。
- 用 Google Indexing API 推普通页面（无效）。
- 为了"显得新"频繁改内容让 lastmod 全站刷新（现在已按真实提交时间走）。
- 隐藏文字、关键词堆砌、给爬虫和用户看不同内容。
- 一天内向 IndexNow 重复推同一批 URL 十几次。

---

## 9. 变更记录

2026-12-11：

- `docs/.vitepress/config.mts`：sitemap 的 lastmod 改为读 `lastmod.json`；`sameAs` 改为读 `identity.json`；head 注入站长平台验证 meta。
- `docs/.vitepress/identity.json`：新增，站外实体锚点（当前 GitHub）。
- `docs/.vitepress/verification.json`：新增，六个平台的验证串占位。
- `docs/.vitepress/lastmod.json`：新增，43 个页面的真实最后提交时间。
- `scripts/lastmod.mjs`：新增，构建前生成上面的文件；浅克隆时保留旧值。
- `scripts/crawl-check.mjs`：新增，部署后抓取自检。
- `package.json`：`docs:build` 前置 lastmod；新增 `deploy`、`crawl-check`。
- `docs/index.md`、`docs/zh/index.md`：补英文/中文 `<title>`，让首页标题带关键词而不是只有品牌名。
- `wrangler.jsonc`：`run_worker_first: true`，否则静态路径不进 Worker，`Accept: text/markdown` 的内容协商永远不会执行。
- `docs/public/og.jpg` + `config.mts`：补 1200×630 分享卡与 `og:image` / `twitter:image`，社交分享和 AI 卡片不再缺图。
- `scripts/crawl-check.mjs`：修掉 ASI 语法问题；线上 7 个端点、11 种爬虫 UA、sitemap、JSON-LD 全项通过。
