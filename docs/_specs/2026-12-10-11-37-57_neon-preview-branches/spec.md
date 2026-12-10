# Neon preview branches per PR (issue #56)

Each Vercel preview deployment of a pull request gets its own Neon database branch, and env validation adapts to previews.

## Goal

Vercel preview deployments of pull requests have no database of their own: the build runs `prisma migrate deploy` on every deploy, previews included, against whatever database URL the environment gives, and nothing limits migrations to a non-production database. Phase 2 migrations from a PR could therefore hit a shared or the production database. The developer (sole maintainer) has this problem.

## Requirements

- R1: A Vercel preview deployment of a PR runs against its own Neon database branch `preview/<git-branch>`, created from the Neon `main` branch by the Neon-Managed Vercel integration (see D1, D2), which injects `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` into the preview.
- R2: The preview's migrations are applied to its own Neon branch by the existing build command (`prisma migrate deploy && next build`), unchanged; the production database is unchanged by a preview deployment.
- R3: Deleting a PR's git branch deletes its preview database branch (the integration's automatic cleanup enabled, and GitHub "automatically delete head branches" enabled so a merged PR's branch is deleted).
- R4: The preview database branch is a full copy of Neon `main`, including real customers and their orders; no seed runs on preview (see D4).
- R5: The Prisma CLI uses the first set of `DIRECT_DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `DATABASE_URL`. [CHANGED - was: `DIRECT_DATABASE_URL || DATABASE_URL`]
- R6: Env validation accepts an optional `DATABASE_URL_UNPOOLED`, which must be a URL when set.
- R7: When `VERCEL_ENV` is `preview` and `AUTH_URL` is unset, `AUTH_URL` resolves to `https://${VERCEL_BRANCH_URL}` (the stable URL of the PR's git branch), so password-reset links and order-confirmation links point to the preview. [CHANGED - was: `AUTH_URL` always required]
- R8: When `VERCEL_ENV` is `preview`, an explicitly set `AUTH_URL` wins over the fallback of R7.
- R9: Outside preview (`VERCEL_ENV` unset, `development` or `production`) `AUTH_URL` stays required, as today.
- R10: When `VERCEL_ENV` is `preview` and neither `AUTH_URL` nor `VERCEL_BRANCH_URL` is set, env validation fails.
- R11: When `VERCEL_ENV` is `preview`, `RESEND_API_KEY` and `EMAIL_FROM` are not required; with neither set, a preview sends no email (the reset link is logged, as when email is disabled today). [CHANGED - was: both required when `NODE_ENV=production`, and Vercel preview builds run with `NODE_ENV=production`]
- R12: `RESEND_API_KEY` and `EMAIL_FROM` must be set together or not at all in every environment, preview included; setting only one fails validation.
- R13: In production (`NODE_ENV=production` and not preview) `RESEND_API_KEY` and `EMAIL_FROM` stay required, as today.
- R14: The README gets a new section "Preview deployments (Neon branch per PR)" covering: installing the Neon-Managed Vercel integration and pointing it at the Neon `main` branch; enabling its automatic branch deletion and GitHub automatic deletion of head branches; the Preview env vars table (a separate `AUTH_SECRET` from production; `AUTH_URL`, `RESEND_API_KEY`, `EMAIL_FROM`, `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD` not set; `DATABASE_URL` and `DATABASE_URL_UNPOOLED` injected by the integration); Vercel Deployment Protection on previews.
- R15: The README sentence about the migrate-then-build-fails risk states that production keeps migrations inside the build and that migrations are first exercised on each PR's preview branch (see D7). [CHANGED - was: says Phase 2 will separate migrate from build]
- R16: ARCHITECTURE §15.3 describes the Neon-Managed integration. [CHANGED - was: GitHub Actions workflow pseudocode (`neondatabase/create-branch-action`, migrate, `vercel env add`)]
- R17: ARCHITECTURE §15.4 no longer lists `NEON_API_KEY`. [REMOVES - reason: no longer needed]
- R18: ARCHITECTURE §15.4 lists `DATABASE_URL_UNPOOLED` and the preview behaviour of `AUTH_URL` (R7-R10) and `RESEND_*` (R11-R13).
- R19: The ARCHITECTURE §16 Phase 2 checklist matches the real state: checked are Order/OrderItem/OrderStatusChange + state machine, order creation with transaction and stock decrement, "Fake PAID" status, `/checkout/[orderNumber]/thank-you`, `/account/orders`, admin middleware + layout + dashboard, admin product list + CRUD, admin product edit with `FormFieldArray`, admin order list + detail + status change, and Neon preview branches per PR; the Phase 2 Gate line stays unchecked.

