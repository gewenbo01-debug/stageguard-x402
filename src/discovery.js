import {
  BASE_USDC_ADDRESS,
  CANONICAL_URL,
  GITHUB_REPO_URL,
  HUB_URL,
  PAYMENT_PORTAL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
  STAGEGUARD_GUIDES,
} from "./config.js";
import {
  calculateStageRisk,
  generateStageFixtures,
  getSampleAudit,
  getSampleCiGate,
  getSampleSanitize,
} from "./stageEngine.js";

function buildAccept(amountAtomic, description, resourceUrl) {
  return [
    {
      scheme: "exact",
      network: "eip155:8453",
      amount: String(amountAtomic),
      asset: BASE_USDC_ADDRESS,
      payTo: PAY_TO_ADDRESS,
      maxTimeoutSeconds: 120,
      extra: {
        name: "USD Coin",
        version: "2",
        resource: resourceUrl,
        description,
      },
    },
  ];
}

export function buildX402Catalog(baseUrl = CANONICAL_URL) {
  const endpoints = [
    {
      method: "POST",
      url: `${baseUrl}/api/stage/audit`,
      pricing: "$0.002 USDC (Base)",
      description:
        "10-rule staging & test environment exfiltration firewall catching live keys, prod DB URIs, unmasked PII, HAR JWTs & SKIP_AUTH bypasses ($0.002 Base USDC)",
      accepts: buildAccept(
        PRICING.auditAtomic,
        "10-Rule Staging Exfiltration & PII Audit ($0.002 Base USDC)",
        `${baseUrl}/api/stage/audit`
      ),
    },
    {
      method: "POST",
      url: `${baseUrl}/api/stage/sanitize`,
      pricing: "$0.003 USDC (Base)",
      description:
        "Referential-safe HMAC-SHA256 prod-to-staging anonymizer scrubbing real emails, phones, live secrets, JWTs & prod webhooks while keeping foreign keys intact ($0.003 Base USDC)",
      accepts: buildAccept(
        PRICING.sanitizeAtomic,
        "Referential-Safe Staging Dump & Seed Anonymizer ($0.003 Base USDC)",
        `${baseUrl}/api/stage/sanitize`
      ),
    },
    {
      method: "POST",
      url: `${baseUrl}/api/stage/ci-gate`,
      pricing: "$0.002 USDC (Base)",
      description:
        "Evaluate preview PR diffs, HAR traces & .env.staging configs with pass/fail exit verdicts before preview deployment ($0.002 Base USDC)",
      accepts: buildAccept(
        PRICING.ciGateAtomic,
        "Staging Preview & HAR Trace CI Gate ($0.002 Base USDC)",
        `${baseUrl}/api/stage/ci-gate`
      ),
    },
    {
      method: "GET",
      url: `${baseUrl}/api/stage/fixtures`,
      pricing: "$0.002 USDC (Base)",
      description:
        "Generate calibrated staging exfiltration fixtures, sanitized referential SQL seeds & DSPM cost benchmarks ($0.002 Base USDC)",
      accepts: buildAccept(
        PRICING.fixturesAtomic,
        "Calibrated Staging Security & Anonymizer Fixtures ($0.002 Base USDC)",
        `${baseUrl}/api/stage/fixtures`
      ),
    },
  ];

  return {
    version: "x402/2",
    x402Version: 2,
    service: `${SERVICE_NAME} — Staging Exfiltration Firewall & Referential Anonymizer`,
    payTo: PAY_TO_ADDRESS,
    network: "eip155:8453",
    sampleUrl: `${baseUrl}/api/sample/audit`,
    resources: endpoints.map((e) => e.url),
    accepts: endpoints[0].accepts,
    endpoints,
    discovery: {
      mcp: `${baseUrl}/mcp`,
      mcpManifest: `${baseUrl}/.well-known/mcp.json`,
      openapi: `${baseUrl}/openapi.json`,
      llms: `${baseUrl}/llms.txt`,
    },
    hub: HUB_URL,
  };
}

