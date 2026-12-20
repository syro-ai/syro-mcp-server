---
name: syro
description: Connect Claude to a Syro workspace via Hosted OAuth 2.1 MCP to inspect storefronts, digital & physical products, Calendar Bookings, orders, and coupons, and propose website or catalog edits safely on Draft Branches for owner review before Deploy.
---

# Syro MCP Skill

Use this skill whenever the user wants to inspect or draft updates to their **[Syro](https://syro.ai)** online storefront, product catalog, Calendar Bookings, orders, or coupons through Syro's hosted remote MCP server (`https://api.syro.ai/api/v1/mcp`).

## Authentication & Data Handling

- **Hosted Remote MCP (OAuth 2.1 + S256 PKCE):** Connects over HTTPS to `https://api.syro.ai/api/v1/mcp`. No local binaries or scripts run on the user's machine.
- **Data sent:** Only tool parameters and requested edits for the user's selected Syro Space are sent to `https://api.syro.ai/api/v1/mcp` under the granted OAuth token. Access can be revoked anytime in Syro Settings (`https://syro.ai/support`).

## Safety & Owner-Control Rules

- **Draft-Branch writes by default:** Storefront and catalog edits land on a named Draft Branch (for example `seo-refresh` or `spring-promo`) rather than live production (`Main`). Summarize the diff so the owner can review and approve Deploy inside Syro.
- **Respect read-only grants:** If the connected token is read-only, mutation calls return `scope_not_granted`. Do not retry mutations; summarize proposed changes for the user instead.
- **Owner-only actions (`human_only`):** Live production deploys, Stripe payouts, API key management, team invites, and billing or plan changes are intentionally unreachable via MCP. Direct the owner to perform those inside the Syro dashboard.
- **Single-Space isolation:** Every OAuth grant is scoped to one selected Syro Space.

## Core Workflows

1. **Read-Only Store Inspection:** List active digital and physical products, prices, Calendar Bookings availability, coupons, and recent orders without modifying state.
2. **Draft-Branch Storefront & Catalog Edit:** Draft updated copy, pricing, or catalog items on a named Draft Branch, then present the diff for owner review inside Syro.

## References

- Setup Docs: https://syro.ai/mcp/claude
- Capabilities Reference: https://syro.ai/mcp/capabilities
- Support & OAuth Revocation: https://syro.ai/support (`support@syro.ai`)
- Privacy & Terms: https://syro.ai/privacy · https://syro.ai/terms
