# Syro Claude Plugin

Official Claude plugin bundle for **[Syro](https://syro.ai)** — connects Claude to your selected Syro workspace via Syro's hosted remote MCP server (`https://api.syro.ai/api/v1/mcp`) using OAuth 2.1 with S256 PKCE.

## What This Plugin Does

- **Inspect your online business read-only:** View storefront pages, digital and physical products, Calendar Bookings availability, coupons, and orders.
- **Draft changes safely on Draft Branches:** Propose website copy, layout, and product catalog edits on an isolated Draft Branch for owner diff review before Deploy.
- **Owner-only boundaries (`human_only`):** Production Deploy, payouts, billing changes, and API key management cannot be executed via MCP and require explicit owner approval inside Syro.

## Data Sent & Privacy

- This plugin runs **no local code** on your machine.
- When you connect via OAuth 2.1, tool requests and workspace reads/drafts are sent exclusively to Syro's hosted endpoint at `https://api.syro.ai/api/v1/mcp`, scoped strictly to the single Syro Space and permission level you authorize.
- You can revoke access in 30 seconds from your Syro workspace Settings.
- **Privacy Policy:** https://syro.ai/privacy
- **Terms of Service:** https://syro.ai/terms
- **Support:** https://syro.ai/support (`support@syro.ai`)
- **Documentation:** https://syro.ai/mcp/claude
