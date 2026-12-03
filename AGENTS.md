# Agent rules
- Preserve tenant isolation, immutable financial history and permission checks at every boundary.
- Do not commit secrets, real customer data or local databases. Keep demo data fictional.
- Add tests for changes to pricing, membership, publishing and domain resolution.
- Prefer reusable configurations over brand-specific routes and UI.
- Record implementation limits. Do not claim external integrations are working until verified.
- Run npm test before committing; do not bypass failing checks.

- Read docs/AGENT-CONTRACT.md and docs/RELEASE-CANDIDATE.md before using profile import or release operations.

- For website composition, use docs/DESIGN-AGENT-WORKFLOW.md. Agent output must stay a draft until explicit human review; never include credentials or publish automatically.

- Advanced publication: read docs/ADVANCED-PUBLICATION.md. Never activate a release without verified source and explicit human approval.

- Use docs/PORTFOLIO-REVIEW.md for originality reviews. Manual fingerprints and attestations are review aids, not authorization to publish.
