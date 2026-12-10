Invoke the viber:spec-implementor skill to implement this plan.

# Sentry error tracking - P2: Sentry in the browser

Spec: docs/\_specs/2026-12-10-15-12-11_sentry-browser/spec.md
Plan: C:/Users/Dell/.claude/plans/tidy-beaming-meadow-of-5a508089-fa1e-415d-86fd-5fb5f132f8c2.md
Issue: #72

## Order

- Wave 1: T1, T4, T5, T6, T7, T8
- Wave 2: T2, T3

## Tasks

### T1 - Add shared error-report component with error ID line

Delivers: A shared client component reports the error it is given to Sentry, with tag `digest` when the error has a digest, and shows the line "ID błędu: <digest>" only when the error has a digest.
Covers: R4, R6, R7, R9, D3, D4, D5
Files: +components/shared/error-report.tsx, +components/shared/error-report.test.tsx, i18n/pl/common/errors.json
Blocked-by: none
TDD: required
Tests: unit
Seam: ErrorReport (components/shared/error-report.tsx) | components/shared/error-report.test.tsx
UI: states, typography
Model: sonnet
DoD:

- `i18n/pl/common/errors.json` holds the key `errorId` of the Contracts section in the `errors` namespace (R9) (no test)
- Rendered with an error carrying a digest, the component calls `Sentry.captureException` once after render with that error and tag `digest` equal to the digest, with no user attached (R4, R6)
- Rendered with an error carrying a digest, the component shows the text of `errors.errorId` with the digest in place of `{id}`, e.g. "ID błędu: abc123" (R7, R9)
- Rendered with an error without a digest, the component still calls `Sentry.captureException` once with that error and no `digest` tag (the tag is left out, not empty or a fixed value), and renders no "ID błędu" line (R6, R7)
- Re-rendering with the same error does not report it a second time
  Verify: npx vitest run components/shared/error-report.test.tsx => all tests pass

### T2 - Report errors and show error ID on the 8 error screens

Delivers: Each of the 8 existing error screens reports the shown error to Sentry and shows "ID błędu: <digest>" when the error has a digest, with message and retry unchanged.
Covers: R6, R7, D3, D4
Files: app/admin/error.tsx, app/admin/orders/error.tsx, app/admin/orders/[number]/error.tsx, app/admin/products/(list)/error.tsx, app/account/orders/error.tsx, app/account/orders/[orderNumber]/error.tsx, app/cart/error.tsx, app/products/error.tsx, app/admin/error.test.tsx, app/admin/orders/error.test.tsx, app/admin/orders/[number]/error.test.tsx, app/admin/products/(list)/error.test.tsx, +app/account/orders/error.test.tsx, +app/account/orders/[orderNumber]/error.test.tsx, +app/cart/error.test.tsx, +app/products/error.test.tsx
Blocked-by: T1
TDD: required
Tests: unit
Seam: default exports of app/admin/error.tsx, app/admin/orders/error.tsx, app/admin/orders/[number]/error.tsx, app/admin/products/(list)/error.tsx, app/account/orders/error.tsx, app/account/orders/[orderNumber]/error.tsx, app/cart/error.tsx, app/products/error.tsx | app/admin/error.test.tsx, app/admin/orders/error.test.tsx, app/admin/orders/[number]/error.test.tsx, app/admin/products/(list)/error.test.tsx, app/account/orders/error.test.tsx, app/account/orders/[orderNumber]/error.test.tsx, app/cart/error.test.tsx, app/products/error.test.tsx
UI: states
Model: sonnet
DoD:

- Each of the 8 screens, rendered with an error whose digest is "abc123", shows "ID błędu: abc123" through the T1 component (R7)
- Each of the 8 screens, rendered with an error whose digest is "abc123", calls the mocked `Sentry.captureException` with that error and tag `digest` equal to "abc123" (R6)
- Each of the 8 screens, rendered with an error without a digest, calls the mocked `Sentry.captureException` with that error and no `digest` tag, and shows no "ID błędu" line (R6, R7)
- The existing assertions of the 4 admin error-screen tests (Polish message, retry called once) pass unchanged; the products screen still calls `reset`, the others `unstable_retry`
  Verify: npx vitest run app/admin/error.test.tsx app/admin/orders/error.test.tsx "app/admin/orders/[number]/error.test.tsx" "app/admin/products/(list)/error.test.tsx" app/account/orders/error.test.tsx "app/account/orders/[orderNumber]/error.test.tsx" app/cart/error.test.tsx app/products/error.test.tsx => all tests pass

### T3 - Add root global error screen with error ID and retry

Delivers: An error escaping the root layout shows a full-page Polish error screen with the error ID and a retry button, and is reported to Sentry.
Covers: R6, R7, R8, D4, D6
Files: +app/global-error.tsx, +app/global-error.test.tsx
Blocked-by: T1
TDD: required
Tests: unit
Seam: default export of app/global-error.tsx | app/global-error.test.tsx
UI: states, layout-spacing, accessibility
Model: sonnet
DoD:

