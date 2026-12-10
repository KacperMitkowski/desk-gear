# Outcome: Sentry error tracking on the server, with the traceId as a tag (P1)

Issue: #72

## Summary

Delivered: All 8 tasks are done (R1-R11). Unexpected server errors are reported to Sentry with the `traceId` tag and logged with `console.error("[Server Action]", ...)` (R1, R2). Validation and `AppError` results are unchanged and not reported (R3). `onRequestError` reports RSC and Route Handler errors (R4). The four swallowed errors are reported and stay swallowed (R5). `@sentry/nextjs` is initialised for the Node.js and edge runtimes from `register()` (R6). `NEXT_PUBLIC_SENTRY_DSN` is an optional URL in the env schema, and without it nothing is sent (R7, R8). The event setup covers `environment`, `user.id` and role (R9, R10). The docs cover README, ARCHITECTURE §14 and §15.4, and `.env.example` (R11).
Not delivered: none
Spec drift: none
Next: The test run was skipped (facts: `tests: SKIP`), so the suite has no verdict from this run. Three Minor review findings are left standing, all in ARCHITECTURE.md. Line 2452 (§14.2) still lists sampled performance tracing, against D6. Line 1253 (§6.5) shows the `toActionResult` sample without `reportError`. Line 66 and the roadmap at line 2642 still mark Sentry as Phase 3. One Minor leftover in features/auth/actions.test.ts:69 is a test that proves no requirement. Two caveats to consider: `reportError` does no `Sentry.flush`, so on serverless an event can be lost if the function freezes first. Errors before `register()` runs are dropped by `onRequestError`. Manual steps for the user: create the Sentry project and set `NEXT_PUBLIC_SENTRY_DSN` in Vercel for Production and Preview. P2 (browser Sentry) is still to do.

## Tasks

- T1 - Add optional NEXT_PUBLIC_SENTRY_DSN to the env schema: done 04d16cf
- T2 - Initialise Sentry for the server and edge runtimes: done d0e62ae
- T3 - Report RSC render and Route Handler errors via onRequestError: done c8ba33a
- T4 - Report unexpected Server Action errors with the traceId tag: done ee19437
- T5 - Report the swallowed password-reset email failure: done 58eaea0
- T6 - Report swallowed order-confirmation failures: done a048c4a
- T7 - Report the swallowed guest cart merge failure after login: done 349699b
- T8 - Report the swallowed header cart read failure: done cd4a5a2

## Notes

### T2

- decision | @sentry/nextjs version | Pinned ^10.78.0 (v10 line, peer next ^16): the latest 11.25.0 removed `sendDefaultPii` from its options (replaced by `dataCollection`), so D5/DoD.6 (`sendDefaultPii: false`) would not type-check or be honoured. Later tasks (T3+) must use v10 APIs.
- decision | DSN source in sentry configs | Read `process.env.NEXT_PUBLIC_SENTRY_DSN || undefined` directly, not env.ts (edge-safe; empty string = unset like env.ts emptyStringAsUndefined).
- decision | register() order | zod-error-map import stays first and runs in every runtime; Sentry config loaded only for NEXT_RUNTIME nodejs/edge.

### T3

- decision | onRequestError shape | Exported as a function that forwards its arguments to captureRequestError (typed with Parameters<typeof captureRequestError>), not as `export const onRequestError = captureRequestError`, so the unit test can assert the call arguments on the mock.
- decision | integration test | None: the task names `Tests: unit` and no DoD clause needs a real dependency; Sentry is a foreign service and is mocked.

### T4

- decision | reportError signature | `reportError(error, tags: Record<string,string>): Promise<void>`; user passed to Sentry.captureException as `{ id, role }` only when a session exists. Awaited in toActionResult after console.error; both session read and captureException are wrapped so it never throws.
- decision | ARCHITECTURE.md §14 | Added subsection "14.1a" for the implemented Sentry reporting; left the older §14.1/§14.2 phase text untouched.

### T6

- decision | Sentry tags and error for order-confirmation | Both cases use tag `{ source: "order-confirmation" }`; the not-found case reports `new Error("Nie znaleziono zamówienia <number>")` since there is no thrown error.

### T7

