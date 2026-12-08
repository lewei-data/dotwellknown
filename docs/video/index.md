---
title: 视频
description: 视频内容的存放位置与嵌入方式说明。
---

# 视频

这个站不放视频文件本身。

原因不是懒，是三个具体的限制叠在一起：

**一是存储限制。** Cloudflare Pages 单个文件上限 25 MiB，大约只够 1 到 2 分钟的 1080p。一条 5 分钟的视频就超了，拖拽上传时会被直接跳过。

**二是条款限制。** Cloudflare 的服务条款规定，免费版 CDN 只能用于网页和 API；把视频或其他大文件直接放在 CDN 上分发，属于违规使用，Cloudflare 有权限速甚至把内容重定向到一段"该内容已被限制"的提示（见 [Delivering Videos with Cloudflare](https://developers.cloudflare.com/fundamentals/reference/policies-compliances/delivering-videos-with-cloudflare/)）。合法的出口是把视频放在 Stream、Images 或 R2 上——那是另一套产品，不是 Pages。

**三是国内访问。** Cloudflare 在中国大陆没有节点。视频这种大流量内容，绕道境外节点的体验会明显变差。

## 所以视频放在哪

放在国内的视频平台，站内只做嵌入和索引。

这样做的额外好处是：平台自己有推荐算法，同一条内容在平台上是"被分发"，放在自己站上只是"被存放"。对一个还在积累受众的账号，前者重要得多。

## 嵌入方式

B 站、抖音、YouTube 都提供 iframe 嵌入。以 B 站为例，取到视频的 `aid` 或 `bvid` 之后：

```html
<iframe
  src="https://player.bilibili.com/player.html?bvid=BV1xxxxxxxxx&page=1"
  scrolling="no"
  frameborder="0"
  allowfullscreen="true"
  style="width:100%;aspect-ratio:16/9;border:none;">
</iframe>
```

VitePress 的 Markdown 里可以直接写 HTML，会被原样渲染。

## 这一页现在的状态

还没有视频。

第一条视频上线后，这里会变成一张清单：每条一个标题、一句话摘要、一个嵌入框。摘要要写成事实性的描述，因为 AI 爬虫读不到视频画面，它只能读到这段文字。

**视频对机器是不可见的，所以视频页的价值全部取决于你怎么写旁边的文字。** 这句话值得记住。

## 内容方向

计划中的方向，按优先级：

1. **Agent Card 实操** —— 从零部署一张卡，用命令行验证每一步
2. **GEO 审计演示** —— 拿一个真实站点，逐项检查它为什么不被 AI 读到
3. **协议对照** —— A2A 和 MCP 的调用流程，用可视化的方式演示差别

如果对某个方向特别想看，去 [GitHub 提一个 issue](https://github.com/lewei-data/dotwellknown/issues)。
