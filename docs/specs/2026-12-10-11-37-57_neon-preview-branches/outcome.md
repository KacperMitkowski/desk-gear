# Outcome: Neon preview branches per PR: Prisma CLI URL, preview-aware env validation, docs

Issue: #56

## Summary

Delivered: R5 Prisma CLI URL order (T1); R6 optional `DATABASE_URL_UNPOOLED` (T2); R7-R10 `AUTH_URL` falls back to the preview branch URL, explicit value wins, required elsewhere, fails when nothing is set (T3); R11-R13 Resend pair optional in preview, still both-or-neither, required in production (T4, T5, preview logs the reset link); R14-R15 README section "Preview deployments (Neon branch per PR)" and the migrate-in-build sentence (T6); R16-R19 ARCHITECTURE §15.3, §15.4 and the §16 Phase 2 checklist (T7). R1-R4 are dashboard setup and a manual check after merge, not code.
Not delivered: none
Spec drift: none
Next: tests were not run (verdict SKIP in facts). Final review finding left standing: ARCHITECTURE.md:2600 reads `SENTRY_DSN=SENTRY_DSN=` in the §15.4 env block (duplicated key from T7). Stale claim, outside R19: ARCHITECTURE §3.4 and the §4 table and the §16 item still say the admin product list has no TanStack Table, though it uses it. Manual steps for the user: install and configure the Neon-Managed integration and GitHub settings, then check R1-R3 with a test PR.

## Tasks

- T1 - Prisma CLI falls back to DATABASE_URL_UNPOOLED: done 4568575
- T2 - Env validation accepts optional DATABASE_URL_UNPOOLED: done e11d87c
- T3 - AUTH_URL falls back to the branch URL in Vercel preview: done 7ab44b4
- T4 - Resend pair is optional in Vercel preview: done 373d685
- T5 - Preview logs the reset link and sends no email: done 931b1a2
- T6 - README: preview deployments with a Neon branch per PR: done cf0d937
- T7 - ARCHITECTURE: Neon-Managed previews, env vars, Phase 2 list: done ea26d01

## Notes

### T3

- decision | Where the preview fallback lives | resolveAuthUrl() in env.ts feeds runtimeEnv.AUTH_URL (empty AUTH_URL counts as unset); AUTH_URL stays z.url() required, so R9/R10 issues arise naturally. VERCEL_ENV/VERCEL_BRANCH_URL are read from process.env directly, not declared in the schema.
- decision | NODE_ENV in preview tests | preview tests use NODE_ENV=development, because the real preview NODE_ENV=production would also trip the Resend rule, which T4 relaxes (R11).

### T4

- decision | Where the preview check lives | the pair rule in env.ts createFinalSchema reads process.env.VERCEL_ENV directly (not in the schema, as in T3); preview skips only the production-required part, the "both or neither" rule and its message stay.

### T5

- decision | The task names an "exported send-or-log decision" but none existed | added pure `decideResetLinkDelivery({ nodeEnv, vercelEnv, emailEnabled })` returning `{ sendEmail, logLink }`; `logLink` is true outside production or when `VERCEL_ENV=preview`, `sendEmail` follows `emailEnabled` (a preview with both Resend vars set still sends, as R11 only covers neither set); the service reads `process.env.VERCEL_ENV` directly, as env.ts does.

### T6

- decision | Position of the new section "Preview deployments (Neon branch per PR)" | Added at the end of README.md as an H2, after "Vercel Speed Insights", with its own H3 subsections (setup, how it works); the production sections are untouched.
- decision | Preview env vars table cell for DATABASE_URL and DATABASE_URL_UNPOOLED | Kept as one row, marked "do not set by hand, injected by the Neon-Managed integration"; DIRECT_DATABASE_URL is noted as not needed on preview (D3).
- decision | Trade-off sentence wording under "Pipeline buildu" (R15, D7) | Says production keeps migrate inside the build, the risk is accepted for Phase 0 / Hobby tier, and migrations are first run on each PR's Neon preview branch before reaching main; the old "faza 2" promise is removed.

### T7

- decision | ARCHITECTURE.md was CRLF in the working copy (index is LF), so `npx prettier --check` failed before any edit | rewrote the file with LF line endings; the content otherwise matches Prettier output; git diff shows only the edited lines
- decision | §16 checklist item "Admin: lista produktów ... bez TanStack Table, §3.4" contradicts the built product list (commit 57c59c0 uses TanStack Table); the same claim is at §3.4 (line ~363) and the §4 table (line ~1926) | R19 names checkboxes only: left the text, changed the checkbox alone; the stale claims need a separate doc fix
- decision | §15.3 Neon branch name for the flow example | used `preview/feature/task.142` (`preview/<git-branch>` per R1)

### Close

- final review | Minor | ARCHITECTURE.md:2600 | The §15.4 env block now reads `SENTRY_DSN=SENTRY_DSN=` (was `SENTRY_DSN=`): the T7 edit duplicated the key, leaving a malformed line in the documented env list.
