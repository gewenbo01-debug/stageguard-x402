import { CANONICAL_URL, PRICING, SERVICE_ID, SERVICE_NAME, SERVICE_VERSION } from "./config.js";
import {
  auditStagingPayload,
  calculateStageRisk,
  evaluateCiGate,
  getSampleAudit,
  getSampleCiGate,
  getSampleSanitize,
  sanitizeStagingPayload,
  validateStageInput,
} from "./stageEngine.js";
import { buildPaymentRequiredBody, extractPaymentHeader, verifyAndSettleX402 } from "./x402.js";

const TOOL_LIST = [
  {
    name: "audit_staging_payload",
    description:
      "Deterministic 10-rule staging & test environment exfiltration firewall catching live secrets, non-local DB URIs, unmasked customer PII, prod S3/webhooks, HAR JWTs, NODE_ENV=production drift, and SKIP_AUTH bypasses.",
    annotations: {
      title: "10-Rule Staging Exfiltration Audit",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        payloadText: { type: "string", maxLength: 524288, description: "SQL dump, staging config, HAR trace, or fixture snippet to audit" },
        environment: { type: "string", description: "Target environment label (staging, preview-pr, test)" },
        piiRecords: { type: "number", minimum: 1, description: "Approximate row count for breach blast-radius estimate" },
        sample: { type: "boolean", description: "Return calibrated staging leak audit sample" },
      },
    },
  },
  {
    name: "sanitize_staging_payload",
    description:
      "Deterministically anonymize customer emails onto @staging.invalid using keyed HMAC-SHA256 (preserving foreign-key joins), mask live API/DB credentials and JWTs, and rewrite prod webhooks to staging sinks.",
    annotations: {
      title: "Referential-Safe Staging Anonymizer",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        payloadText: { type: "string", maxLength: 524288, description: "Raw SQL seed, JSON fixture, or HAR trace text to sanitize" },
        tenantSalt: { type: "string", description: "Per-refresh HMAC salt so joins stay consistent inside one snapshot" },
        records: { type: "array", description: "Optional array of fixture records to serialize and sanitize" },
        sample: { type: "boolean", description: "Return calibrated sanitization sample" },
      },
    },
  },
  {
    name: "evaluate_staging_ci_gate",
    description:
      "Evaluate a preview PR diff, HAR recording, or staging config against pass/fail CI exit policies, or calculate annual DSPM savings vs self-hosted StageGuard.",
    annotations: {
      title: "Staging PR & HAR CI Gate",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        payloadText: { type: "string", maxLength: 524288, description: "PR diff, .har trace, or CI artifact snippet" },
        environment: { type: "string", description: "Preview or staging environment label" },
        failOnHigh: { type: "boolean", description: "Fail PR on HIGH findings in addition to CRITICAL" },
        piiRecords: { type: "number", minimum: 100, description: "Staging PII record count for standalone risk calculation" },
        monthlySaasSeatSpend: { type: "number", minimum: 0, description: "Current monthly DSPM SaaS spend for ROI math" },
        sample: { type: "boolean", description: "Return calibrated CI gate sample" },
      },
    },
  },
  {
    name: "get_stageguard_health",
    description: "Check StageGuard x402 service health, Base USDC treasury address & staging firewall status.",
    annotations: {
      title: "StageGuard Service Health",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {},
    },
  },
];

export const MCP_TOOLS = TOOL_LIST;

function jsonRpcResult(id, result) {
  return { jsonrpc: "2.0", id: id ?? null, result };
}

function jsonRpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

async function runWithOptionalX402({ headers, baseUrl, pathname, amountAtomic, description, runner }) {
  const paymentPayload = extractPaymentHeader(headers);
  if (paymentPayload) {
    const resourceUrl = `${baseUrl}${pathname}`;
    const settled = await verifyAndSettleX402({ paymentPayload, amountAtomic, resourceUrl, description });
    if (!settled.ok) {
      return {
        isError: true,
        content: [{ type: "text", text: JSON.stringify(buildPaymentRequiredBody({ amountAtomic, resourceUrl, description })) }],
      };
    }
  }
  const output = await runner();
  return {
    content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
  };
}

