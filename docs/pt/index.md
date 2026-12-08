---
layout: home
titleTemplate: false

hero:
  name: DotWellKnown
  text: Para que todo agente conheça você
  tagline: Auditoria de visibilidade para agentes e hospedagem de Agent Card. Para que uma máquina saiba, já na primeira requisição, quem você é, o que sabe fazer e como chamá-lo.
  actions:
    - theme: brand
      text: Começar pelo GEO
      link: /en/writing/what-is-geo
    - theme: alt
      text: Nossa Agent Card
      link: /en/agent-card

features:
  - icon: 🔍
    title: Auditoria GEO
    details: Verifique se GPTBot, ClaudeBot e PerplexityBot conseguem de fato ler seu site. Modo de renderização, política de robots, dados estruturados — ponto por ponto.
  - icon: 📇
    title: Hospedagem de Agent Card
    details: Publique em <code>/.well-known/agent-card.json</code> um contrato de serviço conforme a especificação A2A. É o endereço postal do mundo dos agentes.
  - icon: 🔗
    title: Verificação A2A
    details: Verifique se sua Agent Card é descoberta, analisável e chamável, confirmando latência e formato em toda a cadeia.
  - icon: 🧭
    title: Diagnóstico em três camadas
    details: GEO (encontrado) → ADO (descoberto) → APO (integrado). Identifique em qual camada você trava antes de investir.
---

## O que é este site

DotWellKnown é ao mesmo tempo um site em operação e um exemplo de referência.

Faz três coisas: decompõe a visibilidade na era da IA em três camadas mensuráveis, entrega uma lista de verificação para cada uma e depois constrói a menor versão funcional dessa pilha. Página inicial, artigos, `/.well-known/agent-card.json` — tudo público, para que você possa usá-lo como referência e ver onde seu próprio site difere.

Não é mais uma ferramenta de SEO. O SEO otimiza para um algoritmo de ranking. Aqui o sujeito é **um agente que decide sozinho se chama você**. O critério de sucesso muda de "em que posição estou" para "o contrato é confiável, a capacidade é analisável, a chamada funciona?".

## Por onde começar

Numa primeira visita, esta ordem rende mais:

1. [O que é GEO](/en/writing/what-is-geo) — entender a diferença entre encontrado, descoberto e integrado
2. [O que é uma Agent Card](/en/writing/agent-card) — ver como é um contrato de serviço legível por máquina
3. [A2A vs MCP](/en/writing/a2a-vs-mcp) — por que o acesso vertical a ferramentas e a colaboração horizontal entre agentes não competem

Se quiser ver o artefato técnico diretamente, abra [nossa Agent Card](/en/agent-card) ou busque na linha de comando:

```bash
curl -s https://dotwellknown.io/.well-known/agent-card.json
```

## Idiomas

Este site é publicado em onze idiomas. Os artigos longos existem em **chinês simplificado** e **inglês**; os outros nove idiomas oferecem uma página inicial localizada que direciona aos artigos em inglês.

- [简体中文](/) ｜ [繁體中文](/zh-tw/) ｜ [English](/en/) ｜ [日本語](/ja/) ｜ [한국어](/ko/) ｜ [Deutsch](/de/)
- [Français](/fr/) ｜ [Español](/es/) ｜ [Português](/pt/) ｜ [Русский](/ru/) ｜ [العربية](/ar/)
