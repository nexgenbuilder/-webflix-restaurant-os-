# Restaurant Design MCP — Sprint 11

The local stdio server is an agent interface to the existing private design workspace. Run from a trusted local checkout using Node 22:

`npm run mcp`

For an MCP host, launch `node scripts/design-mcp.mjs` with the repository as working directory. Supply configuration through the host's protected environment, not through chat or committed files.

Required environment variables:
- WEBFLIX_ORG_ID: the assigned restaurant UUID.
- RESTAURANT_SUPABASE_PUBLISHABLE_KEY: the project's public publishable key.
- WEBFLIX_ACCESS_TOKEN: a current user session access token for an authorized owner/admin. Never use a service-role token.
- WEBFLIX_ALLOW_DRAFT_WRITES=true (optional; default off).
- WEBFLIX_ALLOW_REVIEW_REQUESTS=true (optional; requires draft writes).

Tool surface:
- design_capabilities: discover the design contract.
- restaurant_context: retrieve the selected restaurant's private catalog and locations.
- design_history: list private revisions.
- design_brief: obtain a saved revision and optionally business context.
- design_validate: validate a proposal without saving.
- design_create_draft (opt-in): create revision 1 from a complete independently composed project; brand and slug must match. Uses existing reference media only; no new asset uploads.
- design_save_draft (opt-in): validate and save a proposal against the latest saved revision.
- design_request_review (separate opt-in): submit a saved revision for human review against its existing published catalog. Does not publish.

Server defaults to read-only. Every scoped call checks current organization membership. Existing RLS and reservation/version checks remain authoritative. The configured user credential itself may have wider permissions than this local tool surface: use a dedicated authorized account with membership only in the assigned restaurant and protect the credential. No publishing, activation, billing, arbitrary database or domain tools.

The server uses the legacy MCP initialize/initialized handshake over stdio and supports protocol versions 2024-11-05 through 2025-11-25. It is not a hosted remote MCP endpoint or an OAuth integration. Hosting requires a separately designed authorization layer. No paid services or database changes are required for this local implementation. Tests use simulated backend transport; successful real login and client interoperability remain to be demonstrated using an authorized account. Do not place access tokens in logs, prompts or repository files. Restart with a renewed user access token when it expires.

Workflow: read capabilities and context, compose a first independent project (or read the latest brief), validate and save private design revisions, inspect the website in the existing composer, then request review. Human approval and actual publication are separate.