## Out of scope

- Installing and configuring the Neon-Managed integration and GitHub settings: the user does it in the Neon, Vercel and GitHub dashboards following the README (R14); not code.
- A separate release step that runs production migrations apart from the build (see D7).
- A new GitHub Actions workflow; the CI workflow (with its own `postgres:17` service containers) is unchanged.
- The build command (`prisma migrate deploy && next build`), unchanged.
- Moving the database off the existing Neon account.

## Must not change

- Local development (`.env.local` with `DATABASE_URL`/`DIRECT_DATABASE_URL` and `AUTH_URL`).
- CI (its env with `AUTH_URL=http://localhost:3000`, placeholder Resend in build/e2e).
- The production deploy and its env table in the README.
- The existing env validation test cases, and integration tests overriding `AUTH_URL`.

## Decisions

- D1: Preview database branches come from the Neon-Managed Vercel integration. Rejected: the GitHub Actions workflow of ARCHITECTURE §15.3 (`neondatabase/create-branch-action`, migrate, `vercel env add`), because Vercel builds previews on push independently of Actions, so the env var could arrive after the build started; avoiding that would need deploying previews from Actions with a Vercel token.
- D2: Neon-Managed integration, not the Vercel Marketplace native integration (the two cannot coexist in one Vercel project); the database stays on the existing Neon account.
- D3: The Prisma CLI URL falls back to `DATABASE_URL_UNPOOLED` (R5), because the integration does not set `DIRECT_DATABASE_URL` and the Prisma CLI needs a non-pooled URL (migrating through the pooler can fail on locks). Rejected: setting `DIRECT_DATABASE_URL` by hand in Vercel Preview, since the branch URL differs per PR.
- D4: The preview branch copies Neon `main` with real data (R4). Rejected: branching from a separate `dev` branch without customer data; running the seed in preview on top of real data.
- D5: `AUTH_URL` falls back to the branch URL in preview (R7). Rejected: setting the production `AUTH_URL` in Preview, since each preview has another URL and a production `AUTH_URL` would send logins and email links to production.
- D6: Previews send no email (R11). Reason: the preview database holds real customers, so a reset or an order in preview must not email them. Rejected: the same Resend key and sender in Preview (real emails from preview).
- D7: Production keeps `prisma migrate deploy` inside the build; migrations are now first exercised on each PR's preview branch. Rejected: a GitHub Actions release step after merge to `main`.
- D8: The §16 Phase 2 checklist is tidied (R19). Rejected: only the README and §15.3 without tidying the checklist.

## Contracts

Environment variables read by env validation and the Prisma CLI:

| Variable                          | Change                                                                                         |
| --------------------------------- | ---------------------------------------------------------------------------------------------- |
| `DATABASE_URL_UNPOOLED`           | New, optional, URL (R6); second in the Prisma CLI order (R5)                                   |
| `AUTH_URL`                        | Optional in preview, falls back to `https://${VERCEL_BRANCH_URL}` (R7-R10); required elsewhere |
| `RESEND_API_KEY`, `EMAIL_FROM`    | Not required in preview (R11); pair rule unchanged (R12)                                       |
| `VERCEL_ENV`, `VERCEL_BRANCH_URL` | Newly read (Vercel system env vars)                                                            |

## Constraints

- Security/data: previews hold personal data of real customers (R4); they are protected by Vercel Deployment Protection (by default only logged-in Vercel team members) and send no email (R11).
- Assumed, not settled, does not bind: Vercel exposes the system env vars `VERCEL_ENV` and `VERCEL_BRANCH_URL` at build and runtime (the project default); Auth.js reads `AUTH_URL` from the process environment itself and without it on Vercel derives the URL from the request, so login on a preview works on the preview URL.

## Tests

Unit tests at the env validation seam cover R7, R8, R9 (production with missing `AUTH_URL` fails), R11 and R12 in preview. The Prisma CLI URL choice lives in a small separate function so a unit test covers the order of R5. The Neon/Vercel integration cannot be tested in the repo; manual check after merge: a test PR creates the branch `preview/<git-branch>` with migrations applied and the preview works on it, the production database is unchanged, and deleting the git branch deletes the database branch (R1-R3).