- The screen renders its own `<html lang="pl" className="dark">` and `<body>` and imports `app/globals.css` (R8) (no test)
- Rendered with an error whose digest is "abc123", the screen shows centred the text of `errors.unexpected` and "ID błędu: abc123" (R8)
- Rendered with an error without a digest, it shows no "ID błędu" line and calls the mocked `Sentry.captureException` with that error and no `digest` tag (R6, R7, R8)
- Clicking "Spróbuj ponownie" calls `unstable_retry` once (R8)
- Rendered with an error whose digest is "abc123", it calls the mocked `Sentry.captureException` with that error and tag `digest` equal to "abc123" (R6)
  Verify: npx vitest run app/global-error.test.tsx => all tests pass

### T4 - Initialise Sentry in the browser

Delivers: With `NEXT_PUBLIC_SENTRY_DSN` set, unexpected browser errors and router transitions reach Sentry, scrubbed and without a user; without it nothing is sent.
Covers: R1, R2, R3, R4, R5, D1, D2, D10
Files: instrumentation-client.ts, +instrumentation-client.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: instrumentation-client.ts (module import, `onRouterTransitionStart`) | instrumentation-client.test.ts
Model: sonnet
DoD:

- With `NEXT_PUBLIC_SENTRY_DSN` set, importing the module calls `Sentry.init` with that DSN, `sendDefaultPii: false`, `tracesSampleRate: 0`, no Replay integration, no tunnel, and `environment` from `NEXT_PUBLIC_VERCEL_ENV` (R1, R2)
- `Sentry.init` receives `beforeSend: scrubEvent` and `beforeBreadcrumb: scrubBreadcrumb`, the same functions server and edge use (R3, D1)
- Without `NEXT_PUBLIC_SENTRY_DSN`, the module sends nothing (`Sentry.init` is not called or gets no DSN) (R1)
- The module still installs the Polish Zod error map (R1)
- The module exports `onRouterTransitionStart` equal to `Sentry.captureRouterTransitionStart` (R5)
- The module sets no user on the Sentry scope (R4)
  Verify: npx vitest run instrumentation-client.test.ts => all tests pass

### T5 - Upload source maps at build when a Sentry token is set

Delivers: A build with `SENTRY_AUTH_TOKEN` creates a release and uploads then deletes browser source maps; a build without it works as today; README documents the variables.
Covers: R10, R11, R13, D7, D8
Files: next.config.ts, README.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:

- `next.config.ts` exports the config wrapped in `withSentryConfig` with `org`, `project` and `authToken` from `SENTRY_ORG`, `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN`, `silent` outside CI, telemetry off, no tunnel route, and source maps deleted after upload (the SDK default, not overridden) (R10, R11)
- `next.config.ts` still imports `./env` (R10)
- README section "Śledzenie błędów (Sentry)" documents `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` and `SENTRY_PROJECT` as optional, set in Vercel (R13)
  Verify: npx tsc --noEmit => exits 0

### T6 - Flush Sentry after server error reports

Delivers: With a DSN set, server error reports wait for Sentry to flush before the function returns, so events are not lost on Vercel.
Covers: R12, D9
Files: lib/observability/report-error.ts, lib/observability/report-error.test.ts, instrumentation.ts, instrumentation.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: reportError, onRequestError | lib/observability/report-error.test.ts, instrumentation.test.ts
Model: sonnet
DoD:

- With `NEXT_PUBLIC_SENTRY_DSN` set, `reportError` awaits `Sentry.flush(2000)` after `captureException` (R12)
- Without `NEXT_PUBLIC_SENTRY_DSN`, `reportError` does not call `Sentry.flush` (R12)
- With `NEXT_PUBLIC_SENTRY_DSN` set, `onRequestError` awaits `Sentry.flush(2000)` after `captureRequestError` (R12)
- Without `NEXT_PUBLIC_SENTRY_DSN`, `onRequestError` does not call `Sentry.flush` (R12)
- A rejecting `Sentry.flush` does not make `reportError` throw
  Verify: npx vitest run lib/observability/report-error.test.ts instrumentation.test.ts => all tests pass

### T7 - Fix Sentry leftovers in ARCHITECTURE

Delivers: ARCHITECTURE describes Sentry as built in P1 and P2: no tracing entry, a reporting `toActionResult` sample, no "Faza 3" mark.
Covers: R14, R15, R16, D11
Files: ARCHITECTURE.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:

- §14.2 no longer lists "Performance: TTFB na PDP, PLP (samplowane)" (R14)
- The `toActionResult` sample in §6.5 has `await reportError(err, { traceId })` right after `console.error("[Server Action]", { traceId, err })` in its unknown-error branch (R15)
- §1.2 (line ~66) and the §16 roadmap (line ~2642) no longer mark Sentry as "Faza 3" (R16)
  Verify: npx prettier --check ARCHITECTURE.md => no issues reported

### T8 - Remove auth actions test that proves no requirement

Delivers: The auth actions tests no longer contain "po udanym scaleniu nic nie raportuje"; the rest stay green.
Covers: R17, D11
Files: features/auth/actions.test.ts
Blocked-by: none
TDD: none (refactor)
Tests: unit
Seam: auth actions | features/auth/actions.test.ts
Model: sonnet
DoD:

- `features/auth/actions.test.ts` holds no test "po udanym scaleniu nic nie raportuje" and its other tests are unchanged (R17)
  Verify: npx vitest run features/auth/actions.test.ts => all tests pass
