---
title: 什么是 GEO
description: GEO（Generative Engine Optimization）是让内容被生成式引擎检索、理解并引用的方法。本文给出定义、与 SEO 的分野，以及 GEO → ADO → APO 的三级可见性栈。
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

## 三级可见性栈：GEO → ADO → APO

把"AI 时代的可见"拆开，其实是三个递进的层次。混在一起谈，就会反复做无用功。

| 层级 | 全称 | 核心问题 | 交付物 |
| --- | --- | --- | --- |
| GEO | Generative Engine Optimization | AI 能不能**读到**你 | 可抓取的静态内容、结构化数据、正确的 robots 策略 |
| ADO | Agent Discovery Optimization | Agent 能不能**找到**你 | `/.well-known/agent-card.json`、能力声明、服务入口 |
| APO | Agent Participation Optimization | Agent 能不能**调用**你 | 可用的接口、鉴权方案、幂等的任务协议 |

**第一层 GEO：解决"读得到"。**
这一层讨论的是内容本身。站点能不能被爬、正文在不在原始 HTML 里、robots.txt 有没有误封 AI 爬虫、页面有没有清晰的标题层级和事实密度。做到这一层，你开始出现在 AI 的回答里，作为"被引用的来源"。

**第二层 ADO：解决"找得到"。**
这一层讨论的是身份。当 AI 不只想要一段文字，而是想要一个**能干活的东西**时，它需要知道去找谁、能做什么、怎么谈。这就是 Agent Card 的位置——一张放在固定路径上的、机器可读的服务契约。做到这一层，你从"一个网页"变成"一个可寻址的服务"。

**第三层 APO：解决"用得上"。**
这一层讨论的是协作。Agent 找到你之后，要能真正发起任务、拿到结果、处理失败与重试。这里涉及的是接口设计、认证、幂等性、状态机。做到这一层，你才真正进入了 Agent 的工作流。

三层的关系是**串行**的，不是并列的。第一层不过关，后两层无从谈起；第一层做得再好，也换不来后两层的价值。

## 为什么现在做

三个原因，都指向同一个时间窗口。

**爬虫的量已经起来了。** 据 Vercel 的统计，GPTBot 单月在其网络上产生约 5.69 亿次请求，Claude 约 3.70 亿次，两者合计接近 Googlebot 同期的 20%。这不是试验性的流量，是正在形成规模的常态。

**但大多数站点还没准备好。** 有研究估计，35% 到 40% 的现代网站存在"关键内容对 AI 不可见"的问题。更直接的证据是新闻行业：约 **62%** 的新闻站点在 robots.txt 里封了 GPTBot，**69%** 封了 ClaudeBot，**67%** 封了 PerplexityBot。封锁的原因多半是版权谈判，但结果是一样的——主动退出了这个渠道。

**而供给端的门槛正在被重新定义。** 当一个品类还没有公认的标准答案时，先动手定义标准的人，往往就拿到了这个词的解释权。

## 一份可以直接用的检查清单

**GEO 层（先做这几件事，成本最低、收益最直接）**

- [ ] 用 `curl -s https://你的域名 | grep 关键句` 确认正文在原始 HTML 里，而不是靠 JS 渲染
- [ ] 浏览器关掉 JavaScript 后重新打开首页，看内容是否还在
- [ ] 检查 robots.txt：`User-agent: *` 后面不是 `Disallow: /`；GPTBot、ClaudeBot、PerplexityBot、OAI-SearchBot 没有被误封
- [ ] 确认 Cloudflare 的 Bot Fight Mode 处于关闭状态——它会连 AI 爬虫一起挡
- [ ] 每个页面有唯一的 title、description、canonical
- [ ] 提交 sitemap.xml 到 Google Search Console 与 Bing Webmaster Tools

**ADO 层（有对外服务时再做）**

- [ ] 在 `/.well-known/agent-card.json` 放一份符合 A2A 规范的卡片
- [ ] 卡片里的 `url`、`description`、`skills` 与实际能力一致
- [ ] 用命令行或官方客户端验证卡片能被正确解析
- [ ] 卡片的 `Content-Type` 返回 `application/json`

**APO 层（产品化阶段）**

- [ ] 任务接口具备幂等性，重复提交不会产生副作用
- [ ] 有明确的鉴权方案，并在 `securitySchemes` 里声明
- [ ] 失败路径有可读的错误码，而不是超时静默

## 三个常见误区

**误区一：把 GEO 当成"多写关键词给 AI 看"。**
生成式引擎不吃关键词密度。它吃的是清晰的定义、可验证的事实、明确的结构。一段"某某是最好的解决方案"的空话，不如一句"在 X 条件下，Y 方案的延迟比 Z 低 40%"。

**误区二：以为 Google 能渲染就等于 AI 能看见。**
这两条管线是分开的。你需要在原始 HTML 里就把内容备好，而不是寄希望于某个渲染器。

**误区三：把所有精力放在"被发现"，跳过"能被调用"。**
一张华丽的 Agent Card，如果没有真正可调用的能力，只是一张名片。ADO 的价值只有在 APO 落地之后才会兑现。

## 下一步

读到这里，如果你想知道那张"机器可读的服务契约"到底长什么样，可以看[《Agent Card 是什么》](/zh/writing/agent-card)。如果你想弄清 A2A 和 MCP 是不是在抢同一块地盘，看[《A2A 与 MCP 的关系》](/zh/writing/a2a-vs-mcp)。

想直接看实物，打开 [本站的 Agent Card](/zh/agent-card)——本站就是一个跑在 Cloudflare Pages 上的最小验证样本。

---

**参考来源**

- Vercel × MERJ，《The rise of the AI crawler》——AI 爬虫 JavaScript 执行行为的实测数据
- Cloudflare，《Delivering Videos with Cloudflare》与服务特定条款——CDN 与非 HTML 内容的分发限制
- A2A Protocol 规范——Agent Card 的字段定义与发现机制
