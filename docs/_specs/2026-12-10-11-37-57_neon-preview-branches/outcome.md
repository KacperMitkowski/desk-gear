# Outcome: Neon preview branches per PR: Prisma CLI URL, preview-aware env validation, docs

Issue: #56

## Tasks

- T1 - Prisma CLI falls back to DATABASE_URL_UNPOOLED: coder
- T2 - Env validation accepts optional DATABASE_URL_UNPOOLED: done
- T3 - AUTH_URL falls back to the branch URL in Vercel preview: todo
- T4 - Resend pair is optional in Vercel preview: todo
- T5 - Preview logs the reset link and sends no email: todo
- T6 - README: preview deployments with a Neon branch per PR: done cf0d937
- T7 - ARCHITECTURE: Neon-Managed previews, env vars, Phase 2 list: coder

## Notes

### T6

- decision | Position of the new section "Preview deployments (Neon branch per PR)" | Added at the end of README.md as an H2, after "Vercel Speed Insights", with its own H3 subsections (setup, how it works); the production sections are untouched.
- decision | Preview env vars table cell for DATABASE_URL and DATABASE_URL_UNPOOLED | Kept as one row, marked "do not set by hand, injected by the Neon-Managed integration"; DIRECT_DATABASE_URL is noted as not needed on preview (D3).
- decision | Trade-off sentence wording under "Pipeline buildu" (R15, D7) | Says production keeps migrate inside the build, the risk is accepted for Phase 0 / Hobby tier, and migrations are first run on each PR's Neon preview branch before reaching main; the old "faza 2" promise is removed.
