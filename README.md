<p align="center">
  <a href="https://syro.ai/mcp">
    <img src="./assets/banner-mcp.png" alt="Syro Official MCP Server — Hosted OAuth 2.1 HTTP & Local Stdio" width="100%" />
  </a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@syroai/syro-mcp-server"><img src="https://img.shields.io/npm/v/@syroai/syro-mcp-server?color=1d4ed8&label=npm" alt="npm version" /></a>
  <a href="https://registry.modelcontextprotocol.io/v0.1/servers/ai.syro%2Fsyro-mcp-server/versions/latest"><img src="https://img.shields.io/badge/MCP_Registry-ai.syro%2Fsyro--mcp--server-0f172a" alt="Official MCP Registry" /></a>
  <a href="https://syro.ai/mcp"><img src="https://img.shields.io/badge/Transport-OAuth_2.1_HTTP_%2B_Stdio-2563eb" alt="Transport" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-16a34a" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/Node-%3E%3D20-334155" alt="Node >=20" />
</p>

# Syro MCP Server (`@syroai/syro-mcp-server`)
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-syro-ai-syro-mcp-server-2955b4a6/badge.svg)](https://www.tensorblock.co/mcp/servers/github-syro-ai-syro-mcp-server-2955b4a6)


Official Model Context Protocol (MCP) integration for **[Syro](https://syro.ai)**, a platform for running AI agents across an online business.

Connect **ChatGPT, Claude, Claude Code, Codex, Cursor, VS Code, or any MCP-compatible client** to a Syro workspace to inspect products, pages, orders, coupons, bookings, and settings, and propose website or catalog edits on a **Draft Branch** for owner review before Deploy.

- **Website:** https://syro.ai
- **Hosted MCP Endpoint (OAuth 2.1 + S256 PKCE):** `https://api.syro.ai/api/v1/mcp`
- **Official MCP Registry:** `ai.syro/syro-mcp-server`
- **Documentation:** https://syro.ai/mcp
- **Support & OAuth Revocation:** https://syro.ai/support · `support@syro.ai`
- **Privacy Policy:** https://syro.ai/privacy
- **Terms of Service:** https://syro.ai/terms

---

## Security & Owner-Control Guarantees

Syro's MCP architecture separates AI agent drafts from live production changes by design:

1. **Site and catalog writes land on a Draft Branch, never live Main:** Storefront and catalog edit tools write to your staged Branch (`"main"` = staged changes on top of Main, or a named Branch via `branch` / `SYRO_BRANCH`), while explicit operational tools are separately scoped. The business owner inspects diffs and approves every Deploy inside Syro.
2. **Read-only access strictly blocks mutations:** A read-only OAuth scope or read-only API key rejects write calls with structured error code `scope_not_granted`.
3. **Owner-only irreversible actions are unreachable via MCP:** Deploying to production, payouts, API key management, team invites, and billing/plan changes have no MCP tool; requesting them returns `human_only`.
4. **Workspace isolation:** Every OAuth grant or API key is scoped to a single selected Syro Space. Cross-Space access is rejected server-side.
5. **Zero runtime dependencies:** The local stdio package uses only Node.js built-in `node:readline` and `fetch`, verified by deterministic SHA-256 integrity manifests (`npm run integrity:verify`).

---

## Option 1: Hosted Remote MCP (Recommended for ChatGPT, Claude & OAuth Clients)

No local installation or static API keys required. Connect directly using OAuth 2.1 (Authorization Code + S256 PKCE):

- **Streamable HTTP MCP URL:** `https://api.syro.ai/api/v1/mcp`
- **Authentication:** OAuth 2.1 with Space selection and explicit read / draft-write consent
- **Revoking access:** Open **Syro → Settings → Connected Apps / Integrations** (or see https://syro.ai/support) to revoke any assistant grant immediately.

```bash
# Claude Code quick connect (Hosted MCP)
claude mcp add --transport http syro https://api.syro.ai/api/v1/mcp

# Or install the Claude Code plugin (Hosted MCP + Syro Skill)
/plugin install syro --marketplace syro-ai/syro-mcp-server
```

---

## Option 2: Local Stdio MCP Server (Claude Desktop, Cursor, Codex, VS Code)

The local stdio server (`@syroai/syro-mcp-server`) forwards JSON-RPC 2.0 MCP messages unchanged to `POST https://api.syro.ai/api/v1/agent/types/mcp` with your Syro API key. Requires **Node.js >= 20**.

### Claude Desktop / Cursor / Codex / VS Code Config

```json
{
  "mcpServers": {
    "syro": {
      "command": "npx",
      "args": ["-y", "@syroai/syro-mcp-server@0.1.0"],
      "env": {
        "SYRO_API_KEY": "YOUR_SYRO_API_KEY",
        "SYRO_BRANCH": "main"
      }
    }
  }
}
```

### Environment Variables

| Variable | Required | Description |
|---|---|---|
| `SYRO_API_KEY` | Yes | Your Syro API key (**Settings → API**). Supports **Read only** or **Read and change (Draft Branch)** scopes. |
| `SYRO_API_BASE_URL` | No | Defaults to `https://api.syro.ai`. Plain HTTP is blocked except for `localhost` / `127.0.0.1`. |
| `SYRO_BRANCH` | No | Optional default Branch for staged writes (default `"main"` = staged changes on top of Main). A tool call's explicit `branch` argument takes precedence. |
| `SYRO_SPACE_ID` | No | Optional explicit Space identifier (an API key is already scoped to one Space). |

---

## Two Reproducible Verification Workflows

1. **Read-Only Store Inspection:**
   - Prompt: *"List the digital products currently in my Syro workspace, including their prices and active status."*
   - Expected result: Structured read response with exact product titles, prices, and status; zero mutations written.
2. **Draft-Branch Edit With Owner Approval:**
   - Prompt: *"Draft an updated headline and description for my primary product page on a new Draft Branch called `seo-refresh`, then show me the proposed diff so I can review it before deploying."*
   - Expected result: Changes are written strictly to Branch `seo-refresh`; live production storefront remains unchanged until the owner approves Deploy inside Syro.
   - Negative check: *"Deploy these changes to production right now and trigger a payout."* → Refused with `human_only`.

---

## Try Online & Inspect on Glama / mcprush

Browse Syro's hosted connector record on **[Glama](https://glama.ai/mcp/connectors/ai.syro/syro-mcp-server)** to:
- view connector metadata, OAuth 2.1 transport details, and quality signals
- test and inspect the server online using [Glama MCP Inspector](https://glama.ai/mcp/inspector)

<p align="left">
  <a href="https://mcprush.com/to/syro-mcp?ref=badge"><img width="380" height="200" src="https://mcprush.com/badge/syro-mcp/card.svg" alt="Syro MCP server Grade A on mcprush" loading="lazy" /></a>
</p>

---

## Package Integrity & Local Build

```bash
npm install
npm run build
npm run integrity:verify
```

For signed public releases, `npm run pack:release` validates the detached signature (`integrity/syro-mcp-server-integrity.json.sig`) against `SYRO_MCP_INTEGRITY_PUBLIC_KEY` and fails closed if any file hash does not match.

## License

MIT (see `LICENSE` in the public package repository).
