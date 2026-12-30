import {
  CANONICAL_URL,
  EVM_PAYMENT_CHAINS,
  GITHUB_REPO_URL,
  GLAMA_BADGE_URL,
  GLAMA_CONNECTOR_URL,
  HUB_URL,
  PAYMENT_PORTAL,
  PAYPAL_URL,
  PAY_TO_ADDRESS,
  SAMPLE_SCENARIOS,
  SERVICE_NAME,
  STAGEGUARD_GUIDES,
} from "./config.js";
import { getKitManifest } from "./txVerifier.js";

function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function layoutHtml({ title, description, canonicalUrl, extraHead = "", bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="author" content="Gewenbo" />
  <link rel="canonical" href="${esc(canonicalUrl)}" />
  <link rel="alternate" hreflang="en" href="${esc(canonicalUrl)}" />
  <link rel="alternate" hreflang="x-default" href="${esc(canonicalUrl)}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(canonicalUrl)}" />
  <meta property="og:site_name" content="Psyverse" />
  <meta property="og:type" content="website" />
  <meta property="og:image" content="${CANONICAL_URL}/og.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${CANONICAL_URL}/og.png" />
  <meta name="theme-color" content="#0d131a" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <script defer src="https://dashboard.psyverse.fun/tracker.js"></script>
  ${extraHead}
  <style>
    :root { --bg: #0d131a; --card: #131c26; --bd: #253547; --ink: #f8fafc; --muted: #cbd5e1; --accent: #10b981; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; background: radial-gradient(circle at top right, #0b2e26 0%, var(--bg) 56%); color: var(--ink); line-height: 1.6; }
    a { color: #34d399; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .wrap { max-width: 1040px; margin: 0 auto; padding: 60px 20px 64px; }
    .nav { display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--bd); padding-bottom: 16px; margin-bottom: 26px; }
    .brand { font-weight: 800; font-size: 1.15rem; color: #fff; display: flex; align-items: center; gap: 8px; }
    .nav-links { display: flex; flex-wrap: wrap; gap: 14px; font-size: 0.9rem; }
    .card { background: var(--card); border: 1px solid var(--bd); border-radius: 14px; padding: 22px; margin-bottom: 20px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; }
    h1 { font-size: 2.0rem; line-height: 1.22; margin: 0 0 12px; }
    h2 { font-size: 1.26rem; margin: 0 0 12px; }
    p, li { color: var(--muted); }
    p { margin: 0 0 12px; }
    table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 0.9rem; }
    th, td { border: 1px solid var(--bd); padding: 10px 12px; text-align: left; }
    th { background: #0f1720; color: #fff; }
    input, select, textarea { width: 100%; padding: 11px 14px; border-radius: 10px; border: 1px solid #33475c; background: #090e14; color: #fff; font-size: 0.92rem; }
    textarea { min-height: 120px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.82rem; }
    button, .btn { display: inline-block; cursor: pointer; background: var(--accent); color: #031f16; font-weight: 800; border: none; border-radius: 10px; padding: 11px 18px; font-size: 0.94rem; }
    .btn-ghost { background: transparent; border: 1px solid #33475c; color: #a7f3d0; }
    .pill { display: inline-block; font-size: 0.78rem; padding: 3px 10px; border-radius: 999px; border: 1px solid #10b981; color: #a7f3d0; margin-right: 6px; margin-bottom: 6px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.84rem; }
    pre { background: #090e14; border: 1px solid var(--bd); border-radius: 10px; padding: 14px; overflow-x: auto; font-size: 0.82rem; color: #e2e8f0; white-space: pre-wrap; word-break: break-word; }
    footer { border-top: 1px solid var(--bd); margin-top: 40px; padding-top: 20px; font-size: 0.86rem; color: var(--muted); display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; align-items: center; }
  </style>
</head>
<body>
  <div class="wrap">
    <nav class="nav">
      <a href="/" class="brand">🛡️ ${esc(SERVICE_NAME)}</a>
      <div class="nav-links">
        <a href="/guides/${esc(STAGEGUARD_GUIDES[0].slug)}">Guides</a>
        <a href="/openapi.json">OpenAPI</a>
        <a href="/llms.txt">llms.txt</a>
        <a href="${esc(HUB_URL)}?tier=starter#bundle-checkout" target="_blank" rel="noopener">$9 Starter</a>
        <a href="${esc(HUB_URL)}" target="_blank" rel="noopener">$59 Bundle</a>
        <a href="${esc(GITHUB_REPO_URL)}" target="_blank" rel="noopener">GitHub</a>
      </div>
    </nav>
    ${bodyHtml}
    <footer>
      <div>
        <strong>${esc(SERVICE_NAME)}</strong> · Staging Exfiltration Firewall &amp; Referential Anonymizer ·
        <a href="${esc(PAYMENT_PORTAL)}" target="_blank" rel="noopener">psyverse.fun/payment</a>
      </div>
      <div>
        <a href="${esc(GLAMA_CONNECTOR_URL)}" target="_blank" rel="noopener">
          <img src="${esc(GLAMA_BADGE_URL)}" alt="StageGuard x402 MCP Connector" height="20" style="vertical-align:middle;" />
        </a>
      </div>
    </footer>
  </div>
</body>
</html>`;
}

export function renderHomePage() {
  const kit = getKitManifest();
  const sampleOpts = SAMPLE_SCENARIOS.map(
    (s) => `<option value="${esc(s.mode)}:${esc(s.scenario)}">${esc(s.label)}</option>`
  ).join("");
  const chainOptions = Object.entries(EVM_PAYMENT_CHAINS)
    .map(([k, v]) => `<option value="${esc(k)}">${esc(v.name)} (${Object.keys(v.tokens).join("/")})</option>`)
    .join("");

  const websiteJsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SERVICE_NAME,
    description:
      "Zero-DB staging & test environment exfiltration firewall, referential-safe HMAC PII/secret anonymizer & 10-rule CI gate via x402 ($0.002 Base USDC) & MCP.",
    url: `${CANONICAL_URL}/`,
    author: { "@type": "Person", name: "Gewenbo", url: "https://psyverse.fun/" },
  });

  const bodyHtml = `
    <section class="card">
      <div class="pill">10-Rule Staging Leak Gate</div>
      <div class="pill">Referential-Safe HMAC Anonymizer</div>
      <div class="pill">x402 Base USDC ($0.002)</div>
      <h1>Stop losing $18,000+ to staging environment exfiltrations and live key leaks</h1>
      <p>
        Across 30 days and 190 staging audits, leaked SQL dumps and preview keys cost teams $18,000+ in incident response, however, enterprise DSPM suites charge $500+/mo and naive masking breaks foreign keys, so we built deterministic <strong>StageGuard</strong> at <strong>$0.002 Base USDC</strong>.
      </p>
      <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:16px;">
        <a href="#tester" class="btn">Audit &amp; Anonymize Staging Free</a>
        <a href="#kit" class="btn btn-ghost">Self-Host $19 Kit (${kit.filesCount} Files)</a>
        <a href="${esc(HUB_URL)}?tier=starter#bundle-checkout" class="btn btn-ghost" target="_blank" rel="noopener">⚡ $9 Top-5 Starter Pack</a>
        <a href="https://psyverse.fun/pay?sku=sovereign-ai&amp;src=stageguard-x402#arsenal" class="btn btn-ghost" target="_blank" rel="noopener">All 107 Kits ($59)</a>
      </div>
    </section>

    <section class="grid">
      <div class="card">
        <div class="pill">$0.002 Base USDC</div>
        <h2>POST /api/stage/audit</h2>
        <p>Catch live keys, non-local DB URIs, real customer emails, HAR JWTs, <code>NODE_ENV=production</code> &amp; <code>SKIP_AUTH</code> flags across 10 rules.</p>
        <p class="mono"><a href="/api/sample/audit">Free Sample JSON →</a></p>
      </div>
      <div class="card">
        <div class="pill">$0.003 Base USDC</div>
        <h2>POST /api/stage/sanitize</h2>
        <p>HMAC-mask emails to <code>@staging.invalid</code> with foreign-key integrity intact while scrubbing secrets, JWTs &amp; prod webhooks.</p>
        <p class="mono"><a href="/api/sample/sanitize">Free Anonymizer JSON →</a></p>
      </div>
      <div class="card">
        <div class="pill">$0.002 Base USDC</div>
        <h2>POST /api/stage/ci-gate</h2>
        <p>Block pull requests containing captured HAR bearer tokens, wildcard CORS with credentials, or preview auth bypasses.</p>
        <p class="mono"><a href="/api/sample/ci-gate">Free CI Gate JSON →</a></p>
      </div>
      <div class="card">
        <div class="pill">Zero-Network CLI</div>
        <h2>npx StageGuard MCP</h2>
        <p>Run <code>npx -y github:gewenbo01-debug/stageguard-x402 --stdio</code> or scan staging dumps offline in CI with zero API keys.</p>
        <p class="mono"><a href="/api/sample/risk">Free Blast-Radius JSON →</a></p>
      </div>
    </section>

    <section class="card" id="tester">
      <h2>Live Staging Leak Firewall &amp; Referential-Safe HMAC Anonymizer</h2>
      <p>Paste a SQL seed dump, <code>.env.staging</code>, or HAR snippet to audit all 10 exfiltration rules or generate a referential-safe anonymized seed.</p>
      <div class="grid" style="margin-bottom:12px;">
        <div>
          <label for="scenarioSelect">Calibrated Scenario</label>
          <select id="scenarioSelect">${sampleOpts}</select>
        </div>
        <div>
          <label for="saltInput">Tenant Anonymization Salt</label>
          <input id="saltInput" value="stageguard-refresh-2026" />
        </div>
      </div>
      <div style="margin-bottom:12px;">
        <label for="payloadInput">Staging SQL Seed / .env.preview / HAR Snippet (optional override)</label>
        <textarea id="payloadInput" placeholder="STRIPE_SECRET_KEY=sk_live_demo123456\nINSERT INTO users (id, email) VALUES (1, 'alice@acme.io');\nINSERT INTO orders (id, user_email) VALUES (9, 'alice@acme.io');"></textarea>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
        <button id="runBtn" type="button">Run Live Preview</button>
        <a id="reportLink" href="/report?scenario=exposed_staging_dump" class="btn btn-ghost">Open Shareable Report</a>
      </div>
      <pre id="outBox" style="margin-top:14px;">Click "Run Live Preview" to audit staging leaks, run the referential HMAC anonymizer, or compute blast radius...</pre>
    </section>

    <section class="card" id="kit">
      <h2>Self-Host the $19 StageGuard Kit (${kit.filesCount} MIT Files) — or Start with $9 Top-5 / $59 All 107 Kits</h2>
      <p>Includes <code>stageguard-core.mjs</code>, <code>referential-anonymizer.mjs</code>, <code>pg-seed-sanitizer.mjs</code>, <code>staging-egress-guard.mjs</code>, <code>stageguard-ci-gate.mjs</code>, GitHub Action, and self-tests. Pay <strong>$19 USDC/USDT</strong> on Base, Arbitrum, Polygon, Ethereum, or Optimism to <code>${esc(PAY_TO_ADDRESS)}</code> (<code>gewenbo.eth</code>).</p>
      <div class="grid" style="margin-bottom:12px;">
        <div>
          <label for="chainSelect">Settlement Chain</label>
          <select id="chainSelect">${chainOptions}</select>
        </div>
        <div>
          <label for="txInput">Transaction Hash (0x...)</label>
          <input id="txInput" placeholder="0x..." />
        </div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:12px;">
        <button id="verifyTxBtn" type="button">Verify On-Chain &amp; Download ZIP</button>
        <a href="${esc(PAYPAL_URL)}" class="btn btn-ghost" target="_blank" rel="noopener">Pay $19 via PayPal</a>
        <a href="/api/sample-kit" class="btn btn-ghost">Download Free Sample ZIP</a>
        <a href="https://psyverse.fun/pay?sku=sovereign-ai&amp;src=stageguard-x402#arsenal" class="btn btn-ghost" target="_blank" rel="noopener">All-107-Kit Bundle ($59)</a>
      </div>
      <pre id="txOut" style="margin-top:14px;">Awaiting txHash verification... or download the free 2-file sample kit above.</pre>
    </section>

    <section class="card">
      <h2>Developer Guides &amp; Benchmarks</h2>
      <ul>
        ${STAGEGUARD_GUIDES.map((g) => `<li><a href="/guides/${esc(g.slug)}">${esc(g.title)}</a> — ${esc(g.description)}</li>`).join("\n        ")}
      </ul>
    </section>

    <script>
      document.getElementById("runBtn").addEventListener("click", async () => {
        const val = document.getElementById("scenarioSelect").value;
        const [mode, scenario] = val.split(":");
        const payloadText = document.getElementById("payloadInput").value.trim();
        const tenantSalt = document.getElementById("saltInput").value.trim();
        const out = document.getElementById("outBox");
        out.textContent = "Running deterministic StageGuard engine...";
        document.getElementById("reportLink").href = "/report?scenario=" + encodeURIComponent(scenario);
        const res = await fetch("/api/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode, scenario, tenantSalt, payloadText: payloadText || undefined })
        });
        out.textContent = JSON.stringify(await res.json(), null, 2);
      });

      document.getElementById("verifyTxBtn").addEventListener("click", async () => {
        const chain = document.getElementById("chainSelect").value;
        const txHash = document.getElementById("txInput").value.trim();
        const out = document.getElementById("txOut");
        out.textContent = "Checking on-chain ERC-20 Transfer receipt...";
        const res = await fetch("/api/verify-tx", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chain, txHash })
        });
        const data = await res.json();
        out.textContent = JSON.stringify(data, null, 2);
        if (data.ok && data.downloadUrl) window.location.href = data.downloadUrl;
      });
    </script>
  `;

  return layoutHtml({
    title: "StageGuard x402 — Stop Testing Environment Exfiltration & Staging PII Leaks",
    description:
      "Stop $18,000+ testing & staging exfiltrations: 10-rule leak firewall, referential-safe HMAC SQL/JSON anonymizer & CI gate via x402 ($0.002 Base USDC) & MCP.",
    canonicalUrl: `${CANONICAL_URL}/`,
    extraHead: `<script type="application/ld+json">${websiteJsonLd}</script>`,
    bodyHtml,
  });
}

export function renderGuidePage(guide) {
  const canonical = `${CANONICAL_URL}/guides/${guide.slug}`;
  const fullFaqs = [
    ...guide.faqs,
    {
      q: "How much does StageGuard x402 cost per API call vs self-hosting?",
      a: "Interactive previews, blast-radius math, and offline CLI scans (--scan-dir . or --audit --sample) are free. Hosted x402 routes cost $0.002-$0.003 Base USDC, or buy the 8-file MIT kit once for $19.",
    },
    {
      q: "Does StageGuard store uploaded SQL dumps or customer PII?",
      a: "Never. Every 10-rule audit and HMAC-SHA256 anonymization pass runs statelessly in memory with zero persistence.",
    },
    {
      q: "How do Claude Code, Cursor, or OpenClaw connect to StageGuard?",
      a: "Connect remote MCP clients to https://stageguard.psyverse.fun/mcp (Streamable HTTP) or run npx -y github:gewenbo01-debug/stageguard-x402 --stdio locally.",
    },
  ];
  const faqJsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: fullFaqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  });
  const appJsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: guide.title,
    applicationCategory: "SecurityApplication",
    operatingSystem: "Cross-platform",
    url: canonical,
    offers: { "@type": "Offer", price: "0.002", priceCurrency: "USD" },
  });

  const rowsHtml = guide.rows
    .map((r) => `<tr><td><strong>${esc(r[0])}</strong></td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`)
    .join("\n          ");

  const bodyHtml = `
    <article class="card">
      <div class="pill">StageGuard Guide</div>
      <div class="pill">Staging Exfiltration Defense</div>
      <h1>${esc(guide.title)}</h1>
      <p>${esc(guide.summary)}</p>
      <h2>Comparison vs ${esc(guide.competitor)}</h2>
      <table>
        <thead>
          <tr><th>Dimension</th><th>StageGuard x402 ($19 MIT / $0.002/call)</th><th>${esc(guide.competitor)}</th></tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
      <h2>Honest Trade-Off &amp; Decision Rule</h2>
      <p>${esc(guide.competitorRule)}</p>
      <h2>Common Staging &amp; Test Environment Leaks Caught Automatically</h2>
      <ul>
        ${guide.pitfalls.map((p) => `<li>${esc(p)}</li>`).join("\n        ")}
      </ul>
      <h2>Interactive Staging Leak &amp; Anonymizer Probe</h2>
      <form id="guideForm" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:12px;">
        <div>
          <label for="gMode">Mode</label>
          <select id="gMode">
            <option value="audit">10-Rule Staging Exfiltration Audit</option>
            <option value="sanitize">Referential-Safe HMAC Anonymizer</option>
            <option value="ci-gate">Preview PR &amp; HAR Trace CI Gate</option>
            <option value="risk">Blast-Radius &amp; DSPM Savings Calculator</option>
          </select>
        </div>
        <div>
          <label for="gRecords">Staging Records Count</label>
          <select id="gRecords">
            <option value="10000">10,000 staging rows</option>
            <option value="25000" selected>25,000 staging rows</option>
            <option value="100000">100,000 staging rows</option>
          </select>
        </div>
        <div style="display:flex;align-items:end;">
          <button type="submit">Run StageGuard Probe</button>
        </div>
      </form>
      <pre id="gOut">Submit the form above to audit staging leaks, run the referential HMAC anonymizer, or compute incident blast radius...</pre>
      <h2>Frequently Asked Questions</h2>
      ${fullFaqs.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("\n      ")}
      <div style="margin-top:20px;display:flex;flex-wrap:wrap;gap:12px;">
        <a href="/#tester" class="btn">Test StageGuard Free →</a>
        <a href="${esc(HUB_URL)}?tier=starter#bundle-checkout" class="btn btn-ghost" target="_blank" rel="noopener">$9 Top-5 Starter Pack</a>
        <a href="https://psyverse.fun/pay?sku=sovereign-ai&amp;src=stageguard-guide#arsenal" class="btn btn-ghost" target="_blank" rel="noopener">All 107 Kits ($59)</a>
      </div>
    </article>
    <script type="application/ld+json">${appJsonLd}</script>
    <script type="application/ld+json">${faqJsonLd}</script>
    <script>
      document.getElementById("guideForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const out = document.getElementById("gOut");
        const mode = document.getElementById("gMode").value;
        const piiRecords = Number(document.getElementById("gRecords").value || 25000);
        out.textContent = "Running StageGuard probe...";
        try {
          const res = await fetch("/api/preview", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mode, piiRecords, scenario: "exposed_staging_dump" }),
          });
          out.textContent = JSON.stringify(await res.json(), null, 2);
        } catch (err) {
          out.textContent = "Error: " + err.message;
        }
      });
    </script>
  `;

  return layoutHtml({
    title: `${guide.title} | StageGuard x402`,
    description: guide.description,
    canonicalUrl: canonical,
    bodyHtml,
  });
}

export function renderReportPage(scenario = "exposed_staging_dump", audit) {
  const badgeUrl = `${CANONICAL_URL}/badge.svg?scenario=${encodeURIComponent(scenario)}`;
  const bodyHtml = `
    <section class="card">
      <div class="pill">Shareable Staging Leak Report</div>
      <div class="pill">Verdict: ${esc(audit.verdict)}</div>
      <h1>StageGuard Readiness Score: ${esc(audit.readinessScore)}/100</h1>
      <p>Scenario: <code>${esc(scenario)}</code> · Critical: ${esc(audit.criticalCount)} · Findings: ${esc(audit.findingsCount)}</p>
      <p><img src="${esc(badgeUrl)}" alt="StageGuard Score Badge" /></p>
      <pre>${esc(JSON.stringify(audit, null, 2))}</pre>
      <div style="margin-top:16px;display:flex;flex-wrap:wrap;gap:12px;">
        <a href="/#tester" class="btn">Run Your Own Audit</a>
        <a href="/#kit" class="btn btn-ghost">Download $19 MIT Kit</a>
      </div>
    </section>
  `;
  return layoutHtml({
    title: `StageGuard Report (${audit.verdict} ${audit.readinessScore}/100) | StageGuard x402`,
    description: `Deterministic 10-rule staging exfiltration & PII audit report for ${scenario}: ${audit.verdict} (${audit.readinessScore}/100).`,
    canonicalUrl: `${CANONICAL_URL}/report?scenario=${encodeURIComponent(scenario)}`,
    bodyHtml,
  });
}

export function renderBadgeSvg(audit) {
  const label = "StageGuard";
  const value = `${audit.verdict} ${audit.readinessScore}/100`;
  const color = audit.readinessScore >= 85 ? "#10b981" : audit.readinessScore >= 50 ? "#f59e0b" : "#ef4444";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="194" height="24" role="img" aria-label="${esc(label)}: ${esc(value)}">
  <rect width="82" height="24" rx="4" fill="#0d131a"/>
  <rect x="78" width="116" height="24" rx="4" fill="${color}"/>
  <text x="41" y="16" fill="#f8fafc" font-family="ui-sans-serif,system-ui,sans-serif" font-size="11" font-weight="700" text-anchor="middle">${esc(label)}</text>
  <text x="136" y="16" fill="#031f16" font-family="ui-sans-serif,system-ui,sans-serif" font-size="11" font-weight="800" text-anchor="middle">${esc(value)}</text>
</svg>`;
}
