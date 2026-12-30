# StageGuard x402 · Staging Exfiltration Firewall & Referential Anonymizer

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-gewenbo01-debug-stageguard-x402-9b976781/badge.svg)](https://www.tensorblock.co/mcp/servers/github-gewenbo01-debug-stageguard-x402-9b976781)

Zero-dependency 10-rule staging & testing environment exfiltration firewall, referential-safe HMAC-SHA256 SQL/JSON PII anonymizer, and CI/HAR leak gate.

## Links

- **Live:** [stageguard.psyverse.fun](https://stageguard.psyverse.fun)
- **MCP Endpoint:** `https://stageguard.psyverse.fun/mcp`
- **Glama Connector:** [glama.ai/mcp/connectors/io.github.gewenbo01-debug/stageguard-x402](https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/stageguard-x402)
- **GitHub:** [github.com/gewenbo01-debug/stageguard-x402](https://github.com/gewenbo01-debug/stageguard-x402)
- **Bundle ($59 All 107 Kits):** [sovereign-ai.psyverse.fun](https://sovereign-ai.psyverse.fun)

## Quickstart

```bash
# Local stdio MCP server (Claude Code / Cursor / Codex)
npx -y github:gewenbo01-debug/stageguard-x402 --stdio

# Offline CI scan across SQL dumps, HAR traces, .env.staging, and fixtures
npx -y github:gewenbo01-debug/stageguard-x402 --scan-dir .

# Sample referential-safe HMAC anonymizer
npx -y github:gewenbo01-debug/stageguard-x402 --sanitize --sample
```

## Endpoints

| Endpoint | Price | Purpose |
| :--- | :--- | :--- |
| `POST /api/stage/audit` | `$0.002` Base USDC | 10-rule staging dump, live secret, PII & `SKIP_AUTH` audit |
| `POST /api/stage/sanitize` | `$0.003` Base USDC | Referential-safe HMAC PII & secret anonymizer |
| `POST /api/stage/ci-gate` | `$0.002` Base USDC | Preview PR diff & HAR bearer JWT gate |
| `GET /api/stage/fixtures` | `$0.002` Base USDC | Calibrated staging leak & anonymizer fixtures |
| `POST /mcp` | Free sample / x402 | Streamable HTTP MCP (`2026-07-28`) |
