---
title: Agent Card 是什么
description: Agent Card 是 A2A 协议定义的服务契约，放在 /.well-known/agent-card.json 上，告诉其他 Agent 你是谁、能做什么、怎么调用。本文逐字段拆解并用真实验例说明。
date: 2026-12-09
---

# Agent Card 是什么

**Agent Card 是一份机器可读的服务契约。** 它放在一个固定的路径上，用 JSON 描述一个 Agent 的名字、能力、入口地址和交互方式。其他 Agent 或者客户端拿到这份卡，就知道你是谁、能做什么、该怎么调用你。

它不是给人看的介绍页，是给程序看的接口说明。区别在于：介绍页可以写得动人，服务契约必须写得准确。

## 为什么是 /.well-known/ 这个路径

`/.well-known/` 不是一个约定俗成的习惯，它有标准背书。

IETF 的 **RFC 8615** 定义了「Well-Known URIs」——一组固定路径，用于让自动化系统在不知道具体部署细节的情况下，也能稳定找到一个服务的元信息。常见的例子包括：

| 路径 | 用途 | 标准 |
| --- | --- | --- |
| `/.well-known/security.txt` | 安全联系渠道 | RFC 9116 |
| `/.well-known/acme-challenge/` | 证书签发验证 | RFC 8555 |
| `/.well-known/openid-configuration` | 身份服务的发现入口 | OpenID Connect |
| `/.well-known/agent-card.json` | Agent 的服务契约 | A2A Protocol |

这套设计背后有一个共同的思路：**发现行为必须先于调用行为，而发现的位置必须是可预测的。** 如果一个 Agent 要调用你，得先猜你的接口在哪，那协作就不可能规模化。

把这个路径想成门牌号。域名是你的地址，`/.well-known/` 是那个固定的门口，`agent-card.json` 是贴在门上的那张纸——写着这家提供什么服务、几点开门、找谁对接。

## 一份真实的卡片长什么样

这是本站正在运行的卡片，你可以直接取到：

```bash
curl -s https://dotwellknown.io/.well-known/agent-card.json
```

返回的内容大致是这样：

```json
{
  "name": "DotWellKnown",
  "description": "Agent 可发现性审计与 Agent Card 托管。",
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

它很短，但每一行都在回答一个具体问题。下面逐条拆。

## 字段拆解

**`name` —— 你是谁**
一个短名字，用于在列表、日志、对话中被引用。不要放长句，不要放营销语。

**`description` —— 你做什么**
一到两句话说明能力边界。这句话会被其他 Agent 用来判断"要不要把任务交给你"，所以写清楚**做什么**比写"业界领先"有用得多。

**`url` —— 你的入口在哪**
服务的根地址。注意这里填的应该是**服务的入口**，不是这个文档的地址。客户端会基于这个 `url` 去拼接后续的调用路径。

**`version` —— 你这一版是什么**
版本号的意义在 Agent 协作里比在普通网站大得多。当你的能力变了、接口变了，客户端需要知道"我调的还是不是原来那个东西"。

**`provider` —— 谁在运营**
组织名与组织地址。这是信任链条的起点：一个没有主体信息的 Agent，很难被允许执行有副作用的操作。

**`documentationUrl` —— 详细的说明书在哪**
卡片本身是摘要，详细文档放这里。人类可读的协议细节、错误码、示例请求，都不该塞进卡片里。

**`defaultInputModes` / `defaultOutputModes` —— 说什么语言**
MIME 类型的数组。`text/plain` 表示接受纯文本输入，`application/json` 表示返回结构化结果。这决定了客户端怎么序列化请求、怎么解析响应。

**`capabilities` —— 支持哪些交互特性**
两个常见字段：
- `streaming`：是否支持流式返回（对长任务很重要，客户端不用干等）
- `pushNotifications`：是否支持服务端主动推送进度

这两个都填 `false` 是完全合法的。**诚实比乐观重要**——声明了支持却没实现，比不声明更伤信任。

**`skills` —— 你能干哪些活**
这是整张卡片里最关键的部分。每一项技能是一个独立的能力单元，包含 `id`、`name`、`description`，还可以带 `tags`、`examples`、`inputModes`、`outputModes`。

一张 `skills` 为空的卡片是合法的，但它传递的信号很明确：**这个 Agent 还没有可执行的能力，只是占了个位置。**

**`securitySchemes` —— 怎么认证**
声明支持的鉴权方式（API Key、OAuth2、mTLS 等）。没有这一项，客户端默认你不需要认证——如果实际上需要，调用就会失败。

## 从发现到调用的完整链路

理解这张卡的价值，最好把它放回一次真实的协作流程里看：

```
1. 客户端拿到一个域名（可能是用户给的，也可能是搜索结果）
2. 请求 /.well-known/agent-card.json
3. 解析卡片：name、skills、url、securitySchemes
4. 判断：这件事我能不能交给它做？
5. 按 securitySchemes 完成认证
6. 向 url 发起任务请求
7. 接收结果，或订阅流式更新
```

第 3 步到第 4 步，是整条链路里最容易被低估的地方。**一个 Agent 决定要不要调用另一个 Agent，靠的就是这张卡里那几百个字节。** 描述含糊、能力夸大、认证没写清楚，都会在这一步被筛掉——而且你不会收到任何通知，因为对方只是静默地选择了别人。

## 怎么把它部署起来

**方式一：静态文件（最简单）**

如果你的站点是静态托管，直接把文件放到输出目录的对应位置：

```
public/
└── .well-known/
    └── agent-card.json
