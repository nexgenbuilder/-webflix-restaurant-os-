# Architecture and migration roadmap

## Current prototype
- HTTP server renders public storefronts and administrative forms, checks sessions, CSRF and owner membership before writes. Unknown domains fail closed.
- SQLite entities: users, sessions, organizations, members, locations, menus, products, menu_entries, domains. Menu association uses composite foreign keys to prevent cross-tenant placement. Business creation, ownership, menu and first location are one transaction.
- Configuration separates cuisine, operating model, theme, currency and module presets. Settings inheritance and minor-unit price parsing are independently tested. Three distinct CSS compositions use the same renderer.
- Custom domain lookup requires a verified record and a published organization. Verification is not implemented; never manually mark a real domain verified without ownership validation.

## Production Phase 1
1. Port typed domain logic and tests to TypeScript, TanStack Start and Supabase; implement migrations, RLS, storage isolation, action-specific permissions, email verification and invites.
2. Support multiple operational models, normalized menu categories and location price/availability overrides; versioned settings and website configurations, drafts and publication snapshots.
3. Add organization admin, platform super admin, role-scoped navigation, i18n and media management; build genuine layouts with approved imagery.
4. Secure domain verification, auth redirect allowlists, provider provisioning adapters and domain-aware caching. Configure actual hosting and certificates separately.
5. Test direct API cross-tenant access, audit logs, auth, accessibility, mobile layouts, release migrations and publishing. Only then launch real clients.

## Later phases
Design Studio, agent-ready import/export, modifier rules, checkout, order management, KDS, POS, reservations, rewards, inventory and AI tools. Never present placeholders as implemented modules.
