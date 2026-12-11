---
title: 什么是 GEO
description: GEO（Generative Engine Optimization）是让内容被生成式引擎检索、理解并引用的方法。本文给出定义、与 SEO 的分野，以及 GEO → ADO → APO → ATO 的三级栈。
date: 2026-12-09
---

# 什么是 GEO

**GEO 是 Generative Engine Optimization 的缩写，中文一般译作「生成式引擎优化」。** 它研究的是同一件事：当一个用户向 AI 提问，而不只是敲关键词搜索时，你的内容如何成为那个被引用的答案。

把这个词拆开看就清楚了：

- **Generative Engine**：不是返回十条蓝色链接，而是直接生成一段回答的引擎。ChatGPT、Claude、Perplexity、Gemini，以及国内的豆包、元宝、Kimi，都属于这一类。
- **Optimization**：不是猜测算法权重，而是把内容的可抓取性、可解析性、可信度做成工程问题，逐项达标。

一句话定义：**GEO 是让机器在生成答案时愿意引用你的那套工程实践。**

## GEO 与 SEO 的三个分野

很多人把 GEO 当成 SEO 的升级版。这个类比有一半是对的，另一半会误导你。

**第一，读者变了。** SEO 的第一读者是排序算法，它给你一个位置，人再点进来。GEO 的第一读者是检索与生成管线，它读你的页面，然后决定要不要在答案里提你一句。中间那个人，可能从头到尾不会打开你的网站。

**第二，失败模式变了。** SEO 做得不好，结果是排名靠后，你还能看到自己排在第 30 位。GEO 做得不好，结果是**完全不在场**——没有排名可查，没有流量报表可看，你就是没被引用。这种沉默的失败最危险，因为它不给你反馈信号。

**第三，技术门槛变了。** SEO 时代，"网站能用浏览器打开"基本就够了。GEO 时代不够，因为读你页面的那个东西，可能根本不执行 JavaScript。

## 一个必须知道的技术事实

这是当前 GEO 里最容易被忽略、也最伤人的一条：

**主流 AI 爬虫不执行 JavaScript。**

Vercel 与 MERJ 的联合研究分析了真实的爬虫流量，结论是：GPTBot 只有约 **11.5%** 的请求会下载 JavaScript 文件，ClaudeBot 约 **23.84%**——但**它们下载了也不执行**。研究覆盖超过 5 亿次 GPTBot 请求，找不到任何一次 JavaScript 执行的证据。

这意味着一个用纯客户端渲染（CSR）搭起来的页面，在 GPTBot、ClaudeBot、PerplexityBot 眼里长这样：

```html
<div id="app"></div>
<script src="/assets/index-a1b2c3.js"></script>
```

正文一个字都没有。**你的内容质量再高，它也没读到。**

Googlebot 是例外——它有渲染队列，会跑一遍 headless Chromium。但这个例外有个陷阱：Google-Extended（决定内容能否用于 Gemini 的那条管线）并不继承 Googlebot 的渲染能力。所以一个页面可能"在 Google 搜索里排名第一"，同时在 AI 回答里完全不存在。

**解法不是"优化 JS"，是换渲染方式。** 静态生成（SSG）、服务端渲染（SSR）、或预渲染，让正文出现在第一次 HTML 响应里。这是 GEO 的地基，不是可选项。

## 三级栈：ADO → APO → ATO

把"AI 时代的可见"拆开，其实是三个递进的层次，每层只有一支指数在测它。混在一起谈，就会反复做无用功。

| 层 | 全称 | 核心问题 | 测它的指数 |
| --- | --- | --- | --- |
| ADO | AI Discovery Optimization | AI **找得到、抓得走、读得懂**吗 | AVI · AI 可见性指数 |
| APO | AI Presence Optimization | AI 愿不愿意**拿你当证据引用** | ACI · AI 可引用指数 |
| ATO | AI Transaction Optimization | agent 能不能**不问人直接成交** | ATI · AI 可交易指数 |

**第一层 ADO：解决"找得到、读得懂"。**
这一层是内容和水电煤。站点能不能被爬、正文在不在原始 HTML 里、robots.txt 有没有误封 AI 爬虫、有没有 sitemap、有没有 `llms.txt`、页面有没有清晰的标题层级和事实密度。做到这一层，检索管线才有可能碰到你。

**第二层 APO：解决"愿不愿意拿你当证据"。**
这一层是身份。读得到不等于引得到：引擎需要一个稳定的实体把事实挂上去——一个 `@id`、一个 `Organization` 节点、一组 `sameAs` 锚点；页面上的事实还得具体到能被原样搬进答案里。做到这一层，你才从"背景文字"变成"被引用的那一句"。

