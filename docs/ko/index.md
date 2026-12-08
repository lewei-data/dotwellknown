---
layout: home
titleTemplate: false

hero:
  name: DotWellKnown
  text: 모든 에이전트가 당신을 알도록
  tagline: 에이전트 가시성 감사와 Agent Card 호스팅. 기계가 첫 번째 요청에서 당신이 누구인지, 무엇을 할 수 있는지, 어떻게 호출하는지 알 수 있도록.
  actions:
    - theme: brand
      text: GEO부터 읽기
      link: /en/writing/what-is-geo
    - theme: alt
      text: 이 사이트의 Agent Card
      link: /en/agent-card

features:
  - icon: 🔍
    title: GEO 감사
    details: GPTBot, ClaudeBot, PerplexityBot이 당신의 사이트를 실제로 읽을 수 있는지 확인합니다. 렌더링 방식, robots 정책, 구조화 데이터를 항목별로 점검.
  - icon: 📇
    title: Agent Card 호스팅
    details: <code>/.well-known/agent-card.json</code>에 A2A 규격을 따르는 서비스 계약을 게시합니다. 에이전트 세계의 주소 표지판입니다.
  - icon: 🔗
    title: A2A 연결 검증
    details: Agent Card가 발견·해석·호출 가능한지 검증하고, 전체 체인의 응답 시간과 형식을 확인합니다.
  - icon: 🧭
    title: 삼계층 진단
    details: GEO(검색됨) → ADO(발견됨) → APO(참여됨). 어느 계층에서 멈췄는지 파악한 뒤 투자합니다.
---

## 이 사이트는 무엇인가

DotWellKnown은 동작하는 사이트이자 참조용 샘플입니다.

세 가지를 합니다. AI 시대의 가시성을 세 개의 측정 가능한 계층으로 나누고, 각 계층의 점검 목록을 제시하며, 그 최소 구현을 직접 만들어 보여줍니다. 홈페이지, 글, `/.well-known/agent-card.json` — 모두 공개되어 있어 자사 사이트와 무엇이 다른지 직접 비교할 수 있습니다.

또 하나의 SEO 도구가 아닙니다. SEO가 최적화하는 대상은 순위 알고리즘입니다. 여기서 다루는 것은 **호출할지 스스로 판단하는 에이전트**입니다. 성공 기준은 "몇 위에 랭크되는가"에서 "계약은 신뢰할 수 있는가, 능력은 해석 가능한가, 호출은 성공하는가"로 이동합니다.

## 어디서부터 읽을까

첫 방문이라면 이 순서를 권합니다.

1. [GEO란 무엇인가](/en/writing/what-is-geo) — 검색됨·발견됨·참여됨 세 계층의 차이를 이해하기
2. [Agent Card란 무엇인가](/en/writing/agent-card) — 기계 판독 가능한 서비스 계약의 실제 형태 보기
3. [A2A와 MCP의 관계](/en/writing/a2a-vs-mcp) — 세로 방향 도구 연결과 가로 방향 에이전트 협업이 경쟁하지 않는 이유

기술적 실물을 바로 보고 싶다면 [이 사이트의 Agent Card](/en/agent-card)를 열거나 명령줄에서 가져오세요.

```bash
curl -s https://dotwellknown.io/.well-known/agent-card.json
```

## 언어

이 사이트는 11개 언어로 제공됩니다. 장문 글은 **중국어(간체)**와 **영어**로 제공되며, 나머지 9개 언어는 영어 장문으로 연결되는 로컬라이즈된 랜딩 페이지를 제공합니다.

- [简体中文](/) ｜ [繁體中文](/zh-tw/) ｜ [English](/en/) ｜ [日本語](/ja/) ｜ [한국어](/ko/) ｜ [Deutsch](/de/)
- [Français](/fr/) ｜ [Español](/es/) ｜ [Português](/pt/) ｜ [Русский](/ru/) ｜ [العربية](/ar/)
