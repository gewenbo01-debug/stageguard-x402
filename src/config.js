export const PORT = Number(process.env.PORT || 3000);
export const SERVICE_ID = "io.github.gewenbo01-debug/stageguard-x402";
export const SERVICE_NAME = "StageGuard x402";
export const SERVICE_VERSION = "1.0.0";
export const CANONICAL_URL = "https://stageguard.psyverse.fun";
export const HUB_URL = "https://sovereign-ai.psyverse.fun";
export const PAYMENT_PORTAL = "https://psyverse.fun/payment";
export const PAYPAL_URL = "https://paypal.me/gewenbo888/19";
export const GITHUB_REPO_URL = "https://github.com/gewenbo01-debug/stageguard-x402";
export const GLAMA_CONNECTOR_URL = "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/stageguard-x402";
export const GLAMA_BADGE_URL = "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/stageguard-x402/badges/score.svg";

export const PAY_TO_ADDRESS = "0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C";
export const BASE_USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const FACILITATOR_URL = process.env.X402_FACILITATOR_URL || "https://facilitator.payai.network";

export const STAGE_SIGNING_SECRET =
  process.env.STAGE_SIGNING_SECRET || "stageguard-x402-v1-hmac-signing-key-gewenbo";

export const PRICING = {
  auditUsd: 0.002,
  auditAtomic: "2000",
  sanitizeUsd: 0.003,
  sanitizeAtomic: "3000",
  ciGateUsd: 0.002,
  ciGateAtomic: "2000",
  fixturesUsd: 0.002,
  fixturesAtomic: "2000",
  kitUsd: 19,
};