```

构建之后，它会出现在 `https://你的域名/.well-known/agent-card.json`。Cloudflare Pages 会保留 `.well-known` 这类隐藏目录，这一点已经实测确认。

**方式二：Worker 动态返回**

如果卡片内容需要根据环境变化（比如不同租户不同能力），用 Workers 动态生成：

```js
export default {
  async fetch(request) {
    const url = new URL(request.url)

    if (url.pathname === '/.well-known/agent-card.json') {
      return new Response(JSON.stringify({
        name: 'DotWellKnown',
        description: 'Agent 可发现性审计与 Agent Card 托管。',
        url: 'https://dotwellknown.io',
        version: '1.0.0',
        capabilities: { streaming: false },
        defaultInputModes: ['text/plain'],
        defaultOutputModes: ['application/json'],
        skills: []
      }, null, 2), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'public, max-age=300'
        }
      })
    }

    return new Response('Not Found', { status: 404 })
  }
}
```

**方式三：框架集成**
A2A 的官方 SDK 提供了把 Agent 卡自动挂载到服务上的能力，适合已经有服务端框架的场景。静态站用不上，但做真正的 Agent 服务时会用到。

## 怎么验证它是对的

三个检查，缺一不可：

**第一，路径能不能取到。**

```bash
curl -i https://dotwellknown.io/.well-known/agent-card.json
```

要看的是 `HTTP/1.1 200` 和 `Content-Type: application/json`。返回 HTML 错误页、或者 302 跳转，都算配置有问题。

**第二，JSON 能不能被解析。**

```bash
curl -s https://dotwellknown.io/.well-known/agent-card.json | jq .
```

`jq` 报错说明 JSON 有语法问题——最常见的是多余的逗号、没转义的中文引号。

**第三，必填字段是否齐全。**
`name`、`description`、`url`、`version`、`capabilities`、`defaultInputModes`、`defaultOutputModes`、`skills`。少任何一个，严格的客户端会直接拒绝解析。

## 四个常见错误

**错误一：把 `url` 写成了文档地址。**
`url` 是服务入口。如果客户端拿它去拼 API 路径，写成 `https://dotwellknown.io/about` 就会全部 404。

**错误二：`skills` 里写了还没有实现的能力。**
这是最伤的一类错误。声明了但调不通，对方的下一次调用就不会再来了，而且没有任何反馈。

**错误三：忘了 `securitySchemes`，但接口需要鉴权。**
客户端按"无需认证"去调，直接 401。它不会去猜你的认证方式。

**错误四：把卡片当成营销页。**
`description` 里塞满"行业领先""全方位赋能"，对判断毫无帮助。写"扫描站点并返回 agent-readiness 评分，检查项包括 X、Y、Z"，才是有效信息。

## 一张卡片的三种命运

同一个路径，三种写法，三种结果：

- **写得好**：被调用，被信任，成为工作流的一部分
- **写得空**：被读一次，然后被遗忘
- **根本没写**：在 Agent 的视角里不存在

第三种最常见，也最容易被忽视。因为从人的角度看，你的网站一切正常；从 Agent 的角度看，那里什么都没有。

---

**参考来源**

- IETF RFC 8615，《Well-Known Uniform Resource Identifiers》
- A2A Protocol 规范文档
- 本站 `/.well-known/agent-card.json` 的实际响应
