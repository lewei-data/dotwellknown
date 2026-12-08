---
layout: home
titleTemplate: false

hero:
  name: DotWellKnown
  text: Damit jeder Agent Sie kennt
  tagline: Agent-Sichtbarkeitsprüfung und Agent-Card-Hosting. Damit eine Maschine schon bei der ersten Anfrage weiß, wer Sie sind, was Sie können und wie man Sie aufruft.
  actions:
    - theme: brand
      text: Mit GEO beginnen
      link: /en/writing/what-is-geo
    - theme: alt
      text: Unsere Agent Card
      link: /en/agent-card

features:
  - icon: 🔍
    title: GEO-Prüfung
    details: Prüfen Sie, ob GPTBot, ClaudeBot und PerplexityBot Ihre Website tatsächlich lesen können. Rendering-Modus, robots-Richtlinie, strukturierte Daten — Punkt für Punkt.
  - icon: 📇
    title: Agent-Card-Hosting
    details: Veröffentlichen Sie unter <code>/.well-known/agent-card.json</code> einen Dienstvertrag nach A2A-Spezifikation. Das ist die Hausnummer der Agentenwelt.
  - icon: 🔗
    title: A2A-Verifikation
    details: Prüfen Sie, ob Ihre Agent Card auffindbar, parsebar und aufrufbar ist, und bestätigen Sie Antwortzeiten und Format über die gesamte Kette.
  - icon: 🧭
    title: Dreistufige Diagnose
    details: GEO (gefunden) → ADO (entdeckt) → APO (teilgenommen). Stellen Sie fest, auf welcher Stufe Sie hängen, bevor Sie investieren.
---

## Was diese Website ist

DotWellKnown ist zugleich eine arbeitende Website und ein Referenzmuster.

Sie tut drei Dinge: Sie zerlegt Sichtbarkeit im KI-Zeitalter in drei messbare Stufen, liefert für jede eine Checkliste und baut anschließend die kleinste funktionierende Version dieses Stacks selbst. Startseite, Artikel, `/.well-known/agent-card.json` — alles öffentlich, damit Sie es als Referenz nehmen und sehen können, wo Ihre eigene Website abweicht.

Das ist kein weiteres SEO-Tool. SEO optimiert für einen Ranking-Algorithmus. Hier geht es um **einen Agenten, der selbst entscheidet, ob er Sie aufruft**. Das Erfolgskriterium verschiebt sich von „welchen Rang habe ich" zu „ist der Vertrag vertrauenswürdig, ist die Fähigkeit parsebar, gelingt der Aufruf".

## Wo anfangen

Beim ersten Besuch empfiehlt sich diese Reihenfolge:

1. [Was ist GEO](/en/writing/what-is-geo) — den Unterschied zwischen gefunden, entdeckt und teilgenommen verstehen
2. [Was ist eine Agent Card](/en/writing/agent-card) — sehen, wie ein maschinenlesbarer Dienstvertrag aussieht
3. [A2A vs. MCP](/en/writing/a2a-vs-mcp) — warum vertikaler Toolzugriff und horizontale Agenten-Zusammenarbeit keine Konkurrenten sind

Wenn Sie das technische Artefakt direkt sehen wollen, öffnen Sie [unsere Agent Card](/en/agent-card) oder rufen Sie sie über die Kommandozeile ab:

```bash
curl -s https://dotwellknown.io/.well-known/agent-card.json
```

## Sprachen

Diese Website erscheint in elf Sprachen. Vollständige Langtexte gibt es auf **Chinesisch (vereinfacht)** und **Englisch**; die übrigen neun Sprachen bieten eine lokalisierte Startseite, die auf die englischen Langtexte verweist.

- [简体中文](/) ｜ [繁體中文](/zh-tw/) ｜ [English](/en/) ｜ [日本語](/ja/) ｜ [한국어](/ko/) ｜ [Deutsch](/de/)
- [Français](/fr/) ｜ [Español](/es/) ｜ [Português](/pt/) ｜ [Русский](/ru/) ｜ [العربية](/ar/)
