# Syro MCP Server

Local stdio MCP server for Syro: the same tools as the hosted MCP (ChatGPT / Claude connectors) and the public API, generated on the Syro server from the Syro type definitions (products, pages, coupons, orders, settings, ...).

## How it works (11-09)

This process holds no tool list and no business logic. Every JSON-RPC message from your MCP client (`initialize`, `tools/list`, `tools/call`, ...) is forwarded unchanged to the Syro API's MCP endpoint (`POST /api/v1/agent/types/mcp`) with your own API key, and the answer is written back. Tool arguments reach Syro exactly as the client sent them.

- **Writes land on a Branch**, never on Main: `"main"` (the default) is your own Changes on top of Main; or a named Branch. The owner reviews and commits in Syro. Every Branch-backed tool takes an optional `branch` argument.
- **Read-only keys read.** A key made with "Read only" access refuses changes with `scope_not_granted`.
- **Owner-only actions** (publish, payouts, API keys, invites, plan changes, ...) have no tool; asking for one by name is refused with `human_only`.
- Errors come back as `{ field, problem, fix }`, with the product's own error code.

## Configuration

```json
{
  "mcpServers": {
    "syro": {
      "command": "node",
      "args": ["/absolute/path/to/SyroShop/mcp/syro-mcp-server/dist/server.js"],
      "env": {
        "SYRO_API_BASE_URL": "https://api.syro.ai",
        "SYRO_API_KEY": "YOUR_SYRO_API_KEY",
        "SYRO_BRANCH": "main"
      }
    }
  }
}
```

| Variable | |
|---|---|
| `SYRO_API_KEY` | Required. Your Syro API key (Settings -> API). The only secret this server uses. |
| `SYRO_API_BASE_URL` | Default `https://api.syro.ai`. HTTP only for localhost / 127.0.0.1. |
| `SYRO_BRANCH` | Optional default Branch for changes (default `main` = your own Changes). A call's own `branch` wins. |
| `SYRO_SPACE_ID` | Optional; a key already works in one business. |

With Node >= 22.18 the server also runs without a build: `node src/server.ts`.

No runtime dependencies: the server is Node's own `readline` + `fetch`.

## Local Development

```bash
npm install
npm run build
SYRO_API_BASE_URL=http://127.0.0.1:8888 SYRO_API_KEY=... npm start
```

The local server uses stdio transport. Hosted remote MCP over Streamable HTTP is a separate deployment target and must use OAuth/OIDC protected-resource validation rather than static local API keys.

Hosted API-backed resources require the deployment to map a trusted OAuth/OIDC claim to a Syro user id, for example `SYRO_MCP_OIDC_USER_ID_CLAIM=sub` when the issuer's subject is the Syro user id. Optional `SYRO_MCP_OIDC_PROJECT_IDS_CLAIM`, `SYRO_MCP_OIDC_BRAND_IDS_CLAIM`, and `SYRO_MCP_OIDC_COMMUNITY_IDS_CLAIM` claims narrow resource reads. Token scopes are still enforced by the Syro resource readers.

## Package Integrity

Release candidates use deterministic SHA-256 checksums over the local MCP package source and install docs:

```bash
npm run integrity:write
npm run integrity:verify
```

`integrity/syro-mcp-server-integrity.json` records every checked package file and a tree hash. `npm run prepack` removes stale `dist/`, rebuilds the executable package output from the checked source, and verifies the manifest before packing. For public release, create a detached base64 signature at `integrity/syro-mcp-server-integrity.json.sig`, set `SYRO_MCP_INTEGRITY_PUBLIC_KEY` to the PEM public key, and run `npm run pack:release`; the release path uses `npm run integrity:verify:release` and fails closed unless the detached signature validates. Direct verifier calls can also enforce the same release rule with `SYRO_MCP_INTEGRITY_REQUIRE_SIGNATURE=true`. Signing keys must stay outside the repository and MCP client environment.

The integrity scripts print only file counts, tree hashes, and verification status. They do not read or log `SYRO_API_KEY`.

Dependency-free local API smoke:

```bash
SYRO_API_BASE_URL=http://127.0.0.1:8888 SYRO_API_KEY=... npm run smoke:local-api
```
