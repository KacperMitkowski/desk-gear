Invoke the viber:spec-implementor skill to implement this plan.

# Sentry error tracking on the server, with the traceId as a tag (P1)

Spec: docs/\_specs/2026-12-10-13-32-36_sentry-error-tracking/spec.md
Plan: C:/Users/Dell/.claude/plans/tidy-beaming-meadow-of-5a508089-fa1e-415d-86fd-5fb5f132f8c2.md
Issue: #72

## Order

- Wave 1: T1
- Wave 2: T2
- Wave 3: T3, T4
- Wave 4: T5, T6, T7, T8

## Tasks

### T1 - Add optional NEXT_PUBLIC_SENTRY_DSN to the env schema

Delivers: The app accepts an optional Sentry DSN URL from the environment and refuses to start with a DSN that is not a URL.
Covers: R7, D3
Files: env.ts, env.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: env (env.ts) | env.test.ts
Model: sonnet
DoD:

- With `NEXT_PUBLIC_SENTRY_DSN` set to a URL, `env.NEXT_PUBLIC_SENTRY_DSN` holds that URL (R7).
- With `NEXT_PUBLIC_SENTRY_DSN` unset or empty, `env.NEXT_PUBLIC_SENTRY_DSN` is undefined and env validation passes (R7).
- With `NEXT_PUBLIC_SENTRY_DSN` set to a value that is not a URL, env validation fails (R7).
- `NEXT_PUBLIC_SENTRY_DSN` sits in the `client` section of the schema and in `runtimeEnv`, so it is read on server and client (D3) (no test).
- The existing cases of `env.test.ts` pass unchanged.
  Verify: npx vitest run --project=unit env.test.ts => all tests pass

### T2 - Initialise Sentry for the server and edge runtimes

Delivers: On start, the app initialises Sentry in the Node.js and edge runtimes, sending events only when a DSN is set, tagged with the Vercel environment and without personal data.
Covers: R6, R8, R9, R10, R11, D4, D5, D6, D7
Files: package.json, package-lock.json, +sentry.server.config.ts, +sentry.edge.config.ts, instrumentation.ts, +instrumentation.test.ts, README.md, .env.example
Blocked-by: T1
TDD: required
Tests: unit
Seam: register (instrumentation.ts) | instrumentation.test.ts
Model: sonnet
DoD:

- `@sentry/nextjs` is a dependency in `package.json` and `package-lock.json` (R6) (no test).
- `register()` with `NEXT_RUNTIME=nodejs` loads `sentry.server.config.ts`, and with `NEXT_RUNTIME=edge` loads `sentry.edge.config.ts`, so `Sentry.init` runs once for that runtime (R6).
- `register()` still imports `@/lib/validation/zod-error-map` in both runtimes (R6).
- `Sentry.init` gets the DSN from `NEXT_PUBLIC_SENTRY_DSN`; with it unset, no DSN is passed and nothing is sent (R8, D4).
- `Sentry.init` gets `environment` from `VERCEL_ENV` (R9, D4).
- `Sentry.init` gets `sendDefaultPii: false` (R10, D5), `tracesSampleRate: 0` and no Session Replay (D6), and no tunnel route (D7).
- The README documents `NEXT_PUBLIC_SENTRY_DSN`: local setup (optional, unset = nothing sent) and setting it in the Vercel env for Production and Preview (R11) (no test).
- `.env.example` lists `NEXT_PUBLIC_SENTRY_DSN=` as optional, empty = nothing sent (R11) (no test).
  Verify: npx vitest run --project=unit instrumentation.test.ts => all tests pass

### T3 - Report RSC render and Route Handler errors via onRequestError

Delivers: An error thrown while rendering a React Server Component or in a Route Handler shows up in Sentry.
Covers: R4, D8
Files: instrumentation.ts, instrumentation.test.ts
Blocked-by: T2
TDD: none (shape)
Tests: unit
Seam: onRequestError (instrumentation.ts) | instrumentation.test.ts
Model: haiku
DoD:

- `instrumentation.ts` exports `onRequestError`; called with an error, request and context, it hands them to Sentry's request-error capture, proven with `vi.mock("@sentry/nextjs")` (R4, D8).
  Verify: npx vitest run --project=unit instrumentation.test.ts => all tests pass

### T4 - Report unexpected Server Action errors with the traceId tag

