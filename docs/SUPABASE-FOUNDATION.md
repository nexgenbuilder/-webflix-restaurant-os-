# Supabase foundation and Vercel preview

The migration is **proposed, not applied or verified against hosted Postgres**. Apply only to a fresh Restaurant OS development project. It separates private operational rows from public publication snapshots, sets explicit grants and RLS, introduces composite foreign keys, location-scoped reads, transactional onboarding and audited publishing. The migration intentionally keeps membership changes, platform roles, module entitlements, media storage and external domain verification unimplemented. All future module flags start disabled. The public snapshot presently exports the basic menu and approved location fields only; future location overrides, translated content and layout schema rendering must be added before release.

## Test before connecting live data

Use a disposable Supabase local instance or development project. Test onboarding as an authenticated user, separate users A/B, cross-tenant direct reads and writes, composite FK rejection, anonymous reads of drafts, anonymous public snapshot reads, publish/unpublish and suspended organizations. Review grants and definer functions. Verify no confidential data is copied into public menu text. Add real authenticated browser flows before enabling customers.

## Preview hosting

Run node scripts/build-preview.mjs using Node 22. The build renders only fictional storefronts from an in-memory database into dist/. The Vercel configuration serves the static output; no SQLite runtime, registration, admin or live payment routes are deployed. This is intentionally not a Supabase-backed application yet. No secrets are needed. Do not promote this preview as a production restaurant website.

## Next

Connect a dedicated development Supabase project. Apply and test the migration, then build the React/TypeScript/TanStack Start authenticated application against the public anon/publishable key and RLS. Never expose service-role keys in the client. Use secure auth callbacks and approved custom domains. Keep the current prototype as a local reference.
