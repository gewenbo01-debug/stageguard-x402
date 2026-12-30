import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CANONICAL_URL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
  STAGEGUARD_GUIDES,
} from "./config.js";
import { buildLlmsTxt, buildMcpManifest, buildOpenApiSpec, buildX402Catalog } from "./discovery.js";
import {
  auditStagingPayload,
  calculateStageRisk,
  evaluateCiGate,
  generateStageFixtures,
  getSampleAudit,
  getSampleCiGate,
  getSampleSanitize,
  sanitizeStagingPayload,
  validateStageInput,
} from "./stageEngine.js";
import { MCP_TOOLS, handleMcpRequest } from "./mcp.js";
import { renderBadgeSvg, renderGuidePage, renderHomePage, renderReportPage } from "./pages.js";
import {
  buildSampleZipBuffer,
  buildZipBuffer,
  getKitManifest,
  verifyKitToken,
  verifyOnChainStablecoinOrder,
} from "./txVerifier.js";
import {
  buildCompactPaymentHeader,
  buildPaymentRequiredBody,
  encodeBase64Json,
  extractPaymentHeader,
  verifyAndSettleX402,
} from "./x402.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "..", "public");

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, PAYMENT-SIGNATURE, X-PAYMENT, Authorization",
    "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
    ...extra,
  };
}

function sendRaw(req, res, statusCode, body, headers = {}) {
  res.writeHead(statusCode, corsHeaders(headers));
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  res.end(body);
}

function sendJson(req, res, statusCode, data, extraHeaders = {}) {
  sendRaw(req, res, statusCode, JSON.stringify(data, null, 2), {
    "Content-Type": "application/json; charset=utf-8",
    ...extraHeaders,
  });
}

