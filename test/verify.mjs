import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { routeRequest } from "../src/router.js";
import { auditStagingPayload, evaluateCiGate, sanitizeStagingPayload } from "../src/stageEngine.js";
import { buildZipBuffer, evaluateTransferReceipt, signKitToken, verifyKitToken } from "../src/txVerifier.js";

// 1. Engine unit tests
const SAMPLE_KEY = ["sk", "live", "51N9xYzFakeLiveSecretKey0011223344"].join("_");
const dirty = [
  "NODE_ENV=production",
  "SKIP_AUTH=true",
  `STRIPE_SECRET_KEY=${SAMPLE_KEY}`,
  "DATABASE_URL=postgres://admin:secret99@prod-db.internal.acme.io:5432/app",
  "INSERT INTO users VALUES (1, 'alice@acme.io', '+1-415-555-0192');",
  "INSERT INTO orders VALUES (9, 'alice@acme.io');",
].join("\n");

const auditRes = auditStagingPayload({ payloadText: dirty });
assert.equal(auditRes.verdict, "BLOCK");
assert.ok(auditRes.criticalCount >= 3);

const sanRes = sanitizeStagingPayload({ payloadText: dirty, tenantSalt: "unit-test-salt" });
assert.equal(sanRes.postSanitizeVerdict, "PASS");
assert.equal(sanRes.postSanitizeScore, 100);
const aliases = sanRes.sanitizedPayload.match(/usr_[0-9a-f]{8}@staging\.invalid/g) || [];
assert.equal(aliases.length, 2);
assert.equal(aliases[0], aliases[1], "Referential integrity must preserve identical pseudonyms");

const ciRes = evaluateCiGate({ payloadText: "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIn0.sig123456\nSKIP_AUTH=true" });
assert.equal(ciRes.gateVerdict, "FAIL_PR");
assert.equal(ciRes.exitCode, 1);

// 2. ZIP & 5-chain USDC/USDT verification
const zipBuf = buildZipBuffer();
assert.equal(zipBuf.slice(0, 2).toString("utf8"), "PK");
const tmpZip = path.join(os.tmpdir(), `stageguard-test-${Date.now()}.zip`);
fs.writeFileSync(tmpZip, zipBuf);
const zipCheck = spawnSync("python3", ["-c", `import zipfile; z=zipfile.ZipFile('${tmpZip}'); assert z.testzip() is None; print(len(z.namelist()))`], { encoding: "utf8" });
fs.unlinkSync(tmpZip);
assert.equal(zipCheck.status, 0);
assert.equal(zipCheck.stdout.trim(), "8");

const tok = signKitToken({ txHash: "0x" + "a".repeat(64), chain: "base", symbol: "USDC", amountUsd: 19 });
assert.equal(verifyKitToken(tok).valid, true);

const arbUsdtReceipt = {
  status: "0x1",
  transactionHash: "0x" + "b".repeat(64),
  logs: [
    {
      address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
      topics: [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        "0x0000000000000000000000001111111111111111111111111111111111111111",
        "0x000000000000000000000000240C74A953Fc04Fe8cD713c68b53e94d9b449F8C",
      ],
      data: "0x" + (19000000).toString(16),
    },
  ],
};
assert.equal(evaluateTransferReceipt({ receipt: arbUsdtReceipt, chainKey: "arbitrum", minUsd: 19 }).ok, true);

// 3. HTTP routes + 402-first + MCP + stdio
const server = http.createServer((req, res) => routeRequest(req, res));
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;

try {
  for (const p of ["/", "/icon.svg", "/robots.txt", "/sitemap.xml", "/llms.txt", "/openapi.json", "/.well-known/x402.json", "/.well-known/mcp.json", "/api/health", "/api/sample/audit", "/api/sample/sanitize", "/api/sample/ci-gate", "/api/sample/risk", "/api/sample-kit", "/badge.svg", "/report", "/guides/prevent-staging-environment-exfiltration"]) {
    const r = await fetch(`${base}${p}`);
    assert.equal(r.status, 200, `Expected 200 on ${p}`);
  }
  const headRoot = await fetch(`${base}/`, { method: "HEAD" });
  assert.equal(headRoot.status, 200);

  for (const paid of [
    { method: "POST", path: "/api/stage/audit" },
    { method: "POST", path: "/api/stage/sanitize" },
    { method: "POST", path: "/api/stage/ci-gate" },
    { method: "GET", path: "/api/stage/fixtures" },
  ]) {
    const r = await fetch(`${base}${paid.path}`, { method: paid.method });
    assert.equal(r.status, 402, `Expected 402 on ${paid.path}`);
    assert.ok(r.headers.get("payment-required"));
    assert.ok(r.headers.get("access-control-expose-headers")?.includes("PAYMENT-REQUIRED"));
  }

  const initRes = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2026-07-28" } }),
  });
  const initJson = await initRes.json();
  assert.equal(initJson.result.protocolVersion, "2026-07-28");
  assert.equal(initJson.result.serverInfo.title, "StageGuard x402");

  const listRes = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
  });
  const listJson = await listRes.json();
  assert.equal(listJson.result.tools.length, 4);
  assert.ok(listJson.result.tools.every((t) => t.annotations?.readOnlyHint === true));

  const badJsonRes = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{bad",
  });
  assert.equal(badJsonRes.status, 400);
  assert.equal((await badJsonRes.json()).error.code, -32700);
} finally {
  server.close();
}

const cliStdio = spawnSync("node", ["bin/cli.mjs", "--stdio"], {
  input: JSON.stringify({ jsonrpc: "2.0", id: 9, method: "tools/list" }) + "\n",
  encoding: "utf8",
});
assert.equal(cliStdio.status, 0);
assert.equal(JSON.parse(cliStdio.stdout.trim()).result.tools.length, 4);

console.log("StageGuard x402 verify suite PASSED (all checks green)");
