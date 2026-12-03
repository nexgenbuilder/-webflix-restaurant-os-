# Webflix Restaurant OS — foundation prototype

A dependency-free Node 22 prototype for a configuration-driven restaurant platform. Run with Node 22.13 or later:

```sh
npm test
npm start
```

Open http://localhost:3000. Three clearly fictional storefronts are seeded automatically. Register, create a business, add/edit menu items, and publish its storefront. SQLite persists locally under data/ (ignored by Git). Set PORT, DB_PATH, PLATFORM_HOST and SECURE_COOKIE=1 as appropriate. Do not expose this prototype to public traffic.

## Current boundaries

This is a working vertical slice, not production-ready Phase 1. It uses server-rendered HTML, CSS, Node HTTP and experimental Node SQLite because package installation was unavailable in the build environment. Production target remains TanStack Start/React/TypeScript and Supabase/Postgres with migrations and RLS. No live payments, messaging, actual DNS verification, super-admin interface, team invitations, translations, full CMS or ordering. Domain routing is tested with synthetic verified records; no external provisioning is implemented. Menu edits go live immediately when published; versioned draft snapshots are a future requirement. Local login uses scrypt, opaque sessions and CSRF tokens; rate limiting, email verification, reset, hardened production auth and security review are still necessary.

See docs/ARCHITECTURE.md and AGENTS.md.
