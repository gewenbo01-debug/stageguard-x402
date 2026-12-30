export const KIT_FILES = [
  {
    name: "README.md",
    content: `# StageGuard Staging & Exfiltration Kit (MIT)

Zero-dependency Node.js 20+ ESM suite to block staging secret/PII exfiltration, anonymize SQL & JSON dumps with referential integrity, and enforce outbound staging egress allowlists.

## Quickstart
\`\`\`bash
node self-test.mjs
node stageguard-ci-gate.mjs --dir ./fixtures --fail-on-high
\`\`\`
`,
  },
  {
    name: "stageguard-core.mjs",
    content: `import crypto from "node:crypto";

const SAFE_EMAIL_DOMAINS = new Set(["example.com", "example.org", "example.net", "staging.invalid", "test.local", "localhost"]);

export const STAGE_RULES = [
  {
    id: "STG-01",
    severity: "CRITICAL",
    title: "Live production secret or private key inside staging/test artifact",
    test: (t) => /\\b(?:sk_live_|rk_live_|whsec_[A-Za-z0-9]{10,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{20,}|glpat-[A-Za-z0-9_-]{16,}|xox[baprs]-[A-Za-z0-9-]{10,}|AIzaSy[0-9A-Za-z_-]{20,})|-----BEGIN (?:RSA|EC|OPENSSH|DSA|PGP) PRIVATE KEY-----/.test(t),
  },
  {
    id: "STG-02",
    severity: "CRITICAL",
    title: "Non-local database URI with embedded credentials",
    test: (t) => /(?:postgres(?:ql)?|mysql|mongodb(?:\\+srv)?|redis):\\/\\/[^:\\s]+:[^@\\s]+@(?!localhost\\b|127\\.0\\.0\\.1\\b|db\\b|postgres\\b|redis\\b)[^\\s/'"]+/i.test(t),
  },
  {
    id: "STG-03",
    severity: "CRITICAL",
    title: "Unmasked real customer PII in staging dump",
    test: (t) => {
      const emails = t.match(/\\b[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\\.[A-Za-z]{2,})\\b/g) || [];
      return emails.some((e) => !SAFE_EMAIL_DOMAINS.has(e.split("@")[1].toLowerCase()));
    },
  },
  {
    id: "STG-04",
    severity: "HIGH",
    title: "Production S3 bucket, Slack/Discord webhook, or prod URL in staging",
    test: (t) => /(?:s3:\\/\\/prod[-a-z0-9]*|hooks\\.slack\\.com\\/services\\/T[A-Z0-9]+|discord(?:app)?\\.com\\/api\\/webhooks\\/|https?:\\/\\/(?:prod|production)\\.[a-z0-9.-]+)/i.test(t),
  },
  {
    id: "STG-05",
    severity: "HIGH",
    title: "Unredacted Bearer JWT in HAR or trace snapshot",
    test: (t) => /\\beyJ[A-Za-z0-9_-]{8,}\\.eyJ[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9_-]{6,}\\b/.test(t),
  },
  {
    id: "STG-06",
    severity: "HIGH",
    title: "NODE_ENV=production inside staging/preview config",
    test: (t) => /\\b(?:NODE_ENV|APP_ENV)\\s*=\\s*["']?prod(?:uction)?["']?/i.test(t) && /\\b(?:staging|preview|seed|test|sandbox)\\b/i.test(t),
  },
  {
    id: "STG-07",
    severity: "HIGH",
    title: "Unguarded auth/TLS bypass flag",
    test: (t) => /\\b(?:SKIP_AUTH|DISABLE_AUTH|BYPASS_PAYWALL)\\s*=\\s*["']?(?:true|1|yes)["']?/i.test(t) || /\\bNODE_TLS_REJECT_UNAUTHORIZED\\s*=\\s*["']?0["']?/i.test(t),
  },
];

export function auditStagingText(payloadText = "") {
  const text = String(payloadText || "");
  const findings = STAGE_RULES.filter((r) => r.test(text)).map(({ id, severity, title }) => ({ id, severity, title }));
  const criticalCount = findings.filter((f) => f.severity === "CRITICAL").length;
  const highCount = findings.filter((f) => f.severity === "HIGH").length;
  return {
    verdict: criticalCount > 0 ? "BLOCK" : highCount > 0 ? "WARN" : "PASS",
    criticalCount,
    highCount,
    findings,
    sha256: crypto.createHash("sha256").update(text).digest("hex").slice(0, 16),
  };
}
`,
  },
  {
    name: "referential-anonymizer.mjs",
    content: `import crypto from "node:crypto";

const SAFE_DOMAINS = new Set(["example.com", "example.org", "example.net", "staging.invalid", "test.local", "localhost"]);

function tag(val, salt, len = 8) {
  return crypto.createHmac("sha256", String(salt)).update(String(val)).digest("hex").slice(0, len);
}

export function sanitizeStagingText(input, { tenantSalt = process.env.STAGEGUARD_SALT || "rotate-per-refresh" } = {}) {
  let out = String(input || "");
  out = out.replace(/\\b(?:sk_live_|rk_live_|whsec_|ghp_|glpat-|xox[baprs]-|AIzaSy)[A-Za-z0-9_-]{8,}|\\bAKIA[0-9A-Z]{16}\\b/g, (m) => "REDACTED_" + tag(m, tenantSalt, 8));
  out = out.replace(/\\beyJ[A-Za-z0-9_-]{8,}\\.eyJ[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9_-]{6,}\\b/g, (m) => "eyJzdGFnaW5nIjoidHJ1ZSJ9.eyJzdWIiOiJ1c3Jf" + tag(m, tenantSalt, 6) + "In0.REDACTED");
  out = out.replace(/((?:postgres(?:ql)?|mysql|mongodb(?:\\+srv)?|redis):\\/\\/)([^:\\s]+):([^@\\s]+)@((?!localhost\\b|127\\.0\\.0\\.1\\b)[^\\s/'"]+)/gi, (_a, s, u, _p, h) => s + u + ":REDACTED_" + tag(h, tenantSalt, 6) + "@localhost");
  out = out.replace(/(?:s3:\\/\\/prod[-a-z0-9/_.]+|https?:\\/\\/hooks\\.slack\\.com\\/services\\/[^\\s'"\`]+|https?:\\/\\/discord(?:app)?\\.com\\/api\\/webhooks\\/[^\\s'"\`]+|https?:\\/\\/(?:prod|production)\\.[a-z0-9.-]+[^\\s'"\`]*)/gi, (m) => "https://sink.staging.invalid/blocked-" + tag(m, tenantSalt, 6));
  out = out.replace(/\\b([A-Za-z0-9._%+-]+)@([A-Za-z0-9.-]+\\.[A-Za-z]{2,})\\b/g, (full, _l, d) => SAFE_DOMAINS.has(d.toLowerCase()) ? full : "usr_" + tag(full.toLowerCase(), tenantSalt, 8) + "@staging.invalid");
  out = out.replace(/\\b(NODE_ENV|APP_ENV)\\s*=\\s*["']?prod(?:uction)?["']?/gi, (_m, k) => k + "=staging");
  out = out.replace(/\\b(SKIP_AUTH|DISABLE_AUTH|BYPASS_PAYWALL)\\s*=\\s*["']?(?:true|1|yes)["']?/gi, (_m, k) => k + "=false");
  return out;
}
`,
  },
  {
    name: "pg-seed-sanitizer.mjs",
    content: `import fs from "node:fs";
import { sanitizeStagingText } from "./referential-anonymizer.mjs";

export function sanitizeSeedFile(inPath, outPath, opts = {}) {
  const raw = fs.readFileSync(inPath, "utf8");
  const clean = sanitizeStagingText(raw, opts);
  if (outPath) fs.writeFileSync(outPath, clean, "utf8");
  return clean;
}
`,
  },
  {
    name: "staging-egress-guard.mjs",
    content: `export function createEgressGuard({ allowHosts = ["localhost", "127.0.0.1", "staging.invalid"], baseFetch = globalThis.fetch } = {}) {
  const allowed = new Set(allowHosts.map((h) => h.toLowerCase()));
  return async function guardedFetch(input, init) {
    const url = new URL(typeof input === "string" ? input : input.url);
    const host = url.hostname.toLowerCase();
    const ok = allowed.has(host) || Array.from(allowed).some((h) => host.endsWith("." + h));
    if (!ok) {
      throw new Error("StageGuard blocked staging outbound egress to non-allowlisted host: " + host);
    }
    return baseFetch(input, init);
  };
}
`,
  },
  {
    name: "stageguard-ci-gate.mjs",
    content: `import fs from "node:fs";
import path from "node:path";
import { auditStagingText } from "./stageguard-core.mjs";

export function scanDirectory(dir) {
  const files = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".git", ".next", "dist"].includes(ent.name)) continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) files.push(...scanDirectory(p));
    else if (/\\.(sql|har|json|env|ts|js|mjs|yml|yaml|log)$/.test(ent.name) || ent.name.startsWith(".env")) files.push(p);
  }
  return files;
}

if (import.meta.url === "file://" + process.argv[1]) {
  const dir = process.argv.includes("--dir") ? process.argv[process.argv.indexOf("--dir") + 1] : ".";
  const files = scanDirectory(path.resolve(dir)).slice(0, 80);
  const text = files.map((f) => fs.readFileSync(f, "utf8")).join("\\n");
  const report = auditStagingText(text);
  console.log(JSON.stringify({ scannedFiles: files.length, ...report }, null, 2));
  if (report.verdict === "BLOCK" || (process.argv.includes("--fail-on-high") && report.highCount > 0)) {
    process.exit(1);
  }
}
`,
  },
  {
    name: ".github/workflows/stageguard.yml",
    content: `name: StageGuard Staging Leak Gate
on: [pull_request]
jobs:
  stageguard:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "20"
      - run: node stageguard-ci-gate.mjs --dir ./fixtures --fail-on-high
`,
  },
  {
    name: "self-test.mjs",
    content: `import assert from "node:assert/strict";
import { auditStagingText } from "./stageguard-core.mjs";
import { sanitizeStagingText } from "./referential-anonymizer.mjs";
import { createEgressGuard } from "./staging-egress-guard.mjs";

const dirty = "STRIPE_SECRET_KEY=sk_live_1234567890abcdef\\nINSERT INTO users VALUES ('alice@acme.io');\\nINSERT INTO orders VALUES ('alice@acme.io');";
const before = auditStagingText(dirty);
assert.equal(before.verdict, "BLOCK");

const clean = sanitizeStagingText(dirty, { tenantSalt: "test-salt" });
const after = auditStagingText(clean);
assert.equal(after.verdict, "PASS");
const aliases = clean.match(/usr_[0-9a-f]+@staging\\.invalid/g);
assert.equal(aliases.length, 2);
assert.equal(aliases[0], aliases[1]);

const guarded = createEgressGuard({ baseFetch: async () => ({ ok: true }) });
await assert.rejects(() => guarded("https://hooks.slack.com/services/T1/B2/X3"), /StageGuard blocked/);
console.log("StageGuard MIT Kit self-test PASSED (3/3)");
`,
  },
];
