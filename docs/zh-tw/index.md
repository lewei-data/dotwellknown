---
layout: home
titleTemplate: false

hero:
  name: DotWellKnown
  text: 讓每一個 Agent 都認識你
  tagline: Agent 可發現性稽核與 Agent Card 託管。讓機器在第一次請求裡，就確認你是誰、能做什麼、怎麼呼叫。
  actions:
    - theme: brand
      text: 從 GEO 開始
      link: /zh/writing/what-is-geo
    - theme: alt
      text: 查看本站的 Agent Card
      link: /zh/agent-card

features:
  - icon: 🔍
    title: GEO 稽核
    details: 檢查你的網站是否被 GPTBot、ClaudeBot、PerplexityBot 正確讀取。渲染方式、robots 策略、結構化資料，逐項核對。
  - icon: 📇
    title: Agent Card 託管
    details: 在 <code>/.well-known/agent-card.json</code> 上放一張符合 A2A 規範的服務契約。這是 Agent 世界裡的門牌號碼。
  - icon: 🔗
    title: A2A 接入驗證
    details: 驗證你的 Agent Card 能否被客戶端發現、解析、呼叫，並確認整條鏈路的回應時間與格式。
  - icon: 🧭
    title: 三層堆疊診斷
    details: ADO（找得到）→ APO（被引用）→ ATO（能成交）。先定位你卡在哪一層，再決定投什麼資源。
---

## 這個站是什麼

DotWellKnown 是一個驗證站，也是一個樣板。

它做三件事：把 AI 時代的可見性拆成可測量的三層，給出每一層的檢查清單，然後親手把最小可行的那一版跑起來。首頁、文章、`/.well-known/agent-card.json`，全部公開可見——你可以直接拿它當參照物，對照看你自己的網站差在哪。

它不是又一個 SEO 工具。SEO 的對象是搜尋引擎的排序，而這裡討論的對象是**一個會自己決定要不要呼叫你的 Agent**。判斷標準從「排名第幾」變成了「契約是否可信、能力是否可解析、呼叫是否成功」。

## 從哪裡開始讀

如果你是第一次來，按這個順序：

1. [什麼是 GEO](/zh/writing/what-is-geo) —— 搞清楚被檢索、被發現、被參與這三層的差別
2. [Agent Card 是什麼](/zh/writing/agent-card) —— 看一份機器可讀的服務契約長什麼樣
3. [A2A 與 MCP 的關係](/zh/writing/a2a-vs-mcp) —— 弄清縱向的工具呼叫和橫向的 Agent 協作不是競爭

想直接看技術實作，可以打開 [本站的 Agent Card](/zh/agent-card)，或者用命令列取一次：

```bash
curl -s https://dotwellknown.io/.well-known/agent-card.json
```

## 關於語系

本站以 11 種語言發布。長篇文章提供**簡體中文**與**英文**兩種原文，其餘語系提供在地化的首頁，並導向英文長文。繁體中文的首頁是完整在地化版本，文章部分暫指向簡體原文。

- [简体中文](/zh/) ｜ [繁體中文](/zh-tw/) ｜ [English](/) ｜ [日本語](/ja/) ｜ [한국어](/ko/)
- [Deutsch](/de/) ｜ [Français](/fr/) ｜ [Español](/es/) ｜ [Português](/pt/) ｜ [Русский](/ru/) ｜ [العربية](/ar/)