export function buildMcpManifest(baseUrl = CANONICAL_URL) {
  return {
    name: SERVICE_ID,
    displayName: SERVICE_NAME,
    version: SERVICE_VERSION,
    description:
      "Deterministic staging & test environment exfiltration firewall, referential-safe HMAC PII/secret anonymizer & 10-rule CI gate via x402 ($0.002), MCP & CLI.",
    url: baseUrl,
    remotes: [{ type: "streamable-http", url: `${baseUrl}/mcp` }],
    x402: {
      network: "eip155:8453",
      asset: BASE_USDC_ADDRESS,
      payTo: PAY_TO_ADDRESS,
      endpoints: [
        { path: "/api/stage/audit", method: "POST", priceUsd: "0.002", amountAtomic: PRICING.auditAtomic },
        { path: "/api/stage/sanitize", method: "POST", priceUsd: "0.003", amountAtomic: PRICING.sanitizeAtomic },
        { path: "/api/stage/ci-gate", method: "POST", priceUsd: "0.002", amountAtomic: PRICING.ciGateAtomic },
        { path: "/api/stage/fixtures", method: "GET", priceUsd: "0.002", amountAtomic: PRICING.fixturesAtomic },
      ],
    },
    repository: GITHUB_REPO_URL,
  };
}

export function buildOpenApiSpec(baseUrl = CANONICAL_URL) {
  const sampleAudit = getSampleAudit("exposed_staging_dump");
  const sampleSanitize = getSampleSanitize();
  const sampleCi = getSampleCiGate();
  const sampleFixtures = generateStageFixtures();

  return {
    openapi: "3.1.0",
    info: {
      title: SERVICE_NAME,
      version: SERVICE_VERSION,
      description:
        "Staging & Test Environment Exfiltration Firewall, Referential-Safe HMAC Anonymizer & 10-Rule CI Gate via x402 ($0.002) & MCP.",
      contact: { name: "Psyverse", url: PAYMENT_PORTAL },
      "x-guidance": `1. Test FREE /api/health, /api/sample/audit, /api/sample/sanitize, /api/sample/ci-gate, /api/sample/risk, or /mcp first. 2. Paid x402 routes require EIP-3009 Base USDC to ${PAY_TO_ADDRESS} via PAYMENT-SIGNATURE ($0.002-$0.003). 3. Self-host the $19 StageGuard Kit via POST /api/verify-tx.`,
    },
    servers: [{ url: baseUrl }],
    paths: {
      "/api/health": {
        get: {
          operationId: "getHealth",
          summary: "Service health and endpoint pricing",
          security: [],
          responses: { "200": { description: "Healthy service status JSON" } },
        },
      },
      "/api/sample/audit": {
        get: {
          operationId: "getSampleStageAudit",
          summary: "Free calibrated 10-rule staging leak audit sample",
          security: [],
          responses: {
            "200": {
              description: "Sample staging audit JSON",
              content: { "application/json": { example: sampleAudit } },
            },
          },
        },
      },
      "/api/sample/sanitize": {
        get: {
          operationId: "getSampleSanitize",
          summary: "Free calibrated referential-safe HMAC anonymizer output",
          security: [],
          responses: {
            "200": {
              description: "Sample sanitized payload",
              content: { "application/json": { example: sampleSanitize } },
            },
          },
        },
      },
      "/api/sample/ci-gate": {
        get: {
          operationId: "getSampleCiGate",
          summary: "Free calibrated preview PR & HAR trace CI gate sample",
          security: [],
          responses: {
            "200": {
              description: "Sample CI gate JSON",
              content: { "application/json": { example: sampleCi } },
            },
          },
        },
      },
      "/api/sample/risk": {
        get: {
          operationId: "getSampleStageRisk",
          summary: "Free staging blast-radius & DSPM savings benchmark",
          security: [],
          responses: {
            "200": {
              description: "Sample risk JSON",
              content: { "application/json": { example: calculateStageRisk() } },
            },
          },
        },
      },
      "/api/stage/audit": {
        post: {
          operationId: "auditStagingPayload",
          summary: "Paid x402 ($0.002 Base USDC): 10-rule staging exfiltration & PII gate",
          "x-payment-info": {
            protocols: ["x402"],
            pricingMode: "fixed",
            price: { amount: PRICING.auditAtomic, currency: "USDC", network: "eip155:8453" },
          },
          requestBody: {
            required: false,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    payloadText: { type: "string" },
                    environment: { type: "string" },
                    piiRecords: { type: "number" },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Paid staging audit report" },
            "402": { description: "Payment Required (x402 Base USDC)" },
          },
        },
      },
      "/api/stage/sanitize": {
        post: {
          operationId: "sanitizeStagingPayload",
          summary: "Paid x402 ($0.003 Base USDC): referential-safe HMAC PII & secret anonymizer",
          "x-payment-info": {
            protocols: ["x402"],
            pricingMode: "fixed",
            price: { amount: PRICING.sanitizeAtomic, currency: "USDC", network: "eip155:8453" },
          },
          requestBody: {
            required: false,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    payloadText: { type: "string" },
                    tenantSalt: { type: "string" },
                    records: { type: "array", items: { type: "object" } },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Sanitized payload + redaction stats" },
            "402": { description: "Payment Required (x402 Base USDC)" },
          },
        },
      },
      "/api/stage/ci-gate": {
        post: {
          operationId: "evaluateStageCiGate",
          summary: "Paid x402 ($0.002 Base USDC): preview PR & HAR trace CI gate",
          "x-payment-info": {
            protocols: ["x402"],
            pricingMode: "fixed",
            price: { amount: PRICING.ciGateAtomic, currency: "USDC", network: "eip155:8453" },
          },
          requestBody: {
            required: false,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    payloadText: { type: "string" },
                    environment: { type: "string" },
                    failOnHigh: { type: "boolean" },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "CI gate verdict JSON" },
            "402": { description: "Payment Required (x402 Base USDC)" },
          },
        },
      },
      "/api/stage/fixtures": {
        get: {
          operationId: "getStageFixtures",
          summary: "Paid x402 ($0.002 Base USDC): calibrated staging exfiltration & anonymizer fixtures",
          "x-payment-info": {
            protocols: ["x402"],
            pricingMode: "fixed",
            price: { amount: PRICING.fixturesAtomic, currency: "USDC", network: "eip155:8453" },
          },
          responses: {
            "200": {
              description: "Calibrated staging fixtures JSON",
              content: { "application/json": { example: sampleFixtures } },
            },
            "402": { description: "Payment Required (x402 Base USDC)" },
          },
        },
      },
    },
  };
}

