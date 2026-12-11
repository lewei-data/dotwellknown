---
title: 本站的 Agent Card
description: DotWellKnown 的 Agent Card 实际内容、字段含义与验证方法。
---

# 本站的 Agent Card

这个站本身就是一个样本。下面这条地址是可访问的、返回 JSON 的、符合 A2A 协议约定路径的服务契约：

```
https://dotwellknown.io/.well-known/agent-card.json
```

## 直接取一次

```bash
curl -i https://dotwellknown.io/.well-known/agent-card.json
```

预期看到：

```
HTTP/1.1 200 OK
content-type: application/json
```

## 当前内容

```json
{
  "name": "DotWellKnown",
  "description": "Agent readiness audit, agent card hosting, and A2A discovery for enterprises.",
  "url": "https://dotwellknown.io",
  "version": "1.0.0",
  "provider": {
    "organization": "DotWellKnown",
    "url": "https://dotwellknown.io"
  },
  "documentationUrl": "https://dotwellknown.io/about",
  "defaultInputModes": ["text/plain"],
  "defaultOutputModes": ["application/json"],
  "capabilities": {
    "streaming": false,
    "pushNotifications": false
  },
  "skills": []
}
```

## 怎么看这张卡

**`skills` 是空数组，这不是遗漏。**

它诚实地表示：这个站目前还没有可被调用的能力，只完成了身份声明这一步。在 ATO 层的定义里，这属于"已声明、尚不可成交"的状态——比没有卡片好，比声明了假能力好。

等知识库检索或审计服务真正上线，`skills` 会补上第一项，`version` 也会跟着变。这是判断这个站是否真正开始干活的信号。

**`capabilities` 两个都是 `false`。**
不支持流式返回，也不支持服务端推送。因为现在没有长任务。声明 `true` 却没有实现，会让调用方在超时之后彻底失去信任。

## 三个验证命令

```bash
# 1. 路径是否可访问
curl -s -o /dev/null -w "%{http_code}\n" https://dotwellknown.io/.well-known/agent-card.json

# 2. JSON 是否合法
curl -s https://dotwellknown.io/.well-known/agent-card.json | jq .

# 3. 关键字段是否齐全
curl -s https://dotwellknown.io/.well-known/agent-card.json \
  | jq '{name, url, version, skills, capabilities}'
```

三条都过，这张卡才算真的能用。

## 卡片是怎么部署的

这个站跑在 Cloudflare Pages 上，卡片是一个静态文件：

```
docs/public/.well-known/agent-card.json
```

VitePress 构建时会把 `public/` 下的内容原样复制到输出目录，包括 `.well-known` 这种以点开头的隐藏目录。Cloudflare Pages 不会过滤它——这一点是实测确认过的，不是推测。

改卡片内容只需要改这个文件，提交，等 Pages 自动构建。没有服务端逻辑，也就不存在"服务挂了卡片取不到"的问题。

## 想给自己的站也加一张

最短路径：

1. 在你的站点根目录建 `public/.well-known/agent-card.json`
2. 把上面的 JSON 复制过去，改 `name`、`description`、`url`
3. 重新构建部署
4. 跑一遍上面那三条验证命令

`skills` 先留空数组也没关系。**先有身份，再有能力。**

更详细的字段说明在[《Agent Card 是什么》](/zh/writing/agent-card)。

同一张卡也挂在 MCP 端点上：`POST /mcp` 的 `get_agent_card` 工具。MCP 客户端不用再单独抓一次。
