---
title: GA4 生成式 AI 报告是引用计数器
description: GA4 新增的 Generative AI 报告按页面、国家、设备给出 AI Overviews 与 AI Mode 的曝光、点击和 CTR，数据自 2026 年 5 月 18 日起。本文说明它到底在数什么、七件它答不了的事，以及怎么把它接进一套引用指数。
date: 2026-12-13
---

# GA4 生成式 AI 报告是引用计数器

**2026 年 12 月 10 日，Google 在 GA4 里加了一份 `Generative AI` 报告。** 位置在「报告 → Search Console」，按页面、国家、设备给出曝光、点击和 CTR，数据回溯到 2026 年 5 月 18 日。这是 AI 搜索第一份可审计的第一方数字。

它只数一件事：**你的链接在 AI 答案里被显示出来，并且有人点了。** 它不数被提到、被推荐、被当作答案的唯一来源。这些至今没有第一方仪表。

先记住三个数字，再谈限制：

- **2026 年 5 月 18 日** —— 数据的第一天，没有更早的回填。
- **48 小时** —— Search Console 采集完成到进入 GA4 的延迟。
- **13.6%** —— 143 个站点在 2026 年 9–11 月的中位水平：AI 功能占其 Google 点击的份额（[Siege Media](https://searchengineland.com/google-ai-clicks-rise-traditional-search-clicks-fall-study-503770)，2026 年 12 月）。

## 这份报告到底是什么

| 字段 | 值 |
| --- | --- |
| 位置 | 报告 → Search Console → Generative AI |
| 数据来源 | 已关联的 Search Console 资源。GA4 本身不采集这些数字。 |
| 指标 | 展示、点击、CTR——定义与 Search Console 那份报告完全一致 |
| 维度 | 页面、国家/地区、设备 |
| 历史 | 自 2026 年 5 月 18 日起；已关联的 GSC 报表最多 16 个月 |
| 延迟 | GSC 采集后约 48 小时 |
| 合并 | 不合并。AI 数字与活跃用户、会话、关键事件分开呈现 |

要让它出现，三个条件必须同时成立：

1. **GA4 的网站数据流已关联一个 Search Console 资源。** 绑定是一对一的：一个数据流对一个资源、一个资源对一个数据流、一个 Analytics 资源只能绑一个 GSC 数据流。两边覆盖的页面集合要一致，否则页面表和站点对不上。
2. **你拥有 Analytics 的编辑者权限，以及 GSC 的已验证所有权。**
3. **`Search Console` 这个报告集合已发布。** 它出厂是未发布状态；没人去「库」里发布，菜单里就根本不会有这一项。

你的埋点不需要任何改动。这些数字是从 Search Console 原样搬过来的，定义也一致——这也正是它永远和会话对不上的原因：点击是「有人在 Google 搜索里选了一个链接」，会话是「页面加载并且标签触发」。被拦截的脚本、同意状态、重定向、广告拦截器都夹在两个数字之间，再怎么调配置也补不平。

## 一次曝光同时意味着三件事

Google 的定义是刻意收窄的：

1. **指向你 URL 的链接被渲染出来并且可见。** 没有链接的品牌提及算 0。只有 favicon 算 0。折叠在「展开更多」后面的链接，要等人点开才计入。
2. **你的页面被选为某个生成式答案的支撑来源**——不只是被索引，也不只是在十条蓝链里排着。
3. **发生的界面是 Google 搜索里的生成式功能**：AI Overviews 或 AI Mode。Discover 有独立的一份报告；Gemini App、Search Labs 实验、以及所有非 Google 的助手都不在范围内。

所以这个指标的本质是：**一个带点击的、链接级的引用计数器。** 它比 SEO 曾经拥有的多，比 GEO 需要的少。

| 它能证明 | 它不能证明 |
| --- | --- |
| 某个页面有资格、被检索到、并作为来源被展示 | 答案的文字里提到了你的品牌 |
| 有人在那条链接和答案之间选了链接 | 答案影响了这个选择，或这次访问产生了转化 |
| 是哪个 URL、哪个国家、什么设备、哪一天 | 是哪个问题生成了这个答案 |
| Google 的 AI 界面确实能带来流量 | AI 正在挤占你的自然点击 |

## 七件它答不了的事

| 限制 | 它排除了什么 |
| --- | --- |
| 没有查询词维度 | 关键词级诊断。你能看到 `/writing/x` 拿到 1,240 次曝光，看不到用户问的是什么。 |
| AI Overviews 与 AI Mode 合并 | 把变化归因到摘要卡或对话式界面。没有任何筛选器能把两者拆开。 |
| 只覆盖 Google 搜索 | 关于 ChatGPT、Gemini、Perplexity、Copilot 的任何结论。那些走 GA4 单独的 `AI Assistant` 渠道，而该渠道明确排除 AIO 与 AI Mode。 |
| 不能与会话、关键事件关联 | 「AI 转化率」。这份数据里不存在这个数，任何自定义渠道也造不出来：AI 点击带着和普通结果一样的 `google / organic` 来源进来。 |
| 曝光要求链接可见，且图表按资源聚合 | 从未变成链接的品牌曝光。同一个 AI 答案里你站点的两条链接，图表算 1 次曝光、页面表算 2 次，所以图表合计和表格合计必然不等。 |
| 数据自 2026 年 5 月 18 日起，无回填 | 同比。第一次诚实的同比要等到 2027 年 5 月。 |
| GA4 侧没有 Data API 和 BigQuery 字段 | 任何从 GA4 取数的管道。GSC 的批量导出里同样没有生成式 AI 字段。唯一可编程入口是 Search Analytics API。 |

其中两条是结构性的，不是临时的。

**查询词缺口是隐私决定。** Google 的理由是：AI 查询长、口语化、常常一次性，单条查询无法在满足匿名阈值的前提下暴露。替代品是 Search Console Insights 里的 query group 卡片：把语义相近的搜索聚成「热门 / 上升 / 下降」三组，每组给曝光和一个 impression share——按 20 个百分点分五档，且只有超过 100 次曝光的组才显示。它是份额，只不过被四舍五入进了桶里。

**合并缺口是产品边界。** Google 报出点击，却不接到点击之后发生了什么；而同一次点击进入 GA4 时只是普通自然流量。结果是一个干净、却没有分母的分子：AI 点击能数得很准，但没有会话级推断，一次转化都归不上去。

## 三种算错的方式

### 1. 用会话除以 AI 曝光

一个算例：28 次 AI 点击、940 次 AI 曝光、同批页面 260 个自然搜索会话。AI CTR 是 3%。总会有人拿 260 除以 940，报出 27.7%。

第二个数没有意义。它把所有自然访客放进分子，分母却只有看过 AI 答案的人。站得住的表述要窄得多：这 260 次访问里有 28 次由 AI 功能送来，约 11%。

### 2. 只看站点级 CTR

Siege 样本的中位 AI CTR 是 1.07%，常规结果是 1.46%，站点内比值 0.83x。可是十种页面类型里有九种打赢了自己的常规 CTR。拖累来自首页：它拿走了 10% 的 AI 曝光，而常规 CTR 高达 4.18%，因为搜品牌名的人直接点蓝链。在 SaaS 站点上，首页的 AI CTR 只有常规的 0.06 倍。

所以「站点级 AI CTR 低于站点级搜索 CTR」几乎说明不了什么。先按页面类型切。

### 3. 把两个 scope 相加

`overall` 的定义就是**包含**生成式 AI 结果的整体表现。把 `overall` 和 `generativeAi` 相加，等于把每一次 AI 点击算了两遍。

正确做法是相减——而且只减点击。曝光按资源聚合：同一个 AI 功能里你站点的两条链接只算一次曝光，而两个 scope 如何分摊这一次曝光，Google 没有文档。点击相减站得住，曝光相减只是近似。

## 放回 ADO → APO → ATO

| 层级 | 问题 | 指数 | 这份报告贡献什么 |
| --- | --- | --- | --- |
| ADO —— AI 发现优化 | AI 能不能找到你、抓到你、读懂你？ | AVI | 一个前置条件。抓不到的页面不可能成为来源。 |
| APO —— AI 引用优化 | AI 会不会把你当证据、引用你？ | ACI | **部分。** 它只数页面级的「带链接引用」，别的不数。 |
| ATO —— AI 成交优化 | Agent 能不能不问人就完成交易？ | ATI | 什么也不贡献。 |

中间那一行要读仔细。ACI 问的是「答案有没有把你当证据」，这份报告回答的是更窄的问题：「答案有没有显示一条指向你的链接」。一个页面完全可以是某个答案的唯一依据、在正文里被点名，却记 0 次曝光——因为从头到尾没有渲染链接。

**它是引用率的地板，不是引用率的度量。** 这仍然是进步：一条可审计的地板，胜过一个不可审计的估算。

在它之上值得建三个比值：

- **引用覆盖率** = 至少有 1 次 AI 曝光的页面数 ÷ 已索引页面数。衡量站点有多少内容具备资格，不衡量带来多少流量。
- **AI 点击份额** = AI 点击 ÷ overall 点击，同资源、同日期，只算点击。它回答的是「我的 Google 流量里有多大比例已经是在答案内部决定的」。
- **引用缺口** = impression share − 点击份额，按 query group 算。缺口大意味着答案已经自足：人看完就走。这是一个内容决策，不自动等于标题问题。

## 不走界面怎么取

GA4 的 Data API 目前没有这份报告的出口。Search Analytics API 有：

```bash
TOKEN=$(gcloud auth print-access-token)

curl -s -X POST \
  "https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Aexample.com/searchAnalytics/query" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "startDate": "2026-05-18",
    "endDate": "2026-12-12",
    "type": "web",
    "scope": "generativeAi",
    "dimensions": ["page"],
    "rowLimit": 25000
  }'
```

接进去之前要知道五件事：

- `scope` 只有两个值。`overall` 是默认值、包含 AI 结果；`generativeAi` 只返回 AI 功能。已有的集成不改也不会坏。
- `type` 必须是 `web`、`webMultimodal` 或 `discover`。三种类型都有生成式 AI 数据；Search 与 Discover 是两份报告、两次调用。
- `scope` 为 `generativeAi` 时**不返回 `position`**。不要拿这个端点做排名曲线。
- 该时间窗内没有 AI 曝光的资源返回**零行**，不是零值。空数组要当「无数据」处理，永远不要当 0。
- `rowLimit` 取值 1–25,000，默认 1,000，返回按点击排序的前若干行。要资源总量就把维度去掉。配额沿用 Search Analytics 的常规限制：每站点每用户每分钟 1,200 次查询，每项目每分钟 40,000 次、每天 30,000,000 次。

## 目前唯一的公开基准

Siege Media 拉了 143 个客户与合作方资源的这份报告，每个资源自 2026 年 5 月 18 日起至少有 20,000 次 AI 曝光，比较 6–8 月与 9 月 1 日至 11 月 29 日。所有数字都是站点级中位数。

| 指标 | 中位站点 |
| --- | --- |
| AI 点击，环比 | **+1%** |
| 常规搜索点击，同期 | **−14%** |
| AI 占 Google 点击份额，秋季 | **13.6%** |
| 该份额的变化 | +1.9 个百分点；78% 的站点上升 |
| AI CTR / 常规 CTR | 1.07% / 1.46%；站点内中位 **0.83x** |
| Google 点击同比（8–11 月） | **−28%**；21% 的站点增长 |
| 既涨 AI 点击又跌常规点击的站点 | 31% |

页面类型比站点均值重要得多：

| 页面类型 | 同页 AI CTR ÷ 常规 CTR |
| --- | --- |
| 数据 / 研究 | 1.66x |
| 工具 / 模板 | 1.45x |
| 博客 / 指南 | 1.40x |
| 对比 / 评测 | 1.39x |
| 列表 / 分类 | 1.39x |
| 导航页 | 1.37x |
| 产品 / 服务 | 1.31x |
| 价格页 | 1.15x |
| 首页 | 0.33x |

博客与对比页拿走了 61% 的 AI 曝光，同时录得所有类型里最低的绝对 AI CTR：被看到最多，被点最少。

按行业看，中位 AI 份额从电商 19.1%、家庭服务 18.8%、金融 16.7%、教育 14.7%、房产与旅游 13.2%、健康 10.8%，一路降到 B2B SaaS 的 9.8%。七个行业里只有两个的 AI 点击环比正增长：B2B SaaS +18%、电商 +15%。

Google 自己在点击数据上线当天的说法是：AI 功能每周向全网送去数十亿次点击，其中近三分之一的点击去向了用户过去一年没有从搜索访问过的站点。

这三句话要和数字一起说：样本是该机构自己的客户与合作方，不是随机抽样；没有给出国别拆分；该机构本身卖 GEO 服务，这一点它自己的页面也写了。

有一处表面矛盾值得解开。Google 说，在每天都有 AI 曝光的站点中，**50% 的 AI 功能 CTR 高于其搜索整体 CTR**；Siege 报的中位站点内比值是 0.83x。两者可以同时成立：Google 的总体是「每天都出现」的站点，Siege 的是一个客户组合，而单是首页的拖累就足以把站点均值压到 1.0 以下，同时多数单页仍打赢自己的基线。

## 它不能证明什么

- **不能证明 AI 正在蚕食自然流量。** 没有反事实：我们无法知道那些页面在没有 AI 答案压顶的情况下能拿多少点击。常规点击下降、AI 点击持平，这组线条同时兼容好几种解释，包括需求变化和季节性。
- **不能衡量影响力。** 一个零点击的答案可以改变某个人买什么，却不发出一张访问。引用计数器看不见这件事，任何基于 referrer 的方法也看不见。
- **不是市场估计。** 143 个非随机资源说明不了整个网页世界在发生什么。

## 常见问题

**GA4 现在能看到 AI Overviews 和 AI Mode 的点击了吗？**
能。2026 年 12 月 10 日新增的 `Generative AI` 报告按页面、国家、设备给出曝光、点击和 CTR，数据自 5 月 18 日起，来源于已关联的 Search Console 资源。

**能把 AI Overviews 和 AI Mode 分开看吗？**
不能。Google 合并报告，也不提供筛选器。Search 与 Discover 可以分开，因为那是两份报告、两个 API `type` 值。

**能看到查询词吗？**
不能。最接近的替代品是 Search Console Insights 里的 query group 卡片：把相似搜索聚成组，对超过 100 次曝光的组给出 20 个百分点一档的 impression share。

**能进 BigQuery 吗？**
从 GA4 不行：截至 2026 年 12 月 13 日，这份报告没有文档化的 Data API 或 BigQuery 导出，Search Console 的批量导出里也没有生成式 AI 字段。要从 Search Analytics API 拉，再自己按页面和日期关联。

**为什么我的账号里没有这份报告？**
三种常见原因：灰度还没到该资源——上线数日后仍是部分开放；资源的 AI 曝光量不够；或者站点在「设置 → Search generative AI」里被排除在生成式 AI 功能之外。

## 数据说明

- 全部数字截至 **2026 年 12 月 13 日**。GA4 报告上线三天，仍在灰度；早期看不到属正常。
- Google 的数据异常页记录过一次日志错误：**2026 年 11 月 9–11 日**的生成式 AI 曝光被记录偏低。把这段作为基线，基数就是低的。
- Search Console 用太平洋时间，GA4 用资源时区。日级数字不会完全对齐。
- Search Console 按 canonical URL 计，Analytics 记录实际加载的 URL。重定向与参数会放大差异。
- 本站会在该功能抵达本资源后，用与基准报告相同的「带日期、发布后不回头改数」的方式，发布自己的读数。

## 来源

- Google Analytics，《Generative AI report》帮助页与《What's new in Google Analytics》，2026 年 12 月 10 日。
- Google Search Central，《Generative AI performance data and platform properties in the Search Console API》，2026 年 12 月 9 日。
- Google，《New Search Console insights for generative AI features》，2026 年 12 月 1 日。
- Search Engine Journal，[AI Overview & AI Mode clicks now show up in GA4 and the Search Console API](https://www.searchenginejournal.com/google-ai-overview-ai-mode-clicks-ga4-search-console-api/601140/)，2026 年 12 月 11 日。
- Search Engine Land，[Google AI clicks rise 1% as traditional search clicks fall 14%](https://searchengineland.com/google-ai-clicks-rise-traditional-search-clicks-fall-study-503770)，2026 年 12 月 4 日。
- Search Engine Roundtable，[Google added googsrc=ai-uk to UK Google Search AI features](https://www.seroundtable.com/googsrc-ai-uk-42686.html)，2026 年 12 月 7 日。
- Google，[Search Analytics: query](https://developers.google.com/webmaster-tools/v1/searchanalytics/query)，参考文档更新于 2026 年 12 月 9 日。