export function buildLlmsTxt(baseUrl = CANONICAL_URL) {
  return `# ${SERVICE_NAME}
> Deterministic staging & test environment exfiltration firewall, referential-safe HMAC PII/secret anonymizer & 10-rule CI gate.

## Free Verification & Playground Endpoints
- Service Health: ${baseUrl}/api/health
- Free Sample Audit: ${baseUrl}/api/sample/audit
- Free Anonymizer Sample: ${baseUrl}/api/sample/sanitize
- Free CI Gate Sample: ${baseUrl}/api/sample/ci-gate
- Free Risk Benchmark: ${baseUrl}/api/sample/risk
- Remote Streamable HTTP MCP: ${baseUrl}/mcp
- MCP Well-Known Manifest: ${baseUrl}/.well-known/mcp.json
- OpenAPI 3.1 Spec: ${baseUrl}/openapi.json
- x402 Catalog: ${baseUrl}/.well-known/x402.json

## Paid x402 Endpoints (Base USDC eip155:8453 -> ${PAY_TO_ADDRESS})
- POST ${baseUrl}/api/stage/audit ($0.002 USDC) — 10-rule staging dump, fixture & config exfiltration audit
- POST ${baseUrl}/api/stage/sanitize ($0.003 USDC) — Referential-safe HMAC PII, JWT & secret anonymizer
- POST ${baseUrl}/api/stage/ci-gate ($0.002 USDC) — Preview PR & HAR trace CI gate
- GET ${baseUrl}/api/stage/fixtures ($0.002 USDC) — Calibrated staging leak & anonymizer fixtures

## Self-Host MIT Kit ($19) or All-107-Kit Bundle ($59)
- Self-Host Kit ($19, 8 MIT files): ${baseUrl}/#kit
- All-107-Kit Bundle ($59 vs $2,233): ${HUB_URL}
- CLI & Local stdio MCP: npx -y github:gewenbo01-debug/stageguard-x402 --stdio

## Developer Guides
${STAGEGUARD_GUIDES.map((g) => `- ${g.title}: ${baseUrl}/guides/${g.slug}`).join("\n")}
`;
}
