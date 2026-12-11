---
title: Our Agent Card
description: The actual contents of the DotWellKnown Agent Card, what each field means, and how to verify it.
---

# Our Agent Card

This site is itself a sample. The address below is live, returns JSON, and follows the A2A path convention:

```
https://dotwellknown.io/.well-known/agent-card.json
```

## Fetch it once

```bash
curl -i https://dotwellknown.io/.well-known/agent-card.json
```

What you should see:

```
HTTP/1.1 200 OK
content-type: application/json
```

## Current contents

```json
{
  "name": "DotWellKnown",
  "description": "Agent readiness audit, agent card hosting, and A2A discovery for enterprises.",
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

## How to read this card

**`skills` is an empty array, and that is deliberate.**

It states honestly that this site has no callable capability yet — the identity declaration is all that exists. In ATO terms, this is "declared but not yet callable": better than having no card, better than declaring a capability that does not exist.

When knowledge-base retrieval or the audit service actually ships, `skills` gains its first entry and `version` changes with it. That is the signal to watch for whether this site has started doing real work.

**Both `capabilities` are `false`.**
No streaming, no server-side push. There are no long tasks yet. Declaring `true` without implementing it would burn the caller's trust after one timeout.

## Three verification commands

```bash
# 1. Is the path reachable
curl -s -o /dev/null -w "%{http_code}\n" https://dotwellknown.io/.well-known/agent-card.json

# 2. Is the JSON valid
curl -s https://dotwellknown.io/.well-known/agent-card.json | jq .

# 3. Are the key fields present
curl -s https://dotwellknown.io/.well-known/agent-card.json \
  | jq '{name, url, version, skills, capabilities}'
```

All three passing means the card is genuinely usable.

## How the card is deployed

This site runs on Cloudflare Pages, and the card is a static file:

```
docs/public/.well-known/agent-card.json
```

During the VitePress build, everything under `public/` is copied to the output root as-is, including dot-prefixed hidden directories such as `.well-known`. Cloudflare Pages does not filter them — verified on this site, not assumed.

Changing the card means editing that file, committing, and waiting for the Pages build. No server logic, so there is no scenario where "the service is down and the card is unreachable".

## Adding one to your own site

Shortest path:

1. Create `public/.well-known/agent-card.json` at your site root
2. Copy the JSON above, change `name`, `description`, `url`
3. Rebuild and deploy
4. Run the three verification commands

Leaving `skills` as an empty array is fine. **Identity first, capability second.**

For the detailed field-by-field explanation, read [What is an Agent Card](/writing/agent-card).

The same card is also exposed as an MCP tool: `get_agent_card` on `POST /mcp`. An MCP client can read it without a separate fetch.
