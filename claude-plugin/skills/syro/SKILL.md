---
name: syro
description: Connect Claude to a Syro workspace via hosted OAuth 2.1 MCP to inspect storefronts, digital and physical products, Calendar Bookings, orders, and coupons, and propose website or catalog edits safely on Draft Branches for owner review before publishing.
---

# Syro Workspace Guide

Use this skill whenever the user asks to inspect or draft updates for their Syro online storefront, product catalog, Calendar Bookings, orders, or coupons through the connected Syro remote MCP server.

## Authentication and Scope

- Connects via OAuth 2.1 with PKCE to the user's selected Syro workspace.
- Every OAuth grant is scoped to a single workspace and permission level (read-only or read-and-draft).
- Only tool parameters and requested workspace reads or Draft-Branch changes are sent to Syro.

## Safety and Owner-Control Rules

- **Stage writes on Draft Branches:** Storefront and product catalog edits belong on a named Draft Branch (for example, `seo-refresh` or `spring-promo`) rather than live production (`Main`). Summarize proposed changes clearly so the business owner can review diffs and publish inside Syro.
- **Respect read-only grants:** If a write tool returns `scope_not_granted`, do not retry mutation calls. Present the suggested changes in text for the user instead.
- **Owner-only actions (`human_only`):** Publishing live to production, Stripe payouts, billing or plan updates, team invitations, and workspace key management are restricted to the Syro dashboard. Direct the owner to complete those actions in Syro.

## Recommended Workflows

1. **Read-only store audit:** List active digital and physical products, pricing, Calendar Bookings availability, coupons, and recent orders without modifying workspace state.
2. **Draft-Branch copy or catalog update:** Propose updated storefront copy, product descriptions, or catalog items on a named Draft Branch and summarize the exact diff for owner approval inside Syro.