**第三层 ATO：解决"能不能成交"。**
这一层是交易本身。Agent 判断你是答案之后，能不能验证你是谁、调用一项能力、拿到结果、完成付款——中间不需要人来点确认。那就是固定路径上的 Agent Card、可达的 A2A 端点、幂等的任务语义、可读的付款条款。做到这一层，你进的不是 agent 的阅读清单，而是它的工作流。

三层的关系是**串行**的，不是并列的。ADO 不过关，后两层无从谈起——读不到就引不到，引不到就永远不会有交易被路由给你；ADO 做得再好，也换不来后两层的价值。

## 为什么现在做

三个原因，都指向同一个时间窗口。

**爬虫的量已经起来了。** 据 Vercel 的统计，GPTBot 单月在其网络上产生约 5.69 亿次请求，Claude 约 3.70 亿次，两者合计接近 Googlebot 同期的 20%。这不是试验性的流量，是正在形成规模的常态。

**但大多数站点还没准备好。** 有研究估计，35% 到 40% 的现代网站存在"关键内容对 AI 不可见"的问题。更直接的证据是新闻行业：约 **62%** 的新闻站点在 robots.txt 里封了 GPTBot，**69%** 封了 ClaudeBot，**67%** 封了 PerplexityBot。封锁的原因多半是版权谈判，但结果是一样的——主动退出了这个渠道。

**而供给端的门槛正在被重新定义。** 当一个品类还没有公认的标准答案时，先动手定义标准的人，往往就拿到了这个词的解释权。

## 一份可以直接用的检查清单

**ADO 层（先做这几件事，成本最低、收益最直接）**

- [ ] 用 `curl -s https://你的域名 | grep 关键句` 确认正文在原始 HTML 里，而不是靠 JS 渲染
- [ ] 浏览器关掉 JavaScript 后重新打开首页，看内容是否还在
- [ ] 检查 robots.txt：`User-agent: *` 后面不是 `Disallow: /`；GPTBot、ClaudeBot、PerplexityBot、OAI-SearchBot 没有被误封
- [ ] 确认 Cloudflare 的 Bot Fight Mode 处于关闭状态——它会连 AI 爬虫一起挡
- [ ] 每个页面有唯一的 title、description、canonical
- [ ] 提交 sitemap.xml 到 Google Search Console 与 Bing Webmaster Tools
- [ ] 发布 `llms.txt`，并确认 `/llms.txt` 返回的是文本，不是状态 200 的 HTML 页面

**APO 层（实体与证据）**

- [ ] `Organization` JSON-LD，`@id` 固定不变
- [ ] `sameAs` 只指向真实存在、且你控制的页面
- [ ] 全站一个规范名称，site、llms.txt、各个 profile 上写法一致
- [ ] 论点带日期和数字，不堆形容词——那才是能被原样引用的东西

**ATO 层（有可交易的东西时再做）**

- [ ] 在 `/.well-known/agent-card.json` 放一份符合 A2A 规范的卡片，`skills` 逐条对应真实能力
- [ ] 任务接口具备幂等性，重复提交不会产生副作用
- [ ] 有明确的鉴权方案，并在 `securitySchemes` 里声明
- [ ] 失败路径有可读的错误码，而不是超时静默

## 三个常见误区

**误区一：把 GEO 当成"多写关键词给 AI 看"。**
生成式引擎不吃关键词密度。它吃的是清晰的定义、可验证的事实、明确的结构。一段"某某是最好的解决方案"的空话，不如一句"在 X 条件下，Y 方案的延迟比 Z 低 40%"。

**误区二：以为 Google 能渲染就等于 AI 能看见。**
这两条管线是分开的。你需要在原始 HTML 里就把内容备好，而不是寄希望于某个渲染器。

**误区三：把所有精力放在"被发现"，跳过"能被调用"。**
一张华丽的 Agent Card，如果背后没有一个读得到的站，只是一张名片。APO 的可信度和 ATO 的价值，都得先有 ADO 撑着。

## 下一步

读到这里，如果你想知道那张"机器可读的服务契约"到底长什么样，可以看[《Agent Card 是什么》](/zh/writing/agent-card)。如果你想弄清 A2A 和 MCP 是不是在抢同一块地盘，看[《A2A 与 MCP 的关系》](/zh/writing/a2a-vs-mcp)。

想直接看实物，打开 [本站的 Agent Card](/zh/agent-card)——本站就是一个跑在 Cloudflare Pages 上的最小验证样本。

---

**参考来源**

- Vercel × MERJ，《The rise of the AI crawler》——AI 爬虫 JavaScript 执行行为的实测数据
- Cloudflare，《Delivering Videos with Cloudflare》与服务特定条款——CDN 与非 HTML 内容的分发限制
- A2A Protocol 规范——Agent Card 的字段定义与发现机制