Delivers: An unexpected Server Action error is logged to the console and reported to Sentry with a `traceId` tag equal to the ID shown to the user, while validation, business and auth errors stay unreported.
Covers: R1, R2, R3, R10, R11, D1, D2, D5, D8
Files: +lib/observability/report-error.ts, +lib/observability/report-error.test.ts, lib/actions/to-action-result.ts, lib/actions/to-action-result.test.ts, ARCHITECTURE.md
Blocked-by: T2
TDD: required
Tests: unit
Seam: reportError (lib/observability/report-error.ts), toActionResult (lib/actions/to-action-result.ts) | lib/observability/report-error.test.ts, lib/actions/to-action-result.test.ts
Model: sonnet
DoD:

- `reportError` sends the error to Sentry with the tags it is given (R1).
- `reportError` attaches as user only the session user's `id` and role, never email, name or IP; with no session it attaches no user (R10, D5).
- A failing session read inside `reportError` still sends the error without a user and does not throw, so `toActionResult` keeps returning its result (Must not change).
- For an error that is neither a `ZodError` nor an `AppError`, `toActionResult` reports it through `reportError` with tag `traceId` equal to the `traceId` it returns (R1).
- In that branch `toActionResult` always calls `console.error("[Server Action]", { traceId, err })` with the same traceId (R2, D2).
- A `ZodError` and an `AppError` with an auth code and with a business code are not reported and give the same results as today (R3).
- The existing unit case (unknown error gives `type: "server"` with a truthy traceId) passes unchanged.
- ARCHITECTURE.md §14 describes Sentry reporting of unexpected server errors with the `traceId` tag and the DSN, and §15.4 lists `NEXT_PUBLIC_SENTRY_DSN=` in place of `SENTRY_DSN=` (R11) (no test).
  Verify: npx vitest run --project=unit lib/observability/report-error.test.ts lib/actions/to-action-result.test.ts => all tests pass

### T5 - Report the swallowed password-reset email failure

Delivers: A failed send of the password-reset email shows up in Sentry while the reset request still succeeds.
Covers: R5, D1, D8
Files: features/auth/services/request-password-reset.service.ts, +features/auth/services/request-password-reset.service.test.ts
Blocked-by: T4
TDD: required
Tests: unit
Seam: requestPasswordReset (features/auth/services/request-password-reset.service.ts) | features/auth/services/request-password-reset.service.test.ts
Model: sonnet
DoD:

- When `sendEmail` throws, `requestPasswordReset` reports the error through `reportError` (R5).
- It still resolves without throwing and keeps its existing `console.error` call (R5).
  Verify: npx vitest run --project=unit features/auth/services/request-password-reset.service.test.ts => all tests pass

### T6 - Report swallowed order-confirmation failures

Delivers: A missing order and a failed confirmation email show up in Sentry while placing the order still succeeds.
Covers: R5, D1, D8
Files: features/orders/services/order-confirmation.service.ts, +features/orders/services/order-confirmation.service.test.ts
Blocked-by: T4
TDD: required
Tests: unit
Seam: sendOrderConfirmation (features/orders/services/order-confirmation.service.ts) | features/orders/services/order-confirmation.service.test.ts
Model: sonnet
DoD:

- When the order is not found, `sendOrderConfirmation` reports it through `reportError`, keeps its `console.error` and resolves (R5).
- When `sendEmail` throws, `sendOrderConfirmation` reports the error through `reportError`, keeps its `console.error` and resolves (R5).
  Verify: npx vitest run --project=unit features/orders/services/order-confirmation.service.test.ts => all tests pass

### T7 - Report the swallowed guest cart merge failure after login

Delivers: A failed guest cart merge after login shows up in Sentry while the login still succeeds.
Covers: R5, D1, D8
Files: features/auth/actions.ts, +features/auth/actions.test.ts
Blocked-by: T4
TDD: required
Tests: unit
Seam: loginAction (features/auth/actions.ts) | features/auth/actions.test.ts
Model: sonnet
DoD:

- When the merge of a guest cart fails after a successful sign-in, `loginAction` reports the error through `reportError` and keeps its `console.error` (R5).
- `loginAction` still returns `status: "success"` with its redirect (R5).
  Verify: npx vitest run --project=unit features/auth/actions.test.ts => all tests pass

### T8 - Report the swallowed header cart read failure

Delivers: A failed cart read in the header shows up in Sentry while the header still shows 0.
Covers: R5, R8, D1, D8
Files: components/layout/site-header.tsx, +components/layout/site-header.test.tsx
Blocked-by: T4
TDD: required
Tests: unit
Seam: SiteHeader (components/layout/site-header.tsx) | components/layout/site-header.test.tsx
Model: sonnet
DoD:

- When reading the cart throws, `SiteHeader` reports the error through `reportError` and keeps its `console.error` (R5).
- The rendered header shows a cart count of 0 (R5).
  Verify: npx vitest run --project=unit components/layout/site-header.test.tsx => all tests pass
