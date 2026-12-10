Invoke the viber:spec-implementor skill to implement this plan.

# Neon preview branches per PR: Prisma CLI URL, preview-aware env validation, docs

Spec: docs/\_specs/2026-12-10-11-37-57_neon-preview-branches/spec.md
Plan: C:/Users/Dell/.claude/plans/tidy-beaming-meadow-of-5a508089-fa1e-415d-86fd-5fb5f132f8c2.md
Issue: #56

## Order

- Wave 1: T1, T2, T6, T7
- Wave 2: T3
- Wave 3: T4
- Wave 4: T5

## Tasks

### T1 - Prisma CLI falls back to DATABASE_URL_UNPOOLED

Delivers: The Prisma CLI (migrate, studio, seed) connects through the first set of `DIRECT_DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `DATABASE_URL`, so a preview's `prisma migrate deploy` runs on its own non-pooled branch URL.
Covers: R5, R2, D3
Files: +lib/db/prisma-cli-url.ts, +lib/db/prisma-cli-url.test.ts, prisma.config.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: the exported function of lib/db/prisma-cli-url.ts | lib/db/prisma-cli-url.test.ts
Model: sonnet
DoD:

- With `DIRECT_DATABASE_URL`, `DATABASE_URL_UNPOOLED` and `DATABASE_URL` all set, the function returns `DIRECT_DATABASE_URL` (R5).
- With only `DATABASE_URL_UNPOOLED` and `DATABASE_URL` set, as the integration injects them into a preview, the function returns `DATABASE_URL_UNPOOLED`, so the unchanged build command migrates the preview's own branch (R5, R2).
- With only `DATABASE_URL` set, the function returns `DATABASE_URL`; an empty string counts as unset at every position (R5).
- `prisma.config.ts` takes `datasource.url` from this function and its comment names the R5 order and the reason of D3 (no test).
  Verify: npx vitest run --project=unit lib/db/prisma-cli-url.test.ts => all tests pass

### T2 - Env validation accepts optional DATABASE_URL_UNPOOLED

Delivers: The app starts with or without `DATABASE_URL_UNPOOLED`, and rejects a value that is not a URL.
Covers: R6
Files: env.ts, env.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: env (env.ts, loaded via dynamic import after vi.stubEnv + vi.resetModules) | env.test.ts
Model: sonnet
DoD:

- With `DATABASE_URL_UNPOOLED` set to a URL, env loads and exposes it (R6).
- With `DATABASE_URL_UNPOOLED` unset, env loads with it undefined (R6).
- With `DATABASE_URL_UNPOOLED` set to a non-URL string, env validation fails with an issue on `DATABASE_URL_UNPOOLED` (R6).
- The existing test cases of env.test.ts stay unchanged and pass.
  Verify: npx vitest run --project=unit env.test.ts => all tests pass

### T3 - AUTH_URL falls back to the branch URL in Vercel preview

Delivers: A preview deployment without `AUTH_URL` resolves it to its git branch URL, so reset and order-confirmation links point to the preview; everywhere else `AUTH_URL` stays required.
Covers: R7, R8, R9, R10, D5
Files: env.ts, env.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: env (env.ts, loaded via dynamic import after vi.stubEnv + vi.resetModules) | env.test.ts
Model: sonnet
DoD:

- The test helper `stubEnv` clears `VERCEL_ENV` and `VERCEL_BRANCH_URL` by default, so no case depends on the machine's environment; the existing test cases stay unchanged and pass.
- With `VERCEL_ENV=preview`, `AUTH_URL` unset and `VERCEL_BRANCH_URL=desk-gear-git-x.vercel.app`, `env.AUTH_URL` is `https://desk-gear-git-x.vercel.app`, the base from which the reset and order-confirmation links are built (R7).
- With `VERCEL_ENV=preview`, both `AUTH_URL` and `VERCEL_BRANCH_URL` set, `env.AUTH_URL` is the explicit `AUTH_URL` (R8).
- With `VERCEL_ENV` unset, `development` or `production`, `VERCEL_BRANCH_URL` set and `AUTH_URL` unset, env validation fails with an issue on `AUTH_URL` (R9).
- With `VERCEL_ENV=preview` and neither `AUTH_URL` nor `VERCEL_BRANCH_URL` set, env validation fails with an issue on `AUTH_URL` (R10).
  Verify: npx vitest run --project=unit env.test.ts => all tests pass