export const EVM_PAYMENT_CHAINS = {
  base: {
    id: "base",
    chainId: 8453,
    name: "Base Mainnet",
    rpc: process.env.BASE_RPC_URL || "https://base-rpc.publicnode.com",
    tokens: { USDC: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" },
    decimals: 6,
    explorer: "https://basescan.org/tx/",
  },
  arbitrum: {
    id: "arbitrum",
    chainId: 42161,
    name: "Arbitrum One",
    rpc: process.env.ARBITRUM_RPC_URL || "https://arbitrum-one-rpc.publicnode.com",
    tokens: {
      USDC: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
      USDT: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
    },
    decimals: 6,
    explorer: "https://arbiscan.io/tx/",
  },
  polygon: {
    id: "polygon",
    chainId: 137,
    name: "Polygon PoS",
    rpc: process.env.POLYGON_RPC_URL || "https://polygon-bor-rpc.publicnode.com",
    tokens: {
      USDC: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
      USDT: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
    },
    decimals: 6,
    explorer: "https://polygonscan.com/tx/",
  },
  ethereum: {
    id: "ethereum",
    chainId: 1,
    name: "Ethereum Mainnet",
    rpc: process.env.ETH_RPC_URL || "https://ethereum-rpc.publicnode.com",
    tokens: {
      USDC: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
      USDT: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
    },
    decimals: 6,
    explorer: "https://etherscan.io/tx/",
  },
  optimism: {
    id: "optimism",
    chainId: 10,
    name: "Optimism",
    rpc: process.env.OPTIMISM_RPC_URL || "https://mainnet.optimism.io",
    tokens: {
      USDC: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85",
      USDT: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58",
    },
    decimals: 6,
    explorer: "https://optimistic.etherscan.io/tx/",
  },
};

export const SAMPLE_SCENARIOS = [
  { mode: "audit", scenario: "exposed_staging_dump", label: "Unredacted Prod SQL Seed + Live Stripe/AWS Keys (BLOCK)" },
  { mode: "sanitize", scenario: "exposed_staging_dump", label: "Referential-Safe HMAC Anonymizer (Preserve Foreign Keys)" },
  { mode: "ci-gate", scenario: "har_jwt_and_bypass_pr", label: "Preview PR with HAR Bearer JWT + SKIP_AUTH=true (BLOCK)" },
  { mode: "audit", scenario: "clean_staging_fixture", label: "Hardened Synthetic Fixture + Egress Sink Allowlist (PASS)" },
  { mode: "risk", scenario: "saas_staging_breach", label: "Staging Exfiltration Blast-Radius & Incident Cost Calculator" },
];

export const STAGEGUARD_GUIDES = [
  {
    slug: "prevent-staging-environment-exfiltration",
    title: "Stop Unauthorized Exfiltration from Testing & Staging Environments",
    description:
      "Harden staging previews, seed SQL dumps, and CI test artifacts against live keys, real customer PII, and unauthenticated bypass flags.",
    summary:
      "Testing environments often run weaker auth and broader network access while still holding cloned production secrets, S3 buckets, and customer emails—turning a single preview breach into a full production incident.",
    competitor: "Enterprise DSPM & Secret Platforms (Cyera / Wiz / GitGuardian $500-$2,500+/mo)",
    competitorRule:
      "Choose an enterprise DSPM suite when you need cloud-wide IAM graph discovery across hundreds of AWS accounts; choose StageGuard whenever you want <2ms deterministic SQL/JSON/HAR sanitization and CI blocking with $0/mo recurring SaaS fees.",
    pitfalls: [
      "Restoring raw pg_dump snapshots into staging without HMAC-anonymizing emails, phones, and auth tokens.",
      "Leaving production Slack webhooks, Stripe live keys, or prod S3 URIs inside test fixtures or HAR replay snapshots.",
      "Shipping SKIP_AUTH=true or NODE_TLS_REJECT_UNAUTHORIZED=0 flags in preview deployments without host-level lockdown.",
    ],
    rows: [
      ["Monthly Fixed Cost", "$0/mo self-hosted ($19 MIT kit or $0.002/call)", "$500-$2,500+/mo per-seat or data-volume contracts"],
      ["Referential Key Integrity", "Deterministic HMAC preserves email-to-user joins", "Random fake() breaks foreign-key test assertions"],
      ["CI/CD Blocking Speed", "<2ms offline CLI exit-code gate in GitHub Actions", "Post-breach alert hours after preview deploy"],
    ],
    faqs: [
      {
        q: "Why do testing environments get targeted for exfiltration?",
        a: "Staging and preview clusters frequently receive recent production data dumps and API keys while lacking strict MFA, IP allowlists, or audit alerts.",
      },
      {
        q: "Does StageGuard require sending raw dumps to an external cloud?",
        a: "No. You can run the CLI offline (`--scan-dir .`) or self-host the $19 MIT Node ESM kit inside your own VPC.",
      },
      {
        q: "How does referential-safe HMAC anonymization preserve tests?",
        a: "Using a keyed HMAC-SHA256 digest maps alice@acme.com to the same usr_xxxx@staging.invalid token across users, orders, and audit tables.",
      },
      {
        q: "What file types can StageGuard audit out of the box?",
        a: "SQL seed dumps, JSON/TypeScript fixtures, HAR HTTP traces, .env.staging files, Dockerfiles, and CI stdout logs.",
      },
      {
        q: "How can AI agents pay per audit without creating an account?",
        a: "Call POST /api/stage/audit or /api/stage/sanitize with Base USDC via x402 ($0.002-$0.003) or run the free local --stdio MCP server.",
      },
    ],
  },
  {
    slug: "referential-safe-pg-dump-anonymizer-nodejs",
    title: "Referential-Safe Postgres & JSON Seed Anonymizer in Node.js",
    description:
      "Anonymize production SQL dumps and JSON test fixtures using deterministic HMAC-SHA256 so joins, foreign keys, and snapshot tests stay green.",
    summary:
      "Naive regex masking replaces every email with a random string, breaking user_id lookups and billing fixture assertions; deterministic keyed HMAC sanitization keeps relationships intact while eliminating real PII.",
    competitor: "Managed Synthetic Data Tools (Tonic.ai / Neosync / Gretel $300-$1,500+/mo)",
    competitorRule:
      "Choose Tonic or Neosync if you need automated multi-database subsetting UIs; choose StageGuard when your JS/TS team wants a 12 KB zero-dependency ESM sanitizer in CI and seed scripts.",
    pitfalls: [
      "Using random UUIDs or faker.internet.email() independently per table, corrupting relational joins.",
      "Masking user emails while leaving JWT authorization headers or Stripe sk_live_ keys intact in payload blobs.",
      "Hardcoding a static unseeded hash without a tenantSalt, allowing dictionary reversal of common emails.",
    ],
    rows: [
      ["Foreign-Key Preservation", "Keyed HMAC-SHA256 keeps identical values mapped identically", "Non-deterministic masking breaks multi-table joins"],
      ["Runtime Footprint", "Zero-dependency Node.js 20+ ESM (<12 KB)", "Docker compose worker + database connectors"],
      ["Secret & URL Scrubbing", "Scrubs sk_live_, AKIA, JWTs, S3 & Slack hooks in one pass", "Focuses on SQL columns only, misses JSON blobs"],
    ],
    faqs: [
      {
        q: "Are anonymized emails safe from accidental real email delivery?",
        a: "Yes. StageGuard rewrites emails onto the RFC-reserved `.invalid` TLD (`@staging.invalid`), preventing real SMTP bounce storms.",
      },
      {
        q: "Can I rotate the anonymization salt per staging refresh?",
        a: "Yes. Pass any `tenantSalt` per run or per environment so yesterday's staging tokens cannot be correlated against tomorrow's dump.",
      },
      {
        q: "Does the anonymizer touch synthetic test emails like @example.com?",
        a: "No. Reserved RFC test domains (`example.com`, `example.org`, `staging.invalid`, `test.local`) are left untouched.",
      },
      {
        q: "Can I run the sanitizer in a GitHub Action on pull requests?",
        a: "Yes. Pipe `seed.sql` or fixture directories through `stageguard-x402 --sanitize` or fail PRs via `--scan-dir .`.",
      },
      {
        q: "What is included in the $19 StageGuard Staging Kit?",
        a: "8 MIT ESM files covering 10-rule linting, referential HMAC anonymizer, pg-seed helper, egress guard, CI gate, workflow YAML, and tests.",
      },
    ],
  },
  {
    slug: "har-trace-and-playwright-jwt-redaction",
    title: "Strip Live Bearer JWTs & Session Cookies from HAR & Playwright Traces",
    description:
      "Prevent accidental token exfiltration when developers commit .har recordings, VCR cassettes, or Playwright test artifacts to repositories.",
    summary:
      "A single captured API trace from staging or production often embeds valid Authorization Bearer JWTs, session cookies, and OAuth refresh tokens that remain valid for days after CI finishes.",
    competitor: "Manual jq Scripts / Ad-hoc Regex Git Hooks",
    competitorRule:
      "Ad-hoc jq filters work on one known JSON path; adopt StageGuard when teams commit mixed HAR files, SQL dumps, and TypeScript fixtures where tokens hide in headers, cookies, and nested JSON.",
    pitfalls: [
      "Committing browser-exported .har recordings for mocking without stripping Cookie and Authorization headers.",
      "Uploading unredacted Playwright trace zips or CI debug stdout containing Bearer eyJ... tokens.",
      "Leaving production webhook callback URLs inside recorded payloads so test replays fire against live customers.",
    ],
    rows: [
      ["JWT & Bearer Detection", "Catches Authorization headers + raw eyJ*.eyJ* tokens", "Misses tokens embedded inside JSON body strings"],
      ["Outbound Sink Rewriting", "Rewrites prod webhooks & S3 URLs to staging.invalid", "Only strips top-level Authorization header"],
      ["Deterministic Receipt", "Returns SHA-256 redaction summary & blast-radius score", "No audit trail for SOC2/ISO evidence"],
    ],
    faqs: [
      {
        q: "Does StageGuard detect partial or base64-encoded JWT headers?",
        a: "Yes. Rule STG-05 scans specifically for three-segment `eyJ[A-Za-z0-9_-]+.eyJ...` structures across headers and bodies.",
      },
      {
        q: "What happens if a HAR file also contains customer emails?",
        a: "POST /api/stage/sanitize redacts both JWTs/secrets and customer PII in a single deterministic pass.",
      },
      {
        q: "Are Playwright & Cypress trace logs checked?",
        a: "Yes. Any `.har`, `.json`, `.log`, `.ts`, `.js`, `.sql`, or `.env` artifact passed to `--scan-dir` is audited.",
      },
      {
        q: "Does StageGuard block localhost URLs?",
        a: "No. `localhost`, `127.0.0.1`, and `.local` endpoints are recognized as safe local targets.",
      },
      {
        q: "Can CI fail only on critical secret/PII leaks?",
        a: "Yes. Use `--fail-on-critical` or `--ci-gate` to block merges on Critical/High findings while logging Medium warnings.",
      },
    ],
  },
  {
    slug: "staging-egress-allowlist-prevent-prod-leaks",
    title: "Enforce Staging Outbound Egress Allowlists & Sandbox Mail Sinks",
    description:
      "Stop staging jobs from emailing real users, triggering live Stripe charges, or posting test alerts to production Slack webhooks.",
    summary:
      "Even when a staging database is sanitized, misconfigured SMTP hosts, Stripe keys, or webhook URLs let test runners leak internal data or spam real customers during integration tests.",
    competitor: "VPC Egress Firewalls & NAT Gateways (AWS Network Firewall $280+/mo)",
    competitorRule:
      "Use AWS Network Firewall for L3/L4 VPC egress control; pair it with StageGuard's application-layer fetch/SMTP sink wrapper to catch forbidden prod hosts before a packet ever leaves Node.js.",
    pitfalls: [
      "Pointing staging SMTP_HOST at production SendGrid/Postmark credentials without a recipient allowlist.",
      "Copying hooks.slack.com or api.stripe.com URLs into staging environment templates.",
      "Running staging with NODE_ENV=production so conditional test safeguards silently disable themselves.",
    ],
    rows: [
      ["App-Layer Egress Hook", "Blocks outbound fetch to non-allowlisted prod domains", "Requires Terraform VPC routing & NAT appliances"],
      ["NODE_ENV Drift Detection", "Flags NODE_ENV=production in staging/preview files", "Silent until production billing or emails fire"],
      ["Zero-Cost Local Test", "Runs free via CLI --stdio MCP or /api/preview", "Billed per NAT GB processed + hourly firewall"],
    ],
    faqs: [
      {
        q: "How does the included staging-egress-guard.mjs work?",
        a: "It wraps globalThis.fetch (or a passed transport) with a strict hostname allowlist, blocking unapproved prod endpoints in staging.",
      },
      {
        q: "Does StageGuard flag SendGrid or SES hosts in staging?",
        a: "Yes. Rule STG-10 checks for live SMTP providers when no Mailpit/MailHog sandbox or egress allowlist is configured.",
      },
      {
        q: "Why is NODE_ENV=production dangerous in staging?",
        a: "Many frameworks enable prod-only caching, error suppression, or live payment/analytics hooks when NODE_ENV equals production.",
      },
      {
        q: "Can I test my staging .env and docker-compose.yml together?",
        a: "Yes. `--scan-dir .` inspects `.env*`, `.yml`, `.sql`, `.json`, and `.ts/.js` fixtures in one sweep.",
      },
      {
        q: "How much does the hosted x402 API cost per call?",
        a: "$0.002 Base USDC for /api/stage/audit and /api/stage/ci-gate, or $0.003 Base USDC for /api/stage/sanitize.",
      },
    ],
  },
  {
    slug: "trufflehog-gitleaks-vs-stageguard-staging-firewall",
    title: "Gitleaks & TruffleHog vs StageGuard for Staging PII & Preview Auth",
    description:
      "Compare regex-only git secret scanners against a staging-aware firewall that catches PII dumps, prod URLs, bypass flags, and anonymizes seeds.",
    summary:
      "Secret scanners catch raw API keys in commits, yet miss real customer emails in SQL seeds, unredacted prod webhooks, NODE_ENV=production drift, and SKIP_AUTH=true bypasses in preview deployments.",
    competitor: "Gitleaks / TruffleHog OSS (Regex Secret Scanners)",
    competitorRule:
      "Choose Gitleaks or TruffleHog if you need full git-history commit entropy scanning; add StageGuard whenever you need staging dump auditing, PII anonymization, and preview auth gating.",
    pitfalls: [
      "Assuming zero API keys in git means your staging database dump is safe to share with contractors or preview URLs.",
      "Allowing SKIP_AUTH=true or DISABLE_TLS=true in preview env templates without localhost checks.",
      "Having no automated anonymizer to repair the leaky seed file once a scanner flags customer PII.",
    ],
    rows: [
      ["PII & SQL Seed Coverage", "Flags emails, SSNs, phones, cards & prod DB URIs", "Focuses on high-entropy secrets/API keys only"],
      ["Built-In Remediation", "Generates referential-safe HMAC sanitized output", "Report-only; manual cleanup required"],
      ["Preview Auth Bypass Gate", "Catches SKIP_AUTH, BYPASS_PAYWALL & NODE_TLS=0", "Ignores runtime feature/auth bypass flags"],
    ],
    faqs: [
      {
        q: "Should StageGuard replace Gitleaks in git pre-commit hooks?",
        a: "No—they complement each other. Use Gitleaks for commit-history entropy scanning and StageGuard for staging dumps, PII, and config hygiene.",
      },
      {
        q: "Does StageGuard detect AWS, Stripe, GitHub, and Slack tokens too?",
        a: "Yes. Rule STG-01 catches AKIA, sk_live_, rk_live_, whsec_, ghp_, glpat-, xoxb-, AIzaSy, and PEM private keys.",
      },
      {
        q: "How fast does StageGuard scan a typical fixture directory?",
        a: "Pure regex + HMAC scanning across 60 files completes in under 5ms on Node.js 20+.",
      },
      {
        q: "Is there an MCP server for Claude Code or Cursor?",
        a: "Yes. Connect to https://stageguard.psyverse.fun/mcp or run npx -y github:gewenbo01-debug/stageguard-x402 --stdio.",
      },
      {
        q: "Can I bundle all 107 kits instead of buying StageGuard alone?",
        a: "Yes. The All-107-Kit Sovereign AI Bundle ($59 vs $2,233) includes StageGuard plus 106 other MIT kits.",
      },
    ],
  },
];