- decision | Sentry tag for the cart merge failure | `reportError(error, { source: "cart-merge" })`, awaited after the existing `console.error` (same label as the log prefix).
- Minor | features/auth/actions.test.ts:69 | Leftover: the test "po udanym scaleniu nic nie raportuje" proves no DoD clause (DoD.1 is the failure path, DoD.2's success result is already asserted at line 65) and it passes in the red log without the code: "✓ po udanym scaleniu nic nie raportuje 1ms"

### T8

- decision | tag for the header report | `reportError(error, { source: "site-header" })`, awaited after the kept console.error; the test asserts only the error argument and a tags object.

### Close

- final review | Minor | ARCHITECTURE.md:2452 | §14.2 "Co śledzimy w Sentry" still lists "- Performance: TTFB na PDP, PLP (samplowane)", which contradicts D6 and the shipped `tracesSampleRate: 0` (sentry.server.config.ts:10, sentry.edge.config.ts:9) and the new §14.1a.
- final review | Minor | ARCHITECTURE.md:1253 | The §6.5 reference sample of `toActionResult` ends with `console.error("[Server Action]", { traceId, err })` and no `reportError(err, { traceId })`, so it no longer matches lib/actions/to-action-result.ts:54-55.
- final review | Minor | ARCHITECTURE.md:66 | §1.2 still lists "Sentry / observability | Faza 3 — najpierw stabilny core." as deferred, and the roadmap table at ARCHITECTURE.md:2642 still marks "Sentry | (Faza 3)", although server-side Sentry now ships.

## Phases

Shared by the phases:

- Package `@sentry/nextjs`; one optional variable `NEXT_PUBLIC_SENTRY_DSN` (decision I14); without it nothing is sent and dev, tests and CI work as today.
- Events get `environment` from `VERCEL_ENV`; DSN set in Vercel for Production and Preview (I16).
- `sendDefaultPii: false`, only `user.id` and role (I17).
- No tracing, no Session Replay, no tunnel route (I18, I19).
- Not reported: validation (`ZodError`), `AppError` business and auth errors (I11).
- Tests: unit tests with `vi.mock("@sentry/nextjs")`; no real Sentry in tests or CI (I22).
- Out of scope: Vercel Analytics, uptime monitoring, Axiom, PostHog, performance tracing, staging (I24).

### P1 - Sentry on the server (built)

- `@sentry/nextjs` initialised for the server and edge runtimes from `instrumentation.ts` `register()`, which keeps importing `zod-error-map`.
- `NEXT_PUBLIC_SENTRY_DSN` optional URL in env.ts (`client`).
- `environment` from `VERCEL_ENV`; `user.id` and role from the session, no PII.
- `toActionResult` server branch reports with tag `traceId` and always `console.error("[Server Action]", { traceId, err })`.
- `onRequestError` reports RSC render and Route Handler errors.
- The four swallowed errors (password-reset email, order-confirmation email, cart merge after login, header cart read) are reported, stay swallowed, keep their `console.error`.
- Docs of `NEXT_PUBLIC_SENTRY_DSN`: README, ARCHITECTURE §14 and §15.4 (replacing `SENTRY_DSN=`), `.env.example`.
- Tests: `toActionResult` reports and logs unknown errors, does not report validation, business, auth; each swallowed error is reported.

### P2 - Sentry in the browser

- Client init in `instrumentation-client.ts`, which keeps importing `zod-error-map`.
- New `app/global-error.tsx`: reports the error and shows "ID błędu: <digest>".
- The 8 existing `error.tsx` boundaries (app/admin/error.tsx, app/admin/orders/error.tsx, app/admin/orders/[number]/error.tsx, app/admin/products/(list)/error.tsx, app/account/orders/error.tsx, app/account/orders/[orderNumber]/error.tsx, app/cart/error.tsx, app/products/error.tsx) report the error to Sentry with tag `digest` and show "ID błędu: <digest>" when a digest is present. Today they take `error` but never read it and show only a translated message and a retry button. Decision (user, Q8); rejected: screens unchanged, report only. Reason: a customer's report can be found in Sentry, consistent with the toasts.
- `withSentryConfig` in `next.config.ts` uploads source maps only when `SENTRY_AUTH_TOKEN` is present at build; without it local and CI builds work as today. Decision (user, Q7); rejected: no source map upload. Reason: browser stack traces would be minified.
- Docs: `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` in README as optional, set in Vercel.
- Accepted consequence of no tunnel: some browser errors from ad-block users are lost.
- Tests: a boundary shows the digest and reports the error.
- Manual step for the user: create the source-map auth token in Sentry and set the three variables in Vercel.