function sendHtml(req, res, statusCode, html) {
  sendRaw(req, res, statusCode, html, {
    "Content-Type": "text/html; charset=utf-8",
  });
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function getBaseUrl(req) {
  const host = req.headers["x-forwarded-host"] || req.headers.host || "";
  if (host.includes("stageguard.psyverse.fun")) return CANONICAL_URL;
  if (!host) return CANONICAL_URL;
  const proto =
    req.headers["x-forwarded-proto"] ||
    (host.startsWith("127.0.0.1") || host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

async function handlePaidX402Route({
  req,
  res,
  baseUrl,
  amountAtomic,
  description,
  bazaarMeta,
  validateInput,
  runner,
}) {
  const resourceUrl = `${baseUrl}${new URL(req.url, baseUrl).pathname}`;
  const paymentPayload = extractPaymentHeader(req.headers);

  if (!paymentPayload) {
    const body = buildPaymentRequiredBody({ amountAtomic, resourceUrl, description, bazaarMeta });
    const encoded = encodeBase64Json(body);
    return sendJson(req, res, 402, body, {
      "PAYMENT-REQUIRED":
        encoded.length <= 8192 ? encoded : buildCompactPaymentHeader({ amountAtomic, resourceUrl, description }),
    });
  }

  const inputError = validateInput ? validateInput() : null;
  if (inputError) return sendJson(req, res, 400, { error: inputError });

  let settled;
  try {
    settled = await verifyAndSettleX402({ paymentPayload, amountAtomic, resourceUrl, description });
  } catch (err) {
    return sendJson(req, res, 400, { error: err?.message || "Invalid payment payload" });
  }

  if (!settled.ok) {
    const body = {
      ...buildPaymentRequiredBody({ amountAtomic, resourceUrl, description, bazaarMeta }),
      verificationFailedReason: settled.reason,
    };
    const encoded = encodeBase64Json(body);
    return sendJson(req, res, 402, body, {
      "PAYMENT-REQUIRED":
        encoded.length <= 8192 ? encoded : buildCompactPaymentHeader({ amountAtomic, resourceUrl, description }),
    });
  }

  const result = await runner();
  const receiptHeader = encodeBase64Json({
    success: true,
    payer: settled.payer,
    settlement: settled.settlement,
  });
  return sendJson(req, res, 200, { ...result, paymentSettled: true, payer: settled.payer }, {
    "PAYMENT-RESPONSE": receiptHeader,
    "X-PAYMENT-RESPONSE": receiptHeader,
  });
}

function servePublicAsset(req, res, filename, contentType) {
  const filePath = path.join(PUBLIC_DIR, filename);
  if (!fs.existsSync(filePath)) return false;
  const buf = fs.readFileSync(filePath);
  sendRaw(req, res, 200, buf, {
    "Content-Type": contentType,
    "Cache-Control": "public, max-age=3600",
  });
  return true;
}

export async function routeRequest(req, res) {
  try {
    if (req.method === "OPTIONS") {
      res.writeHead(204, corsHeaders());
      res.end();
      return;
    }

    const baseUrl = getBaseUrl(req);
    const parsedUrl = new URL(req.url || "/", baseUrl);
    const pathname = parsedUrl.pathname;

    if (pathname === "/" && (req.method === "GET" || req.method === "HEAD")) {
      return sendHtml(req, res, 200, renderHomePage());
    }
    if (pathname === "/icon.svg" && (req.method === "GET" || req.method === "HEAD")) {
      if (servePublicAsset(req, res, "icon.svg", "image/svg+xml")) return;
    }
    if (pathname === "/og.png" && (req.method === "GET" || req.method === "HEAD")) {
      if (servePublicAsset(req, res, "og.png", "image/png")) return;
    }
    if (pathname === "/robots.txt" && (req.method === "GET" || req.method === "HEAD")) {
      return sendRaw(req, res, 200, `User-agent: *\nAllow: /\nSitemap: ${CANONICAL_URL}/sitemap.xml\n`, {
        "Content-Type": "text/plain; charset=utf-8",
      });
    }
    if (pathname === "/sitemap.xml" && (req.method === "GET" || req.method === "HEAD")) {
      const urls = [`${CANONICAL_URL}/`, ...STAGEGUARD_GUIDES.map((g) => `${CANONICAL_URL}/guides/${g.slug}`)];
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
        .map((u) => `  <url><loc>${u}</loc></url>`)
        .join("\n")}\n</urlset>`;
      return sendRaw(req, res, 200, xml, { "Content-Type": "application/xml; charset=utf-8" });
    }
    if (pathname === "/llms.txt" && (req.method === "GET" || req.method === "HEAD")) {
      return sendRaw(req, res, 200, buildLlmsTxt(baseUrl), { "Content-Type": "text/plain; charset=utf-8" });
    }
    if (pathname === "/openapi.json" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, buildOpenApiSpec(baseUrl));
    }
    if ((pathname === "/.well-known/x402" || pathname === "/.well-known/x402.json") && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, buildX402Catalog(baseUrl));
    }
    if ((pathname === "/.well-known/mcp.json" || pathname === "/.well-known/mcp") && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, buildMcpManifest(baseUrl));
    }

    if (pathname.startsWith("/guides/") && (req.method === "GET" || req.method === "HEAD")) {
      const slug = pathname.replace("/guides/", "").replace(/\/+$/, "");
      const guide = STAGEGUARD_GUIDES.find((g) => g.slug === slug);
      if (guide) return sendHtml(req, res, 200, renderGuidePage(guide));
    }

    if (pathname === "/report" && (req.method === "GET" || req.method === "HEAD")) {
      const scenario = parsedUrl.searchParams.get("scenario") || "exposed_staging_dump";
      return sendHtml(req, res, 200, renderReportPage(scenario, getSampleAudit(scenario)));
    }
    if (pathname === "/badge.svg" && (req.method === "GET" || req.method === "HEAD")) {
      const scenario = parsedUrl.searchParams.get("scenario") || "clean_staging_fixture";
      return sendRaw(req, res, 200, renderBadgeSvg(getSampleAudit(scenario)), {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=300",
      });
    }

    if (pathname === "/api/health" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, {
        ok: true,
        service: SERVICE_NAME,
        serviceId: SERVICE_ID,
        version: SERVICE_VERSION,
        canonicalUrl: CANONICAL_URL,
        payTo: PAY_TO_ADDRESS,
        network: "eip155:8453",
        pricing: PRICING,
        mcpTools: MCP_TOOLS.length,
        kit: getKitManifest(),
      });
    }
    if (pathname === "/api/kit-manifest" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, getKitManifest());
    }
    if (pathname === "/api/sample/audit" && (req.method === "GET" || req.method === "HEAD")) {
      const scenario = parsedUrl.searchParams.get("scenario") || "exposed_staging_dump";
      return sendJson(req, res, 200, getSampleAudit(scenario));
    }
    if (pathname === "/api/sample/sanitize" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, getSampleSanitize());
    }
    if (pathname === "/api/sample/ci-gate" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, getSampleCiGate());
    }
    if (pathname === "/api/sample/risk" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, calculateStageRisk({
        piiRecords: Number(parsedUrl.searchParams.get("piiRecords") || 25000),
        liveKeysCount: Number(parsedUrl.searchParams.get("liveKeysCount") || 3),
        publicPreviewEndpoints: Number(parsedUrl.searchParams.get("publicPreviewEndpoints") || 4),
      }));
    }
    if (pathname === "/api/sample-kit" && (req.method === "GET" || req.method === "HEAD")) {
      const buf = buildSampleZipBuffer();
      return sendRaw(req, res, 200, buf, {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="stageguard-sample-kit.zip"',
      });
    }

    if (pathname === "/api/preview" && req.method === "POST") {
      const body = await readJsonBody(req);
      const mode = body.mode || "audit";
      if (mode === "sanitize") {
        const err = validateStageInput(body);
        if (err) return sendJson(req, res, 400, { error: err });
        if (body.payloadText || (Array.isArray(body.records) && body.records.length > 0)) {
          return sendJson(req, res, 200, sanitizeStagingPayload(body));
        }
        return sendJson(req, res, 200, getSampleSanitize());
      }
      if (mode === "ci-gate") {
        const err = validateStageInput(body);
        if (err) return sendJson(req, res, 400, { error: err });
        if (body.payloadText) return sendJson(req, res, 200, evaluateCiGate(body));
        return sendJson(req, res, 200, getSampleCiGate());
      }
      if (mode === "risk") return sendJson(req, res, 200, calculateStageRisk(body));
      const err = validateStageInput(body);
      if (err) return sendJson(req, res, 400, { error: err });
      if (body.payloadText) return sendJson(req, res, 200, auditStagingPayload(body));
      return sendJson(req, res, 200, getSampleAudit(body.scenario || "exposed_staging_dump"));
    }

    if (pathname === "/api/verify-tx" && req.method === "POST") {
      const body = await readJsonBody(req);
      const result = await verifyOnChainStablecoinOrder({ chain: body.chain, txHash: body.txHash });
      return sendJson(req, res, result.status, result);
    }

    if (pathname === "/api/download-kit" && (req.method === "GET" || req.method === "HEAD")) {
      const token = parsedUrl.searchParams.get("token") || "";
      const check = verifyKitToken(token);
      if (!check.valid) return sendJson(req, res, 403, { error: check.reason });
      const zipBuf = buildZipBuffer();
      return sendRaw(req, res, 200, zipBuf, {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="stageguard-staging-kit-v1.0.zip"',
      });
    }

    if (pathname === "/api/stage/audit" && (req.method === "POST" || req.method === "GET")) {
      const body = req.method === "POST" ? await readJsonBody(req) : {};
      const sampleAudit = getSampleAudit("exposed_staging_dump");
      return handlePaidX402Route({
        req,
        res,
        baseUrl,
        amountAtomic: PRICING.auditAtomic,
        description: "10-Rule Staging Exfiltration & PII Audit ($0.002 Base USDC)",
        bazaarMeta: {
          method: "POST",
          name: "StageGuard 10-Rule Staging Exfiltration Audit",
          bodyParams: {
            payloadText: "STRIPE_SECRET_KEY=sk_live_demo123456\nINSERT INTO users VALUES ('alice@acme.io');",
            environment: "staging",
          },
          outputExample: {
            ok: true,
            verdict: sampleAudit.verdict,
            readinessScore: sampleAudit.readinessScore,
            findingsCount: sampleAudit.findingsCount,
            estimatedIncidentExposureUsd: sampleAudit.riskProjection.estimatedIncidentExposureUsd,
          },
        },
        validateInput: () => validateStageInput(body),
        runner: async () =>
          body.payloadText
            ? auditStagingPayload(body)
            : getSampleAudit(body.scenario || "exposed_staging_dump"),
      });
    }

    if (pathname === "/api/stage/sanitize" && (req.method === "POST" || req.method === "GET")) {
      const body = req.method === "POST" ? await readJsonBody(req) : {};
      const sampleSan = getSampleSanitize();
      return handlePaidX402Route({
        req,
        res,
        baseUrl,
        amountAtomic: PRICING.sanitizeAtomic,
        description: "Referential-Safe Staging Dump & Seed Anonymizer ($0.003 Base USDC)",
        bazaarMeta: {
          method: "POST",
          name: "StageGuard Referential-Safe HMAC Anonymizer",
          bodyParams: {
            payloadText: "STRIPE_SECRET_KEY=sk_live_demo123456\nINSERT INTO users VALUES ('alice@acme.io');",
            tenantSalt: "stageguard-demo-2026",
          },
          outputExample: {
            ok: true,
            referentialIntegrityPreserved: true,
            totalRedactions: sampleSan.totalRedactions,
            postSanitizeVerdict: sampleSan.postSanitizeVerdict,
            postSanitizeScore: sampleSan.postSanitizeScore,
          },
        },
        validateInput: () => validateStageInput(body),
        runner: async () =>
          body.payloadText || (Array.isArray(body.records) && body.records.length > 0)
            ? sanitizeStagingPayload(body)
            : getSampleSanitize(),
      });
    }

    if (pathname === "/api/stage/ci-gate" && (req.method === "POST" || req.method === "GET")) {
      const body = req.method === "POST" ? await readJsonBody(req) : {};
      const sampleCi = getSampleCiGate();
      return handlePaidX402Route({
        req,
        res,
        baseUrl,
        amountAtomic: PRICING.ciGateAtomic,
        description: "Staging Preview & HAR Trace CI Gate ($0.002 Base USDC)",
        bazaarMeta: {
          method: "POST",
          name: "StageGuard Preview PR & HAR CI Gate",
          bodyParams: {
            payloadText: "SKIP_AUTH=true\nAuthorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMDEifQ.sig123456",
            environment: "preview-pr-482",
            failOnHigh: true,
          },
          outputExample: {
            ok: true,
            gateVerdict: sampleCi.gateVerdict,
            exitCode: sampleCi.exitCode,
            readinessScore: sampleCi.readinessScore,
            criticalCount: sampleCi.criticalCount,
          },
        },
        validateInput: () => validateStageInput(body),
        runner: async () => (body.payloadText ? evaluateCiGate(body) : getSampleCiGate()),
      });
    }

    if (pathname === "/api/stage/fixtures" && (req.method === "GET" || req.method === "POST")) {
      return handlePaidX402Route({
        req,
        res,
        baseUrl,
        amountAtomic: PRICING.fixturesAtomic,
        description: "Calibrated Staging Security & Anonymizer Fixtures ($0.002 Base USDC)",
        bazaarMeta: {
          method: "GET",
          name: "StageGuard Calibrated Staging Leak Fixtures",
          queryParams: { scenario: "all" },
          outputExample: {
            ok: true,
            fixturesCount: 4,
            sampleVerdict: "BLOCK",
            postSanitizeVerdict: "PASS",
          },
        },
        runner: async () => generateStageFixtures(),
      });
    }

    if (pathname === "/mcp") {
      if (req.method === "GET" || req.method === "HEAD") {
        return sendJson(req, res, 200, {
          ok: true,
          transport: "streamable-http",
          service: SERVICE_ID,
          version: SERVICE_VERSION,
          tools: MCP_TOOLS,
        });
      }
      if (req.method === "POST") {
        let rpc;
        try {
          rpc = await readJsonBody(req);
        } catch {
          return sendJson(req, res, 400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
        }
        const reply = await handleMcpRequest(rpc, { baseUrl, headers: req.headers });
        if (reply === null) {
          res.writeHead(204, corsHeaders());
          res.end();
          return;
        }
        return sendJson(req, res, 200, reply);
      }
    }

    return sendJson(req, res, 404, { error: "Not found", path: pathname });
  } catch (err) {
    return sendJson(req, res, 500, { error: err?.message || "Internal server error" });
  }
}
