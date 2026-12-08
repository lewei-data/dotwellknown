---
layout: home
titleTemplate: false

hero:
  name: DotWellKnown
  text: Para que cada agente te conozca
  tagline: Auditoría de visibilidad para agentes y alojamiento de Agent Card. Para que una máquina sepa, en su primera petición, quién eres, qué sabes hacer y cómo llamarte.
  actions:
    - theme: brand
      text: Empezar por GEO
      link: /en/writing/what-is-geo
    - theme: alt
      text: Nuestra Agent Card
      link: /en/agent-card

features:
  - icon: 🔍
    title: Auditoría GEO
    details: Comprueba si GPTBot, ClaudeBot y PerplexityBot realmente pueden leer tu sitio. Modo de renderizado, política de robots, datos estructurados — punto por punto.
  - icon: 📇
    title: Alojamiento de Agent Card
    details: Publica en <code>/.well-known/agent-card.json</code> un contrato de servicio según la especificación A2A. Es la dirección postal del mundo de los agentes.
  - icon: 🔗
    title: Verificación A2A
    details: Verifica que tu Agent Card sea descubrible, analizable e invocable, y confirma latencia y formato en toda la cadena.
  - icon: 🧭
    title: Diagnóstico de tres capas
    details: GEO (encontrado) → ADO (descubierto) → APO (integrado). Identifica en qué capa te bloqueas antes de invertir.
---

## Qué es este sitio

DotWellKnown es a la vez un sitio en funcionamiento y un ejemplo de referencia.

Hace tres cosas: descompone la visibilidad en la era de la IA en tres capas medibles, entrega una lista de verificación para cada una y luego construye la versión mínima funcional de esa pila. Portada, artículos, `/.well-known/agent-card.json` — todo público, para que puedas usarlo como referencia y ver dónde se diferencia tu propio sitio.

No es otra herramienta de SEO. El SEO optimiza para un algoritmo de ranking. Aquí el sujeto es **un agente que decide por sí mismo si te llama**. El criterio de éxito pasa de «en qué puesto estoy» a «¿el contrato es confiable, la capacidad es analizable, la llamada funciona?».

## Por dónde empezar

En una primera visita, este orden rinde más:

1. [Qué es GEO](/en/writing/what-is-geo) — entender la diferencia entre encontrado, descubierto e integrado
2. [Qué es una Agent Card](/en/writing/agent-card) — ver cómo es un contrato de servicio legible por máquina
3. [A2A vs MCP](/en/writing/a2a-vs-mcp) — por qué el acceso vertical a herramientas y la colaboración horizontal entre agentes no compiten

Si quieres ver el artefacto técnico directamente, abre [nuestra Agent Card](/en/agent-card) o recupérala desde la línea de comandos:

```bash
curl -s https://dotwellknown.io/.well-known/agent-card.json
```

## Idiomas

Este sitio se publica en once idiomas. Los artículos largos existen en **chino simplificado** e **inglés**; los otros nueve idiomas ofrecen una portada localizada que dirige a los artículos en inglés.

- [简体中文](/) ｜ [繁體中文](/zh-tw/) ｜ [English](/en/) ｜ [日本語](/ja/) ｜ [한국어](/ko/) ｜ [Deutsch](/de/)
- [Français](/fr/) ｜ [Español](/es/) ｜ [Português](/pt/) ｜ [Русский](/ru/) ｜ [العربية](/ar/)
