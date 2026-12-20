# Syro for Claude

Official Claude plugin for [Syro](https://syro.ai). Connects Claude to your selected Syro workspace through Syro's hosted remote MCP service using OAuth 2.1 with PKCE.

## Capabilities

- **Read-only workspace inspection:** View storefront pages, digital and physical products, Calendar Bookings availability, coupons, and orders.
- **Draft-Branch editing:** Propose website copy, layout, and product catalog updates on an isolated Draft Branch so you can review diffs before publishing live.
- **Owner-controlled boundaries:** Publishing to production, payouts, billing changes, and workspace key management require explicit owner action inside the Syro dashboard.

## Data Handling and Privacy

- Everything is served over HTTPS through Syro's hosted connector, with no local software needed on your device.
- Only tool inputs and requested reads or Draft-Branch edits for the single Syro workspace you authorize are sent to Syro under your OAuth grant.
- Access can be revoked anytime from your Syro workspace settings.

## Resources

- [Claude Documentation](https://syro.ai/mcp/claude)
- [Support](https://syro.ai/support)
- [Privacy Policy](https://syro.ai/privacy)
- [Terms of Service](https://syro.ai/terms)
