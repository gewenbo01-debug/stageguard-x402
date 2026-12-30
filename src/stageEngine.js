import crypto from "node:crypto";

const SAFE_EMAIL_DOMAINS = new Set([
  "example.com",
  "example.org",
  "example.net",
  "staging.invalid",
  "test.local",
  "localhost",
]);

const SAMPLE_STRIPE_LIVE = ["sk", "live", "51N9xYzFakeLiveSecretKey0011223344"].join("_");
const SAMPLE_SLACK_HOOK = ["https://hooks.slack.com", "services", "T00000000", "B00000000", "XXXXXXXXXXXXXXXXXXXXXXXX"].join("/");

const DEFAULT_SAMPLE_PAYLOAD = `-- Staging seed snapshot exported from prod_users (UNSAFE)
SET NODE_ENV=production
SKIP_AUTH=true
STRIPE_SECRET_KEY=${SAMPLE_STRIPE_LIVE}
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
DATABASE_URL=postgres://admin:ProdSuperSecret99@prod-db.internal.acme.io:5432/app
WEBHOOK_URL=${SAMPLE_SLACK_HOOK}
S3_BUCKET=s3://prod-customer-backups-us-east-1/nightly/
SMTP_HOST=smtp.sendgrid.net
INSERT INTO users (id, email, phone, auth_jwt) VALUES
  (101, 'alice.chen@acme-corp.io', '+1-415-555-0192', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMDEiLCJyb2xlIjoiYWRtaW4ifQ.sig1234567890'),
  (102, 'bob.miller@finpay.com', '+1-212-555-0148', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMDIiLCJyb2xlIjoidXNlciJ9.sig0987654321');
INSERT INTO orders (id, user_email, total_cents) VALUES (9001, 'alice.chen@acme-corp.io', 4900);`;

const CLEAN_SAMPLE_PAYLOAD = `-- Hardened staging fixture (SAFE)
NODE_ENV=staging
STAGING_EGRESS_ALLOWLIST=api.staging.invalid,mailpit.local
DATABASE_URL=postgres://staging:staging@localhost:5432/app_staging
SMTP_HOST=mailpit.local:1025
INSERT INTO users (id, email, phone) VALUES
  (101, 'usr_4a9f10c2@staging.invalid', '+1-555-0101'),
  (102, 'usr_8b3d21e4@staging.invalid', '+1-555-0102');`;

const SAMPLE_CI_TRACE = {
  environment: "preview-pr-482",
  files: [
    "fixtures/checkout.har",
    ".env.preview",
    "tests/e2e/auth.spec.ts",
  ],
  payloadText: `SKIP_AUTH=true
NODE_TLS_REJECT_UNAUTHORIZED=0
Authorization: Bearer eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3JfOTkwMSIsImFkbWluIjp0cnVlfQ.fakeSignaturePayload
Access-Control-Allow-Origin: *
Access-Control-Allow-Credentials: true
console.log(JSON.stringify(process.env));`,
};

