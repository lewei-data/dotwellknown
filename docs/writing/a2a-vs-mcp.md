---
title: A2A vs MCP
description: MCP is the vertical layer for tool access; A2A is the horizontal layer for agent collaboration. They solve different problems and are not competitors. A comparison table and a complete workflow show how they coexist.
date: 2026-12-09
---

# A2A vs MCP

**The short answer: they are not competitors. They do not even point in the same direction.**

MCP solves a **vertical** problem — how a model connects to tools and data. A2A solves a **horizontal** problem — how one agent collaborates with another.

A single model can use MCP to reach its tools and A2A to reach its peers. Both are true at once, in the same way a laptop has USB ports for peripherals and an Ethernet port for the network. Nobody asks "which is better, USB or Ethernet", because they are not on the same axis.

## MCP: putting tools within reach of the model

MCP stands for Model Context Protocol. It was initiated by Anthropic and is now the dominant way to connect tools.

The problem it solves is concrete: **when a model needs to call an external capability — query a database, read a file, make a request — how do you connect it in a standardised way?**

Before MCP, every new tool meant a new adapter. Ten tools, ten adapters. Switch models and rewrite all of them. MCP turns this into: the tool side exposes a Server following the protocol, and the model side connects with a unified Client. The protocol defines three primitives — tools, resources, prompts — plus how they are discovered and invoked.

Key characteristics:

- **One-directional**: the model is the caller, the tool is the callee
- **Mostly stateless**: one call, one response
- **Small radius**: typically within a process or a machine
- **Capability-oriented**: what it exposes is "what action can be performed"

The counterpart in MCP is fundamentally **hands and feet**. It does not think; it executes.

## A2A: letting agents negotiate with agents

A2A stands for Agent2Agent Protocol. It was initiated by Google and has since been transferred to the Agentic AI Foundation for open governance.

It solves an entirely different problem: **how do two agents, each with its own judgement, delegate tasks to each other?**

The critical difference is whether the counterpart has agency. An MCP tool will not refuse you, will not negotiate, will not change its mind halfway through. Another agent will. It has its own capability boundary, its own cost constraints, its own trust judgement. So the protocol has to handle one more layer:

- **Identity and capability declared up front** (the Agent Card)
- **Tasks have a lifecycle** (submitted, working, input-required, completed, failed, cancelled)
- **Asynchronous and long-running tasks** (not just one request, one response)
- **Streaming progress** (so the other side knows you are still alive)
- **Multi-turn negotiation** (capability gaps can be discussed)

Key characteristics:

- **Bidirectional**: either side may initiate, either side may decline
- **Stateful**: a task is an object with a lifecycle, not a function call
- **Large radius**: across networks, organisations and trust boundaries
- **Collaboration-oriented**: what is negotiated is "should this be your job at all"

The counterpart in A2A is **another thinking party**. It may agree. It may not.

## The difference in one table

| Dimension | MCP | A2A |
| --- | --- | --- |
| Full name | Model Context Protocol | Agent2Agent Protocol |
| Initiated by | Anthropic | Google (since transferred to Agentic AI Foundation) |
| Direction | Vertical: model ↔ tool | Horizontal: agent ↔ agent |
| Counterpart nature | No agency, executes only | Has agency, judges |
| Interaction shape | Call and return | Task lifecycle, negotiable |
| State | Mostly stateless | Stateful, long tasks common |
| Trust model | Mostly local or same-domain | Cross-organisation, explicit auth |
| Discovery | Client config or registry | `/.well-known/agent-card.json` |
| Analogy | A USB-C port | HTTP / SMTP |

## Both in one real workflow

Abstract comparisons get empty fast. Take a concrete scenario: you ask an assistant agent to produce a competitive landscape analysis.

```
User
 │
 ▼
Orchestrator agent
 │
 ├─ MCP ──▶ database tool        pull historical financials
 ├─ MCP ──▶ web fetch tool       scrape competitor sites
 │
 └─ A2A ──▶ external research agent   delegate "industry interview summaries"
              │
              ├─ it uses MCP for its own retrieval tools
              ├─ it uses MCP for its own document tools
              └─ it returns the result over A2A
```

Look at the division of labour:

- The orchestrator uses **MCP** to reach the tools at hand, because those tools are inert — they only execute
- The orchestrator uses **A2A** to delegate to an external research agent, because that one is alive — it has its own capability boundary and judgement
- The research agent, internally, also uses **MCP** to reach its own tools

**MCP is each agent's internal wiring; A2A is the diplomatic protocol between agents.** An agent can live without A2A (doing everything itself) and can live without MCP (implementing every capability directly). To scale, it will eventually need both.

## A commonly confused point: why A2A needs a card and MCP does not

Because the discovery problem is different.

An MCP client usually **already knows** which Server to connect to — hardcoded in config, or looked up in a registry. The radius is a controlled LAN or the local machine. Discovery is not the bottleneck.

An A2A client **does not know** which agents in the world can help it. What it has may be a domain name, or even just a sentence like "find company X to handle this". So the protocol must define a fixed path, making "finding" predictable. That is why `/.well-known/agent-card.json` exists.

**The complexity of the discovery mechanism scales with the size of the trust boundary.** The larger the boundary, the more standardised the self-introduction must be.

## How an organisation should sequence this

If your goal is to be findable by AI-era customers, the order is:

**Step one: solve GEO.** Make your content readable by AI. No protocol involved — just how your site renders and how robots.txt is written. Lowest cost, most direct return.

**Step two: if your capability can be called rather than merely read, publish an Agent Card.** Quotation calculation, inventory lookup, credential verification — anything that can be automated is worth a card. This is the first half of ATO: the declaration.

**Step three: if your customers themselves run agents, build an A2A server.** Let them actually delegate tasks to you and receive structured results. This is the second half of ATO — the largest investment, but the only path into someone else's workflow.

**As for MCP**, its position is different: it is what **your own** agents use to reach tools, not what external customers look at. Unless you are shipping tools to others, in which case "build an MCP Server" is a separate product decision.

## Three misconceptions

**Misconception one: "A2A will replace MCP."**
No. They are on different layers. It is like saying delivery will replace warehouses.

**Misconception two: "With MCP we do not need A2A."**
If your scenario is "one model calling a pile of tools", correct. But the moment two parties with independent judgement need to collaborate, MCP is insufficient — it has no task lifecycle, no negotiation, no semantics for refusal.

**Misconception three: "Build the protocol first, fill in the content later."**
Backwards. Without readable content an Agent Card is a blank business card; without real capability an A2A server is an endpoint that returns 501. **Content → identity → capability. That order cannot be skipped.**

---

**Sources**

- Model Context Protocol specification
- A2A Protocol specification
- Agentic AI Foundation announcement on the transfer of A2A governance