### T4 - Resend pair is optional in Vercel preview

Delivers: A preview deployment built with `NODE_ENV=production` starts without `RESEND_API_KEY` and `EMAIL_FROM`, while the pair rule holds everywhere and production still requires both.
Covers: R11, R12, R13, D6
Files: env.ts, env.test.ts
Blocked-by: T3
TDD: required
Tests: unit
Seam: env (env.ts, loaded via dynamic import after vi.stubEnv + vi.resetModules) | env.test.ts
Model: sonnet
DoD:

- With `VERCEL_ENV=preview`, `NODE_ENV=production` and neither `RESEND_API_KEY` nor `EMAIL_FROM` set, env loads with both undefined (R11).
- With `VERCEL_ENV=preview`, `NODE_ENV=production` and only one of `RESEND_API_KEY`, `EMAIL_FROM` set, env validation fails with an issue on both variables (R12).
- With `NODE_ENV=production`, `VERCEL_ENV` unset or `production` and neither variable set, env validation fails with an issue on both variables (R13).
- The existing "Resend pair" test cases stay unchanged and pass.
  Verify: npx vitest run --project=unit env.test.ts => all tests pass

### T5 - Preview logs the reset link and sends no email

Delivers: A password-reset request on a preview with Resend unset sends no email and logs the reset link, as a deployment with email disabled does today.
Covers: R11, D6
Files: features/auth/services/request-password-reset.service.ts, +features/auth/services/request-password-reset.service.test.ts
Blocked-by: T4
TDD: required
Tests: unit
Seam: the exported send-or-log decision of features/auth/services/request-password-reset.service.ts | features/auth/services/request-password-reset.service.test.ts
Model: sonnet
DoD:

- With `VERCEL_ENV=preview`, `NODE_ENV=production` and neither `RESEND_API_KEY` nor `EMAIL_FROM` set, the decision sends no email and logs the reset link (R11).
- With `NODE_ENV=production`, `VERCEL_ENV` unset or `production` and email disabled, the decision still does not log the reset link, as today.
  Verify: npx vitest run --project=unit features/auth/services/request-password-reset.service.test.ts => all tests pass

### T6 - README: preview deployments with a Neon branch per PR

Delivers: The README tells the maintainer how to set up per-PR Neon preview branches and states the new migration trade-off.
Covers: R14, R15, R1, R3, R4, D1, D2, D4, D7
Files: README.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:

- README.md has a section "Preview deployments (Neon branch per PR)" with every item R14 lists, including the Preview env vars table, and the production env table stays unchanged (R14).
- The section states that each PR's preview runs on its own Neon branch `preview/<git-branch>` created from Neon `main` by the Neon-Managed integration, which injects `DATABASE_URL` and `DATABASE_URL_UNPOOLED` (R1, D1, D2).
- The section states that deleting the PR's git branch deletes its database branch, given the integration's automatic deletion and GitHub's automatic deletion of head branches (R3).
- The section states that the preview branch is a full copy of `main` with real customer data, and that no seed runs on preview (R4, D4).
- The trade-off sentence under "Pipeline buildu" says what R15 asks (R15, D7).
  Verify: npx prettier --check README.md => exit code 0

### T7 - ARCHITECTURE: Neon-Managed previews, env vars, Phase 2 list

Delivers: ARCHITECTURE describes preview branches as built, lists the current env vars and shows the real Phase 2 progress.
Covers: R16, R17, R18, R19, D1, D2, D8
Files: ARCHITECTURE.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:

- §15.3 describes the Neon-Managed Vercel integration (branch `preview/<git-branch>` from `main`, injected URLs, migrations by the unchanged build, automatic deletion) in place of the GitHub Actions workflow pseudocode and the `preview/pr-{number}` naming (R16, D1, D2).
- §15.4 no longer lists `NEON_API_KEY` (R17).
- §15.4 lists `DATABASE_URL_UNPOOLED` and the preview behaviour of `AUTH_URL` (R7-R10) and `RESEND_API_KEY`/`EMAIL_FROM` (R11-R13) (R18).
- The §16 "Faza 2 — Checkout + Admin podstawowy" checklist has exactly the items R19 names checked, besides the already checked ones, and its Gate line unchecked (R19, D8).
  Verify: npx prettier --check ARCHITECTURE.md => exit code 0