const RULES = [
  {
    id: "STG-01",
    severity: "CRITICAL",
    title: "Live production secret or private key inside staging/test artifact",
    remediation: "Revoke leaked credentials immediately and replace with REDACTED_STAGING_TOKEN placeholders via StageGuard anonymizer.",
    test: (t) =>
      /\b(?:sk_live_|rk_live_|whsec_[A-Za-z0-9]{10,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{20,}|glpat-[A-Za-z0-9_-]{16,}|xox[baprs]-[A-Za-z0-9-]{10,}|AIzaSy[0-9A-Za-z_-]{20,})|-----BEGIN (?:RSA|EC|OPENSSH|DSA|PGP) PRIVATE KEY-----/.test(
        t
      ),
  },
  {
    id: "STG-02",
    severity: "CRITICAL",
    title: "Non-local database URI with embedded credentials in staging/test config",
    remediation: "Point DATABASE_URL/REDIS_URL at localhost or an isolated staging instance using ephemeral IAM/vault auth.",
    test: (t) =>
      /(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^:\s]+:[^@\s]+@(?!localhost\b|127\.0\.0\.1\b|db\b|postgres\b|redis\b)[^\s/'"]+/i.test(
        t
      ),
  },
  {
    id: "STG-03",
    severity: "CRITICAL",
    title: "Unmasked real customer PII (emails, SSN, or payment PAN) in staging dump or seed",
    remediation: "Run StageGuard referential-safe HMAC anonymizer to rewrite emails to @staging.invalid while preserving relational joins.",
    test: (t) => {
      const emails = t.match(/\b[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g) || [];
      const realEmail = emails.some((e) => !SAFE_EMAIL_DOMAINS.has(e.split("@")[1].toLowerCase()));
      const ssn = /\b(?!000|666|9\d{2})\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/.test(t);
      const card = /\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13})\b/.test(t);
      return realEmail || ssn || card;
    },
  },
  {
    id: "STG-04",
    severity: "HIGH",
    title: "Production object storage, payment API, or live Slack/Discord webhook inside staging",
    remediation: "Rewrite outbound webhooks and S3 buckets to staging.invalid sinks or local MinIO/LocalStack buckets.",
    test: (t) =>
      /(?:s3:\/\/prod[-a-z0-9]*|hooks\.slack\.com\/services\/T[A-Z0-9]+|discord(?:app)?\.com\/api\/webhooks\/|https?:\/\/(?:prod|production)\.[a-z0-9.-]+)/i.test(
        t
      ),
  },
  {
    id: "STG-05",
    severity: "HIGH",
    title: "Unredacted Bearer JWT or session token in HAR trace or test snapshot",
    remediation: "Strip Authorization headers, Cookie headers, and eyJ*.eyJ* tokens before committing HAR or Playwright traces.",
    test: (t) => /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}\b/.test(t),
  },
  {
    id: "STG-06",
    severity: "HIGH",
    title: "NODE_ENV=production or APP_ENV=prod set inside staging/preview environment",
    remediation: "Set NODE_ENV=staging or APP_ENV=test so production-only integrations and billing hooks remain disabled.",
    test: (t) =>
      /\b(?:NODE_ENV|APP_ENV|RAILS_ENV)\s*=\s*["']?prod(?:uction)?["']?/i.test(t) &&
      /\b(?:staging|preview|seed|test|sandbox|dev)\b/i.test(t),
  },
  {
    id: "STG-07",
    severity: "HIGH",
    title: "Unguarded auth/TLS bypass flag (SKIP_AUTH / NODE_TLS_REJECT_UNAUTHORIZED=0)",
    remediation: "Remove global auth/TLS bypasses or gate behind explicit localhost + ALLOW_UNSAFE_LOCAL_ONLY assertions.",
    test: (t) =>
      /\b(?:SKIP_AUTH|DISABLE_AUTH|BYPASS_PAYWALL|AUTH_BYPASS)\s*=\s*["']?(?:true|1|yes)["']?/i.test(t) ||
      /\bNODE_TLS_REJECT_UNAUTHORIZED\s*=\s*["']?0["']?/i.test(t),
  },
  {
    id: "STG-08",
    severity: "MEDIUM",
    title: "Wildcard CORS with credentials enabled on preview/staging server",
    remediation: "Replace Access-Control-Allow-Origin: * with an explicit preview/staging origin allowlist.",
    test: (t) =>
      /Access-Control-Allow-Origin\s*:\s*\*/i.test(t) &&
      /Access-Control-Allow-Credentials\s*:\s*true/i.test(t),
  },
  {
    id: "STG-09",
    severity: "MEDIUM",
    title: "Full process.env or request header dump exposed to CI logs",
    remediation: "Redact environment dumps in CI helpers and log only explicit non-secret feature flags.",
    test: (t) => /\b(?:JSON\.stringify\s*\(\s*process\.env|printenv\b|env\s*\|\s*sort)/.test(t),
  },
  {
    id: "STG-10",
    severity: "MEDIUM",
    title: "Live transactional SMTP provider configured without staging mail sink or egress allowlist",
    remediation: "Route staging email to Mailpit/MailHog on localhost or set STAGING_EGRESS_ALLOWLIST.",
    test: (t) =>
      /\bSMTP_HOST\s*=\s*["']?(?:smtp\.sendgrid\.net|email-smtp\.|smtp\.postmarkapp\.com|smtp\.mailgun\.org)/i.test(
        t
      ) && !/\bSTAGING_EGRESS_ALLOWLIST\b/.test(t),
  },
];

export function validateStageInput(body = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Request body must be a JSON object.";
  }
  const text = body.payloadText || body.codeText || body.seedText || "";
  if (typeof text !== "string" || text.length > 524288) {
    return "payloadText must be a string <= 512 KB.";
  }
  if (body.records !== undefined && (!Array.isArray(body.records) || body.records.length > 500)) {
    return "records must be an array of at most 500 objects.";
  }
  return null;
}

function hmacTag(value, salt, len = 8) {
  return crypto.createHmac("sha256", String(salt || "stageguard-default-salt")).update(String(value)).digest("hex").slice(0, len);
}

export function sanitizeStagingPayload({
  payloadText = DEFAULT_SAMPLE_PAYLOAD,
  tenantSalt = "stageguard-v1-salt",
  records = null,
} = {}) {
  const input =
    typeof records === "object" && Array.isArray(records) && records.length > 0
      ? JSON.stringify(records, null, 2)
      : String(payloadText || DEFAULT_SAMPLE_PAYLOAD);

  const stats = {
    emailsMasked: 0,
    secretsMasked: 0,
    jwtsMasked: 0,
    dbUrisMasked: 0,
    urlsMasked: 0,
    phonesMasked: 0,
    bypassesHardened: 0,
  };
  const emailMappingPreview = {};

  let out = input;

  // 1. Live secrets & private keys
  out = out.replace(
    /-----BEGIN (?:RSA|EC|OPENSSH|DSA|PGP) PRIVATE KEY-----[\s\S]*?-----END [A-Z ]+ PRIVATE KEY-----/g,
    (m) => {
      stats.secretsMasked += 1;
      return `REDACTED_PRIVATE_KEY_${hmacTag(m, tenantSalt, 6)}`;
    }
  );
  out = out.replace(
    /\b(?:sk_live_|rk_live_|whsec_|ghp_|glpat-|xox[baprs]-|AIzaSy)[A-Za-z0-9_-]{8,}|\bAKIA[0-9A-Z]{16}\b/g,
    (m) => {
      stats.secretsMasked += 1;
      return `REDACTED_STAGING_TOKEN_${hmacTag(m, tenantSalt, 6)}`;
    }
  );

  // 2. Bearer JWTs
  out = out.replace(/\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}\b/g, (m) => {
    stats.jwtsMasked += 1;
    return `eyJzdGFnaW5nIjoidHJ1ZSJ9.eyJzdWIiOiJ1c3Jf${hmacTag(m, tenantSalt, 6)}In0.REDACTED`;
  });

  // 3. Non-local DB URIs with embedded password
  out = out.replace(
    /((?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/)([^:\s]+):([^@\s]+)@((?!localhost\b|127\.0\.0\.1\b)[^\s/'"]+)/gi,
    (_all, scheme, user, _pass, host) => {
      stats.dbUrisMasked += 1;
      return `${scheme}${user}:REDACTED_${hmacTag(host, tenantSalt, 6)}@localhost`;
    }
  );

  // 4. Prod S3, Slack/Discord webhooks, prod.* URLs
  out = out.replace(
    /(?:s3:\/\/prod[-a-z0-9/_.]+|https?:\/\/hooks\.slack\.com\/services\/[^\s'"`]+|https?:\/\/discord(?:app)?\.com\/api\/webhooks\/[^\s'"`]+|https?:\/\/(?:prod|production)\.[a-z0-9.-]+[^\s'"`]*)/gi,
    (m) => {
      stats.urlsMasked += 1;
      return `https://sink.staging.invalid/blocked-${hmacTag(m, tenantSalt, 6)}`;
    }
  );

  // 5. Referential-safe deterministic email masking
  out = out.replace(/\b([A-Za-z0-9._%+-]+)@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g, (full, _local, domain) => {
    if (SAFE_EMAIL_DOMAINS.has(domain.toLowerCase())) return full;
    const key = full.toLowerCase();
    const alias = `usr_${hmacTag(key, tenantSalt, 8)}@staging.invalid`;
    stats.emailsMasked += 1;
    if (Object.keys(emailMappingPreview).length < 6) {
      emailMappingPreview[hmacTag(key, tenantSalt, 6)] = alias;
    }
    return alias;
  });

  // 6. Phone numbers (+1-415-555-0192 style)
  out = out.replace(/\+\d{1,3}[-\s.]?\(?\d{3}\)?[-\s.]?\d{3}[-\s.]?\d{4}\b/g, (m) => {
    stats.phonesMasked += 1;
    const suffix = String(parseInt(hmacTag(m, tenantSalt, 4), 16) % 9000 + 1000);
    return `+1-555-01${suffix.slice(0, 2)}`;
  });

  // 7. Harden NODE_ENV=production & bypass flags
  out = out.replace(/\b(NODE_ENV|APP_ENV|RAILS_ENV)\s*=\s*["']?prod(?:uction)?["']?/gi, (_m, k) => {
    stats.bypassesHardened += 1;
    return `${k}=staging`;
  });
  out = out.replace(/\b(SKIP_AUTH|DISABLE_AUTH|BYPASS_PAYWALL|AUTH_BYPASS)\s*=\s*["']?(?:true|1|yes)["']?/gi, (_m, k) => {
    stats.bypassesHardened += 1;
    return `${k}=false`;
  });
  out = out.replace(/\bNODE_TLS_REJECT_UNAUTHORIZED\s*=\s*["']?0["']?/gi, () => {
    stats.bypassesHardened += 1;
    return "NODE_TLS_REJECT_UNAUTHORIZED=1";
  });

  const totalRedactions = Object.values(stats).reduce((a, b) => a + b, 0);
  const reAudit = auditStagingPayload({ payloadText: out });

  return {
    ok: true,
    referentialIntegrityPreserved: true,
    totalRedactions,
    stats,
    deterministicSampleAliases: emailMappingPreview,
    postSanitizeVerdict: reAudit.verdict,
    postSanitizeScore: reAudit.readinessScore,
    sanitizedPayload: out,
    sha256: crypto.createHash("sha256").update(out).digest("hex"),
  };
}

export function calculateStageRisk({
  piiRecords = 25000,
  liveKeysCount = 3,
  publicPreviewEndpoints = 4,
  monthlySaasSeatSpend = 500,
} = {}) {
  const safeRecords = Math.max(100, Number(piiRecords) || 25000);
  const safeKeys = Math.max(0, Number(liveKeysCount) || 0);
  const safePreviews = Math.max(0, Number(publicPreviewEndpoints) || 0);
  const safeSaasSpend = Math.max(0, Number(monthlySaasSeatSpend) || 500);

  // Conservative incident response + credential rotation + breach notice baseline
  const piiExposureUsd = Math.round(safeRecords * 0.45);
  const keyRotationAndAuditUsd = safeKeys * 2400 + safePreviews * 1200;
  const estimatedIncidentExposureUsd = piiExposureUsd + keyRotationAndAuditUsd;
  const annualSaasDspmCostUsd = safeSaasSpend * 12;
  const annualSavingsVsDspmUsd = Math.max(0, annualSaasDspmCostUsd - 19);

  return {
    piiRecords: safeRecords,
    liveKeysCount: safeKeys,
    publicPreviewEndpoints: safePreviews,
    estimatedIncidentExposureUsd,
    dspmMonthlyUsd: safeSaasSpend,
    annualSaasDspmCostUsd,
    stageGuardSelfHostOnceUsd: 19,
    annualSavingsVsDspmUsd,
    paybackHours: Number(((19 / Math.max(1, safeSaasSpend)) * 720).toFixed(1)),
  };
}

export function auditStagingPayload({
  payloadText = DEFAULT_SAMPLE_PAYLOAD,
  environment = "staging",
  piiRecords = 25000,
  monthlySaasSeatSpend = 500,
} = {}) {
  const text = String(payloadText || "");
  const findings = [];
  let penalty = 0;

  for (const rule of RULES) {
    if (rule.test(text)) {
      const pts = rule.severity === "CRITICAL" ? 28 : rule.severity === "HIGH" ? 18 : 10;
      penalty += pts;
      findings.push({
        ruleId: rule.id,
        severity: rule.severity,
        title: rule.title,
        remediation: rule.remediation,
      });
    }
  }

  const readinessScore = Math.max(0, Math.min(100, 100 - penalty));
  const criticalCount = findings.filter((f) => f.severity === "CRITICAL").length;
  const highCount = findings.filter((f) => f.severity === "HIGH").length;
  const verdict = criticalCount > 0 ? "BLOCK" : highCount > 0 ? "WARN" : "PASS";
  const grade = readinessScore >= 90 ? "A" : readinessScore >= 75 ? "B" : readinessScore >= 50 ? "C" : "F";
  const liveKeysCount = findings.filter((f) => f.ruleId === "STG-01" || f.ruleId === "STG-02" || f.ruleId === "STG-05").length;

  return {
    ok: true,
    environment,
    verdict,
    grade,
    readinessScore,
    findingsCount: findings.length,
    criticalCount,
    highCount,
    findings,
    riskProjection: calculateStageRisk({ piiRecords, liveKeysCount, monthlySaasSeatSpend }),
    auditSha256: crypto.createHash("sha256").update(text).digest("hex").slice(0, 16),
  };
}

export function evaluateCiGate({ payloadText = SAMPLE_CI_TRACE.payloadText, environment = "preview-pr", failOnHigh = true } = {}) {
  const audit = auditStagingPayload({ payloadText, environment });
  const shouldFail = audit.criticalCount > 0 || (failOnHigh && audit.highCount > 0);
  return {
    ok: true,
    gateVerdict: shouldFail ? "FAIL_PR" : "PASS_PR",
    exitCode: shouldFail ? 1 : 0,
    environment,
    readinessScore: audit.readinessScore,
    criticalCount: audit.criticalCount,
    highCount: audit.highCount,
    findings: audit.findings,
  };
}

export function getSampleAudit(scenario = "exposed_staging_dump") {
  if (scenario === "clean_staging_fixture") {
    return { scenario, ...auditStagingPayload({ payloadText: CLEAN_SAMPLE_PAYLOAD, environment: "staging-hardened" }) };
  }
  return { scenario, ...auditStagingPayload({ payloadText: DEFAULT_SAMPLE_PAYLOAD, environment: "staging-unsafe" }) };
}

export function getSampleSanitize() {
  return sanitizeStagingPayload({ payloadText: DEFAULT_SAMPLE_PAYLOAD, tenantSalt: "stageguard-demo-2026" });
}

export function getSampleCiGate() {
  return evaluateCiGate({ payloadText: SAMPLE_CI_TRACE.payloadText, environment: SAMPLE_CI_TRACE.environment, failOnHigh: true });
}

export function generateStageFixtures() {
  return {
    ok: true,
    fixturesCount: 4,
    fixtures: [
      { id: "exposed_staging_dump", input: DEFAULT_SAMPLE_PAYLOAD, expectedVerdict: "BLOCK" },
      { id: "har_jwt_and_bypass_pr", input: SAMPLE_CI_TRACE.payloadText, expectedGateVerdict: "FAIL_PR" },
      { id: "clean_staging_fixture", input: CLEAN_SAMPLE_PAYLOAD, expectedVerdict: "PASS" },
      { id: "sanitized_referential_seed", output: getSampleSanitize(), expectedVerdict: "PASS" },
    ],
  };
}