const SUPPORTED_PROTOCOL_VERSIONS = ["2026-07-28", "2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const SERVER_INSTRUCTIONS =
  "Use get_stageguard_health, audit_staging_payload, sanitize_staging_payload, and evaluate_staging_ci_gate to block staging environment exfiltration and anonymize prod seeds safely. Free sample inputs work anonymously; paid x402 headers settle via Base USDC.";

export async function handleMcpRequest(rpc, { baseUrl = CANONICAL_URL, headers = {} } = {}) {
  if (!rpc || typeof rpc !== "object") {
    return jsonRpcError(null, -32600, "Invalid JSON-RPC request");
  }

  const { id, method, params } = rpc;

  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return null;
  }

  if (method === "initialize") {
    const requested = typeof params?.protocolVersion === "string" ? params.protocolVersion.trim() : "";
    const negotiated = SUPPORTED_PROTOCOL_VERSIONS.includes(requested) ? requested : SUPPORTED_PROTOCOL_VERSIONS[0];
    return jsonRpcResult(id, {
      protocolVersion: negotiated,
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: SERVICE_ID, title: SERVICE_NAME, version: SERVICE_VERSION },
      instructions: SERVER_INSTRUCTIONS,
    });
  }

  if (method === "ping") {
    return jsonRpcResult(id, {});
  }

  if (method === "tools/list") {
    return jsonRpcResult(id, { tools: TOOL_LIST });
  }

  if (method === "tools/call") {
    const toolName = params?.name;
    const args = params?.arguments || {};

    if (toolName === "get_stageguard_health") {
      return jsonRpcResult(id, {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              { ok: true, service: SERVICE_NAME, version: SERVICE_VERSION, canonicalUrl: CANONICAL_URL, pricing: PRICING },
              null,
              2
            ),
          },
        ],
      });
    }

    if (toolName === "audit_staging_payload") {
      const err = validateStageInput(args);
      if (err) return jsonRpcResult(id, { isError: true, content: [{ type: "text", text: err }] });
      const res = await runWithOptionalX402({
        headers,
        baseUrl,
        pathname: "/api/stage/audit",
        amountAtomic: PRICING.auditAtomic,
        description: "10-Rule Staging Exfiltration Audit ($0.002 Base USDC)",
        runner: async () =>
          args.payloadText ? auditStagingPayload(args) : getSampleAudit("exposed_staging_dump"),
      });
      return jsonRpcResult(id, res);
    }

    if (toolName === "sanitize_staging_payload") {
      const err = validateStageInput(args);
      if (err) return jsonRpcResult(id, { isError: true, content: [{ type: "text", text: err }] });
      const res = await runWithOptionalX402({
        headers,
        baseUrl,
        pathname: "/api/stage/sanitize",
        amountAtomic: PRICING.sanitizeAtomic,
        description: "Referential-Safe Staging Anonymizer ($0.003 Base USDC)",
        runner: async () =>
          args.payloadText || (Array.isArray(args.records) && args.records.length > 0)
            ? sanitizeStagingPayload(args)
            : getSampleSanitize(),
      });
      return jsonRpcResult(id, res);
    }

    if (toolName === "evaluate_staging_ci_gate") {
      const err = validateStageInput(args);
      if (err) return jsonRpcResult(id, { isError: true, content: [{ type: "text", text: err }] });
      const res = await runWithOptionalX402({
        headers,
        baseUrl,
        pathname: "/api/stage/ci-gate",
        amountAtomic: PRICING.ciGateAtomic,
        description: "Staging Preview & HAR CI Gate ($0.002 Base USDC)",
        runner: async () => {
          if (args.piiRecords && !args.payloadText) return calculateStageRisk(args);
          if (args.payloadText) return evaluateCiGate(args);
          return getSampleCiGate();
        },
      });
      return jsonRpcResult(id, res);
    }

    return jsonRpcError(id, -32601, `Unknown tool: ${toolName}`);
  }

  return jsonRpcError(id, -32601, `Method not found: ${method}`);
}
