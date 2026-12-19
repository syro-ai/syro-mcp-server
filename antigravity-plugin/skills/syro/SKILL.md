---
name: syro
description: Connect an AI agent (Manus, Claude, ChatGPT, Codex, Cursor, Devin, Antigravity) to a Syro workspace via Hosted OAuth 2.1 MCP or local stdio to inspect storefronts, digital & physical products, Calendar Bookings, orders, and coupons, and propose website or catalog edits safely on Draft Branches for owner review before Deploy.
---

# Syro MCP Skill

Use this skill whenever the user wants to inspect or draft updates to their **[Syro](https://syro.ai)** online storefront, product catalog, bookings, orders, or coupons.

## Connection Options

1. **Hosted Remote MCP (Recommended — OAuth 2.1 + S256 PKCE):**
   - Streamable HTTP URL: `https://api.syro.ai/api/v1/mcp`
   - No static API keys required; authenticate via OAuth 2.1 and select a single Syro Space with either **Read only** or **Read and change (Draft Branch)** scope.
2. **Local Stdio MCP (`@syroai/syro-mcp-server`, Node.js >= 20, zero runtime dependencies):**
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

## Safety & Owner-Control Rules

- **All storefront and catalog writes land on a Draft Branch, never live production (`Main`).** Prefer naming a clear Draft Branch (e.g., `seo-refresh` or `spring-promo`) and summarizing the diff so the business owner can review and approve Deploy inside Syro.
- **Respect read-only grants:** If the connected token is read-only, mutation calls return `scope_not_granted` — do not retry mutations; summarize proposed changes for the user instead.
- **Owner-only actions (`human_only`):** Live production deploys, payouts, API key management, team invites, and billing/plan changes are intentionally unreachable via MCP. Direct the owner to perform those inside the Syro dashboard.
- **Single-Space isolation:** Every OAuth grant or API key is scoped to one Syro Space.

## Core Workflows

1. **Read-Only Store Inspection:** List active digital/physical products, prices, Calendar Bookings availability, coupons, and recent orders without modifying state.
2. **Draft-Branch Storefront & Catalog Edit:** Draft updated copy, pricing, or catalog items on a named Draft Branch, then present the exact diff for owner review inside Syro.

## References

- MCP Setup Docs: https://syro.ai/mcp
- Support & OAuth Revocation: https://syro.ai/support (`support@syro.ai`)
- Privacy & Terms: https://syro.ai/privacy · https://syro.ai/terms
