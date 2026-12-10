#!/usr/bin/env node
/**
 * pluck_demo.mjs — zero-dependency demo for the Pluck agent APIs.
 *
 * Pluck (https://plucklive.com) exposes 23 pay-per-call ecommerce / TikTok Shop
 * APIs over x402 v2 (Base USDC), Tempo MPP, or a $5 unlimited x-pluck-key, plus
 * an official MCP server at https://plucklive.com/api/mcp.
 *
 * Usage:
 *   node pluck_demo.mjs                  MCP handshake + tool list + one FREE preview call
 *   node pluck_demo.mjs --hook "..."     use your own TikTok hook for the free preview
 *   node pluck_demo.mjs --paid           show the live HTTP 402 (x402 v2) challenge of a paid endpoint
 *
 * No API key and no wallet are needed for the default run: the MCP handshake is
 * unauthenticated and the hook scorer has a free preview route
 * (POST /api/tools/score-hook, the same route the public tool page uses).
 * Paid endpoints are NOT called with payment here — --paid only prints the
 * 402 challenge an x402-aware client would answer.
 *
 * Requires Node.js 18+ (built-in fetch). Behind an HTTP proxy, run with
 * NODE_USE_ENV_PROXY=1 so fetch honours http_proxy/https_proxy.
 */

const MCP_URL = "https://plucklive.com/api/mcp";
const FREE_HOOK_URL = "https://plucklive.com/api/tools/score-hook";
const PAID_URL =
  "https://plucklive.com/api/x402/domain-intel?domain=plucklive.com";

const args = process.argv.slice(2);
const hookArg = args.indexOf("--hook");
const hook =
  hookArg >= 0 && args[hookArg + 1]
    ? args[hookArg + 1]
    : "Stop buying bitter matcha — try this instead";
const paidMode = args.includes("--paid");

function parseRpcBody(text) {
  // Streamable HTTP MCP servers may answer with plain JSON or SSE framing.
  if (text.trimStart().startsWith("{")) return JSON.parse(text);
  const line = text
    .split("\n")
    .find((l) => l.startsWith("data:") && l.includes("{"));
  if (!line) throw new Error("No JSON payload in MCP response");
  return JSON.parse(line.slice(5).trim());
}

async function mcpCall(id, method, params) {
  const res = await fetch(MCP_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
  if (!res.ok) throw new Error(`MCP ${method} -> HTTP ${res.status}`);
  return parseRpcBody(await res.text());
}

async function demoFree() {
  console.log("== 1. MCP initialize ==");
  const init = await mcpCall(1, "initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "pluck-starter-demo", version: "0.1.0" },
  });
  console.log(JSON.stringify(init.result, null, 2));

  console.log("\n== 2. MCP tools/list ==");
  const list = await mcpCall(2, "tools/list", {});
  const tools = list.result?.tools ?? [];
  console.log(`Server returned ${tools.length} tools:`);
  for (const t of tools) console.log(`  - ${t.name}`);

  console.log("\n== 3. Free preview: POST /api/tools/score-hook ==");
  console.log(`Hook: ${JSON.stringify(hook)}`);
  const res = await fetch(FREE_HOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ hook }),
  });
  console.log(`HTTP ${res.status}`);
  const data = await res.json();
  console.log(JSON.stringify(data, null, 2));
}

async function demoPaid() {
  console.log("== Paid endpoint challenge: GET /api/x402/domain-intel ==");
  console.log(`URL: ${PAID_URL}`);
  const res = await fetch(PAID_URL);
  console.log(`HTTP ${res.status} ${res.statusText}`);
  const wwwAuth = res.headers.get("www-authenticate");
  console.log(
    `WWW-Authenticate (Tempo MPP rail): ${wwwAuth ? "present" : "absent"}`
  );
  const challengeB64 = res.headers.get("payment-required");
  if (challengeB64) {
    const challenge = JSON.parse(
      Buffer.from(challengeB64, "base64").toString("utf8")
    );
    const accept = challenge.accepts?.[0] ?? {};
    console.log("Decoded PAYMENT-REQUIRED header (x402 v2):");
    console.log(`  x402Version : ${challenge.x402Version}`);
    console.log(`  scheme      : ${accept.scheme}`);
    console.log(`  network     : ${accept.network} (Base mainnet)`);
    console.log(
      `  amount      : ${accept.amount} atomic units = $${
        Number(accept.amount) / 1e6
      } USDC`
    );
    console.log(`  asset       : ${accept.asset} (USDC)`);
    console.log(`  payTo       : ${accept.payTo}`);
    console.log(
      "\nAn x402-aware client (e.g. @x402/fetch) would sign an EIP-3009 USDC"
    );
    console.log(
      "authorization and retry with a PAYMENT-SIGNATURE header. This demo"
    );
    console.log("does not pay — it only shows the challenge.");
  } else {
    console.log("No PAYMENT-REQUIRED header on this response.");
    console.log(await res.text());
  }
}

console.log(
  `Pluck demo run — ${new Date().toISOString()} — https://plucklive.com`
);
try {
  if (paidMode) await demoPaid();
  else await demoFree();
} catch (err) {
  console.error(`\nDemo failed: ${err.message}`);
  process.exit(1);
}
