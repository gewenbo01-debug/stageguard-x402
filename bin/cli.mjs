#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import {
  auditStagingPayload,
  calculateStageRisk,
  evaluateCiGate,
  generateStageFixtures,
  getSampleAudit,
  getSampleCiGate,
  getSampleSanitize,
  sanitizeStagingPayload,
} from "../src/stageEngine.js";
import { handleMcpRequest } from "../src/mcp.js";

const args = process.argv.slice(2);

function getArg(flag, fallback = null) {
  const idx = args.indexOf(flag);
  if (idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith("--")) return args[idx + 1];
  return fallback;
}

if (args.includes("--stdio")) {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const rpc = JSON.parse(trimmed);
      const reply = await handleMcpRequest(rpc);
      if (reply !== null) process.stdout.write(`${JSON.stringify(reply)}\n`);
    } catch (err) {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: err.message } })}\n`
      );
    }
  });
} else if (args.includes("--scan-dir")) {
  const rootDir = path.resolve(getArg("--scan-dir", "."));
  const files = [];
  function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (["node_modules", ".git", ".next", "dist"].includes(ent.name)) continue;
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(p);
      else if (/\.(sql|har|json|env|ts|js|mjs|yml|yaml|log)$/.test(ent.name) || ent.name.startsWith(".env")) files.push(p);
    }
  }
  if (fs.existsSync(rootDir)) walk(rootDir);
  const combined = files.slice(0, 80).map((f) => fs.readFileSync(f, "utf8")).join("\n");
  const out = auditStagingPayload({ payloadText: combined });
  console.log(JSON.stringify({ scannedFiles: files.length, ...out }, null, 2));
  if (out.verdict === "BLOCK") process.exitCode = 1;
} else if (args.includes("--audit")) {
  const target = getArg("--audit");
  if (args.includes("--sample") || !target) {
    const out = getSampleAudit("exposed_staging_dump");
    console.log(JSON.stringify(out, null, 2));
    if (out.verdict === "BLOCK") process.exitCode = 1;
  } else {
    const text = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : target;
    const out = auditStagingPayload({ payloadText: text });
    console.log(JSON.stringify(out, null, 2));
    if (out.verdict === "BLOCK") process.exitCode = 1;
  }
} else if (args.includes("--sanitize")) {
  if (args.includes("--sample")) {
    console.log(JSON.stringify(getSampleSanitize(), null, 2));
  } else {
    const target = getArg("--sanitize");
    const text = target && fs.existsSync(target) ? fs.readFileSync(target, "utf8") : target || undefined;
    console.log(
      JSON.stringify(
        sanitizeStagingPayload({
          payloadText: text,
          tenantSalt: getArg("--salt", "stageguard-cli-2026"),
        }),
        null,
        2
      )
    );
  }
} else if (args.includes("--ci-gate")) {
  const out = getSampleCiGate();
  console.log(JSON.stringify(out, null, 2));
  if (out.gateVerdict === "FAIL_PR") process.exitCode = 1;
} else if (args.includes("--risk")) {
  console.log(
    JSON.stringify(
      calculateStageRisk({
        piiRecords: Number(getArg("--records", "25000")),
        liveKeysCount: Number(getArg("--keys", "3")),
        publicPreviewEndpoints: Number(getArg("--previews", "4")),
      }),
      null,
      2
    )
  );
} else if (args.includes("--fixtures")) {
  console.log(JSON.stringify(generateStageFixtures(), null, 2));
} else {
  console.log(`StageGuard x402 CLI (https://stageguard.psyverse.fun)
Usage:
  stageguard-x402 --stdio
  stageguard-x402 --audit --sample
  stageguard-x402 --scan-dir .
  stageguard-x402 --sanitize --sample
  stageguard-x402 --ci-gate --sample
  stageguard-x402 --risk --records 25000 --keys 3
`);
}
