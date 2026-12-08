---
layout: home
titleTemplate: false

hero:
  name: DotWellKnown
  text: すべてのエージェントに、あなたを知らせる
  tagline: エージェント可視性の監査と Agent Card のホスティング。マシンが最初のリクエストで、あなたが誰か、何ができるか、どう呼び出すかを理解できるように。
  actions:
    - theme: brand
      text: GEO から読む
      link: /en/writing/what-is-geo
    - theme: alt
      text: このサイトの Agent Card
      link: /en/agent-card

features:
  - icon: 🔍
    title: GEO 監査
    details: GPTBot、ClaudeBot、PerplexityBot があなたのサイトを実際に読めるかを確認します。レンダリング方式、robots ポリシー、構造化データを項目ごとに点検。
  - icon: 📇
    title: Agent Card ホスティング
    details: <code>/.well-known/agent-card.json</code> に A2A 仕様に沿ったサービス契約を公開します。エージェント世界の住所表示板です。
  - icon: 🔗
    title: A2A 接続検証
    details: Agent Card が発見・解析・呼び出し可能かを検証し、チェーン全体の応答時間とフォーマットを確認します。
  - icon: 🧭
    title: 三層スタック診断
    details: GEO（検索される）→ ADO（発見される）→ APO（参加される）。どこで止まっているかを特定してから投資を決めます。
---

## このサイトについて

DotWellKnown は、動作するサイトであり、同時に参照用のサンプルです。

三つのことを行います。AI 時代の可視性を三つの測定可能な層に分解し、各層のチェックリストを示し、その最小構成を自ら実装します。ホームページ、記事、`/.well-known/agent-card.json`——すべて公開されているので、自社サイトとの差分をそのまま比較できます。

これはもう一つの SEO ツールではありません。SEO が最適化する対象はランキングアルゴリズムです。ここで扱うのは**呼び出すかどうかを自ら判断するエージェント**です。判断基準は「何位にランクされるか」から「契約は信頼できるか、能力は解析できるか、呼び出しは成功するか」へ移ります。

## 読む順序

初めての場合は、この順序を推奨します。

1. [GEO とは何か](/en/writing/what-is-geo) — 検索される・発見される・参加されるの三層の違いを理解する
2. [Agent Card とは何か](/en/writing/agent-card) — 機械可読なサービス契約が実際にどういう形かを知る
3. [A2A と MCP の関係](/en/writing/a2a-vs-mcp) — 縦方向のツール接続と横方向のエージェント協調が競合しない理由

技術的な実物をすぐ見たい場合は、[このサイトの Agent Card](/en/agent-card) を開くか、コマンドラインで取得してください。

```bash
curl -s https://dotwellknown.io/.well-known/agent-card.json
```

## 言語について

このサイトは 11 言語で公開されています。長文記事は**簡体中国語**と**英語**で提供され、残り 9 言語は英語の長文へ導くローカライズされたランディングページを用意しています。

- [简体中文](/) ｜ [繁體中文](/zh-tw/) ｜ [English](/en/) ｜ [日本語](/ja/) ｜ [한국어](/ko/) ｜ [Deutsch](/de/)
- [Français](/fr/) ｜ [Español](/es/) ｜ [Português](/pt/) ｜ [Русский](/ru/) ｜ [العربية](/ar/)
