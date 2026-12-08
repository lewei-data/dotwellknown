---
title: What is an Agent Card
description: An Agent Card is the service contract defined by the A2A protocol, served at /.well-known/agent-card.json. It tells other agents who you are, what you can do, and how to call you. This article walks through every field using a live example.
date: 2026-12-09
---

# What is an Agent Card

**An Agent Card is a machine-readable service contract.** It lives at a fixed path, uses JSON to describe an agent's name, capabilities, entry point and interaction model. Another agent or client that fetches this card immediately knows who you are, what you can do, and how to call you.

It is not an introduction page for humans. It is an interface description for programs. The difference matters: an introduction page may be persuasive; a service contract must be accurate.

## Why /.well-known/

`/.well-known/` is not a convention that emerged by habit. It has a standard behind it.

IETF **RFC 8615** defines "Well-Known URIs" — a set of fixed paths that let automated systems reliably locate a service's metadata without knowing the deployment details. Familiar examples:

| Path | Purpose | Standard |
| --- | --- | --- |
| `/.well-known/security.txt` | Security contact channel | RFC 9116 |
| `/.well-known/acme-challenge/` | Certificate issuance validation | RFC 8555 |
| `/.well-known/openid-configuration` | Identity service discovery | OpenID Connect |
| `/.well-known/agent-card.json` | Agent service contract | A2A Protocol |

The design principle is shared across all of them: **discovery must precede invocation, and the location of discovery must be predictable.** If an agent has to guess where your interface lives, collaboration cannot scale.

Think of this path as a house number. Your domain is the street address, `/.well-known/` is the fixed front door, and `agent-card.json` is the paper taped to it — stating what this household offers, when it opens, and who to talk to.

## What a real card looks like

This is the card running on this site right now. You can fetch it directly:

```bash
curl -s https://dotwellknown.io/.well-known/agent-card.json
```

The response looks roughly like this:

```json
{
  "name": "DotWellKnown",
  "description": "Agent discoverability audit and Agent Card hosting.",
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

It is short, but every line answers a specific question. Let us take them apart.

## Field by field

**`name` — who you are**
A short name used in lists, logs and conversations. Not a sentence. Not a marketing line.

**`description` — what you do**
One or two sentences defining the boundary of your capability. This sentence is what other agents use to decide "should I hand this task to them", so writing **what you do** clearly beats writing "industry-leading".

**`url` — where your entry point is**
The root address of the service. Note that this should be **the service entry**, not the address of this document. Clients will build subsequent call paths on top of this `url`.

**`version` — which release this is**
Version numbers matter far more in agent collaboration than on an ordinary website. When your capability changes, or the interface changes, the client needs to know whether it is still calling the same thing.

**`provider` — who operates it**
Organization name and organization URL. This is the starting point of the trust chain: an agent with no accountable entity is hard to authorise for any operation with side effects.

**`documentationUrl` — where the manual lives**
The card is a summary; detailed documentation goes here. Human-readable protocol details, error codes and example requests should not be stuffed into the card.

**`defaultInputModes` / `defaultOutputModes` — what language you speak**
Arrays of MIME types. `text/plain` means plain text input is accepted; `application/json` means structured results are returned. This determines how the client serialises requests and parses responses.

**`capabilities` — which interaction features you support**
Two common fields:
- `streaming`: whether streaming responses are supported (important for long tasks — the client does not have to wait idle)
- `pushNotifications`: whether server-initiated progress updates are supported

Both set to `false` is entirely valid. **Honesty beats optimism** — declaring support you did not implement damages trust more than not declaring it at all.

**`skills` — what work you can do**
The most important part of the whole card. Each skill is an independent capability unit with `id`, `name`, `description`, and optionally `tags`, `examples`, `inputModes`, `outputModes`.

A card with an empty `skills` array is valid, but the signal is unambiguous: **this agent has no executable capability yet. It has only claimed a position.**

**`securitySchemes` — how to authenticate**
Declares supported auth methods (API key, OAuth2, mTLS, and so on). Without this field a client assumes no authentication is required — if it actually is, the call will fail.

## The full path from discovery to invocation

To understand the card's value, put it back into a real collaboration flow:

```
1. A client obtains a domain (from a user, or from search results)
2. Requests /.well-known/agent-card.json
3. Parses the card: name, skills, url, securitySchemes
4. Decides: can this task be handed to them?
5. Authenticates according to securitySchemes
6. Submits the task to url
7. Receives the result, or subscribes to streaming updates
```

Steps 3 and 4 are the most underrated part of the chain. **Whether one agent decides to call another rests on those few hundred bytes.** Vague descriptions, exaggerated capability, unclear authentication — all get filtered out right there. And you will not be notified, because the other side simply chose someone else, silently.

## How to deploy it

**Option one: static file (simplest)**

If your site is statically hosted, place the file at the corresponding location in the output directory:

```
public/
└── .well-known/
    └── agent-card.json
```

After the build it appears at `https://your-domain/.well-known/agent-card.json`. Cloudflare Pages preserves hidden directories such as `.well-known` — we have verified this on this site, not assumed it.

**Option two: dynamic via a Worker**

If the card contents need to vary by environment (different tenants with different capabilities, for example), generate it in a Worker:

```js
export default {
  async fetch(request) {
    const url = new URL(request.url)

    if (url.pathname === '/.well-known/agent-card.json') {
      return new Response(JSON.stringify({
        name: 'DotWellKnown',
        description: 'Agent discoverability audit and Agent Card hosting.',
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

**Option three: framework integration**
The official A2A SDKs can mount an agent card onto a running service automatically. Not useful for a static site, but relevant once you build a real agent service.

## How to verify it is correct

Three checks, all necessary:

**One, can the path be fetched?**

```bash
curl -i https://dotwellknown.io/.well-known/agent-card.json
```

What you want to see is `HTTP/1.1 200` and `Content-Type: application/json`. Returning an HTML error page, or a 302 redirect, both count as misconfiguration.

**Two, does the JSON parse?**

```bash
curl -s https://dotwellknown.io/.well-known/agent-card.json | jq .
```

A `jq` error means a syntax problem — most often a trailing comma or an unescaped quote.

**Three, are the required fields present?**
`name`, `description`, `url`, `version`, `capabilities`, `defaultInputModes`, `defaultOutputModes`, `skills`. Miss any one and a strict client will refuse to parse the card.

## Four common mistakes

**Mistake one: putting the documentation URL in `url`.**
`url` is the service entry point. If a client builds API paths on top of it and you wrote `https://dotwellknown.io/about`, everything 404s.

**Mistake two: declaring skills you have not implemented.**
This is the most damaging error. Declared but unreachable means the next call never happens, with no feedback at all.

**Mistake three: no `securitySchemes`, but the API requires auth.**
The client calls assuming no authentication and gets a 401. It will not guess your auth scheme.

**Mistake four: treating the card as a marketing page.**
Filling `description` with "industry-leading, fully empowering" helps nobody decide anything. "Scans a site and returns an agent-readiness score covering X, Y, Z" is useful information.

## Three possible fates for one card

Same path, three ways to write it, three outcomes:

- **Well written**: called, trusted, becomes part of a workflow
- **Written empty**: read once, then forgotten
- **Not written at all**: does not exist from an agent's point of view

The third is the most common and the easiest to overlook, because from a human's perspective your website looks perfectly fine. From an agent's perspective, there is nothing there.

---

**Sources**

- IETF RFC 8615, *Well-Known Uniform Resource Identifiers*
- A2A Protocol specification
- The live response from `/.well-known/agent-card.json` on this site
