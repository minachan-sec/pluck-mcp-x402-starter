# pluck-starter

A minimal, zero-dependency starter for **[Pluck](https://plucklive.com)** — 23 pay-per-call ecommerce & TikTok Shop APIs for AI agents, plus an official MCP server. This repo shows the three things you need before writing any integration code:

1. The MCP handshake (`initialize` + `tools/list`) against the live server.
2. One **free** preview API call (TikTok hook scorer) — no key, no wallet.
3. What a paid endpoint's **HTTP 402 (x402 v2)** payment challenge actually looks like, decoded.

> Built as an open-source example for a Pluck Taskmarket bounty.

## Links

- Pluck home: https://plucklive.com
- Agent developer hub (all 23 endpoints, payment rails, live playground): https://plucklive.com/agents
- MCP server: https://plucklive.com/api/mcp
- Discovery manifests: [`/.well-known/mcp.json`](https://plucklive.com/.well-known/mcp.json) · [`/.well-known/x402.json`](https://plucklive.com/.well-known/x402.json) · [`/openapi.json`](https://plucklive.com/openapi.json)

## Quickstart

### Option A — connect the MCP server (30 seconds)

Claude Code, one line:

```bash
claude mcp add --transport http pluck https://plucklive.com/api/mcp
```

Claude Desktop / Cursor / Codex — paste into your MCP config:

```json
{
  "mcpServers": {
    "pluck": {
      "url": "https://plucklive.com/api/mcp"
    }
  }
}
```

The server is Streamable HTTP, stateless, and the handshake needs no auth. Tool *calls* are pay-per-call (see Pricing).

### Option B — run the demo script

Requires Node.js 18+ (built-in `fetch`, no `npm install` needed):

```bash
node pluck_demo.mjs            # MCP handshake + tool list + one free preview call
node pluck_demo.mjs --paid     # decode the live 402 challenge of a paid endpoint
node pluck_demo.mjs --hook "POV: your skincare routine is lying to you"
```

Real output captured from a live run on 2026-12-10 is in [`sample-output.txt`](sample-output.txt). Excerpt:

```text
$ node pluck_demo.mjs
Pluck demo run — 2026-12-10T13:14:52.601Z — https://plucklive.com
== 1. MCP initialize ==
{ "protocolVersion": "2025-06-18", ... "serverInfo": { "name": "pluck-mcp", "version": "1.4.0" } }
== 2. MCP tools/list ==
Server returned 23 tools: extract_url_markdown, detect_store_tech_stack, ...
== 3. Free preview: POST /api/tools/score-hook ==
HTTP 200
{ "score": 1.91, "verdict": "strong", "engine": "gemini-decision-1", "latencyMs": 214 }
```

## Endpoints used by this starter

| Call | Auth | Price | What it does |
| --- | --- | --- | --- |
| `POST https://plucklive.com/api/mcp` (`initialize`, `tools/list`) | none | free | MCP handshake; lists all 23 tools |
| `POST https://plucklive.com/api/tools/score-hook` | none | free preview | Scores a TikTok hook 0–3 with verdict (engine: `gemini-decision-1`) |
| `GET https://plucklive.com/api/x402/domain-intel?domain=...` | payment | $0.002 | DNS A/MX/NS, SPF/DMARC, DNS provider, live HTTPS headers — demo only inspects its 402 challenge |

The other 22 paid endpoints live under `/api/x402/*` (URL→Markdown, email verify, store tech-stack detection, Shopify extraction, SEO/GEO audit, TikTok compliance scan, full store audit, company enrichment, batch variants, and more, $0.002–$0.25 per call) — see https://plucklive.com/agents for the full list.

## Pricing / payment rails (as documented on plucklive.com/agents)

Every `/api/x402/*` endpoint and MCP tool accepts any of:

- **x402 v2** — USDC on Base mainnet (`eip155:8453`); unpaid calls return HTTP 402 with a base64 `PAYMENT-REQUIRED` header, an x402-aware client retries with `PAYMENT-SIGNATURE`.
- **Tempo MPP** — OUSD / USDC.e on Tempo (`eip155:4217`), via `WWW-Authenticate: Payment`.
- **x-pluck-key** — a $5 one-time unlimited key (card checkout, no wallet needed), sent as the `x-pluck-key` header.

## Limitations observed while building this (2026-12-10)

- Free previews are rationed — the site advertises 5 free calls/day, so the demo makes exactly one free call per run.
- This starter never pays: `--paid` only decodes the 402 challenge; answering it requires an x402/MPP client or a paid `x-pluck-key`, none of which are included.
- `tools/list` works unauthenticated, but that does not make tool calls free — calls are metered per the pricing above.
- Behind an HTTP(S) proxy, Node's `fetch` ignores proxy env vars unless you run with `NODE_USE_ENV_PROXY=1`.

## License

MIT — see [LICENSE](LICENSE).
