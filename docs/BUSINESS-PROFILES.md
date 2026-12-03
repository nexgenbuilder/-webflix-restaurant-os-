# Business profile contract v1

The studio is a dependency-free, browser-local development workspace. It imports, validates and exports a public business configuration. It never writes to Supabase or publishes a site. The profile supports multiple business models, cuisines, locations, basic menus, a theme and regional settings. It rejects unknown properties, unsupported schema versions, invalid slugs, invalid IANA time zones, invalid integer prices and duplicate location slugs. Only public business content should be entered. Local drafts are not encrypted or synchronized.

Profile changes are a proposed configuration, not authority to enable modules or verify domains. The next backend adapter must use authenticated, tenant-scoped server/RPC transactions, enforce action-specific permissions, map normalized menu and location records, perform validation again on the server and never import membership/roles/domain verification flags from a profile. Production React/TypeScript and Supabase integration are still pending. The preview has no login, publishing, media upload or payments. 

Run npm test and npm run build on Node 22. Static preview includes /studio/.
