---
title: 诊断
description: 免费的 Agent 就绪度诊断。以 GPTBot 身份请求你的站点、不执行 JavaScript，从可读性、robots 策略、JSON-LD、sitemap、llms.txt、Agent Card 六个维度打分。
---

# Agent 就绪度诊断

一次请求，六项检查，一个 0–100 的分数。它做的就是爬虫会做的那件事：只发 `GET`、不执行 JavaScript、用 GPTBot 的身份、8 秒超时。

<Diagnose lang="zh" />

## 查了什么

| 检查项 | 什么算通过 |
| --- | --- |
| AI 可读性 | 正文出现在第一次响应里，至少 800 字符，有 `<h1>` |
| AI 爬虫许可 | GPTBot、ClaudeBot、PerplexityBot、Google-Extended、CCBot 这些没有被根路径 `Disallow` |
| 结构化数据 | 有 `application/ld+json`，且 `Organization` 节点带稳定的 `@id` |
| 站点地图 | `/sitemap.xml` 能返回 URL，最好带 `lastmod` |
| llms.txt | 文件存在且有实质内容 |
| Agent Card | `/.well-known/agent-card.json` 能解析，且 `name`、`description`、`url`、`version`、`skills` 齐全 |

权重是 30 / 20 / 20 / 10 / 5 / 15。分数是个路由工具，不是评级：它告诉你先修哪一层。

## 两句实话

**分数不等于排名。** 它测的是管线——机器能不能物理上读到、解析出来。实体强度（模型认不认你是谁）是另一个问题，一次请求测不出来。

**llms.txt 只占 5 分，是故意的。** 实测的爬虫日志反复显示，几乎没有检索型爬虫会来取这个文件。本站自己放了一份，因为成本为零；但它不会改变你的可见性。

## 报告也可以发到邮箱

在上面那个表单里留下邮箱，这个域名就进了每周重扫的队列，六个维度的证据加修复清单会以 PDF 形式发过来。每份报告底部都有退订链接，邮箱只用于发报告。

这个页面只负责登记。扫描、出 PDF、发信是另外一个定时任务在跑，所以上面的诊断接口仍然是无状态的。

## 直接调接口

```bash
curl -s "https://dotwellknown.io/api/diagnose?url=example.com&lang=zh" | jq .
```

接口无状态：没有账号、没有队列、没有数据库。会拒绝内网地址和非 80/443 端口。如果你需要固定出口 IP，或者想在自己网络里跑，同一份代码可以作为普通 Node 服务运行——见仓库里的 `src/server.mjs`。
