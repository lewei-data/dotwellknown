---
layout: home
titleTemplate: false

hero:
  name: DotWellKnown
  text: Pour que chaque agent vous connaisse
  tagline: Audit de visibilité pour agents et hébergement d'Agent Card. Pour qu'une machine sache, dès sa première requête, qui vous êtes, ce que vous savez faire et comment vous appeler.
  actions:
    - theme: brand
      text: Commencer par le GEO
      link: /en/writing/what-is-geo
    - theme: alt
      text: Notre Agent Card
      link: /en/agent-card

features:
  - icon: 🔍
    title: Audit GEO
    details: Vérifiez si GPTBot, ClaudeBot et PerplexityBot parviennent réellement à lire votre site. Mode de rendu, politique robots, données structurées — point par point.
  - icon: 📇
    title: Hébergement d'Agent Card
    details: Publiez sous <code>/.well-known/agent-card.json</code> un contrat de service conforme à la spécification A2A. C'est l'adresse postale du monde des agents.
  - icon: 🔗
    title: Vérification A2A
    details: Vérifiez que votre Agent Card est découvrable, analysable et appelable, et mesurez la latence et le format sur toute la chaîne.
  - icon: 🧭
    title: Diagnostic à trois étages
    details: GEO (trouvé) → ADO (découvert) → APO (intégré). Identifiez l'étage où vous bloquez avant d'investir.
---

## Ce qu'est ce site

DotWellKnown est à la fois un site en fonctionnement et un exemple de référence.

Il fait trois choses : il décompose la visibilité à l'ère de l'IA en trois étages mesurables, fournit une liste de vérification pour chacun, puis construit lui-même la plus petite version fonctionnelle de cette pile. Page d'accueil, articles, `/.well-known/agent-card.json` — tout est public, pour que vous puissiez vous en servir de référence et voir où votre propre site diffère.

Ce n'est pas un outil SEO de plus. Le SEO optimise pour un algorithme de classement. Ici, il s'agit d'**un agent qui décide lui-même s'il vous appelle**. Le critère de réussite passe de « à quel rang suis-je » à « le contrat est-il fiable, la capacité est-elle analysable, l'appel aboutit-il ».

## Par où commencer

Pour une première visite, cet ordre est le plus efficace :

1. [Qu'est-ce que le GEO](/en/writing/what-is-geo) — comprendre la différence entre trouvé, découvert et intégré
2. [Qu'est-ce qu'une Agent Card](/en/writing/agent-card) — voir à quoi ressemble un contrat de service lisible par machine
3. [A2A vs MCP](/en/writing/a2a-vs-mcp) — pourquoi l'accès vertical aux outils et la collaboration horizontale entre agents ne sont pas concurrents

Pour voir l'objet technique directement, ouvrez [notre Agent Card](/en/agent-card) ou récupérez-la en ligne de commande :

```bash
curl -s https://dotwellknown.io/.well-known/agent-card.json
```

## Langues

Ce site est publié en onze langues. Les articles longs existent en **chinois simplifié** et en **anglais** ; les neuf autres langues proposent une page d'accueil localisée qui renvoie vers les articles en anglais.

- [简体中文](/) ｜ [繁體中文](/zh-tw/) ｜ [English](/en/) ｜ [日本語](/ja/) ｜ [한국어](/ko/) ｜ [Deutsch](/de/)
- [Français](/fr/) ｜ [Español](/es/) ｜ [Português](/pt/) ｜ [Русский](/ru/) ｜ [العربية](/ar/)
