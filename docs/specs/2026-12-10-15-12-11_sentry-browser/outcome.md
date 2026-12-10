# Outcome: Sentry error tracking - P2: Sentry in the browser

Issue: #72

## Summary

Delivered: all 8 tasks done. Browser errors are reported to Sentry when `NEXT_PUBLIC_SENTRY_DSN` is set, with the shared scrubbing and the Zod error map kept (R1-R5, T4). The 8 error screens report the error with tag `digest` and show "ID błędu: <digest>" when a digest exists (R6, R7, R9, T1, T2). The new root global error screen has the ID line and a retry button (R8, T3). Source maps are uploaded and deleted from the public build when `SENTRY_AUTH_TOKEN` is set, and org and project come from env (R10, R11, R13, T5). `reportError` and `onRequestError` flush for 2 seconds when a DSN is set (R12, T6). ARCHITECTURE §14.2, §6.5, §1.2 and §16 are fixed (R14-R16, T7). The auth actions test is removed (R17, T8).
Not delivered: none. The test verdict is SKIP in facts, so the tests were not run in this run.
Spec drift: none
Next: the final review left three Minor findings standing. (1) ARCHITECTURE.md:2437 heading "### 14.2. Faza 3 — Sentry + co jeszcze?" still marks Sentry as Phase 3. (2) ARCHITECTURE.md:3088 the "Faza 3" list still holds "- Sentry (error tracking + traceId integration)", while the §16 roadmap marks it done. (3) README.md:142 says events get `environment` from `VERCEL_ENV`, but browser events take it from `NEXT_PUBLIC_VERCEL_ENV`. The tests still need a run. The user must create the source-map auth token in Sentry and set `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` and `SENTRY_PROJECT` in Vercel.

## Tasks

- T1 - Add shared error-report component with error ID line: done 71907b7
- T2 - Report errors and show error ID on the 8 error screens: done 63f66ab
- T3 - Add root global error screen with error ID and retry: done 81353cc
- T4 - Initialise Sentry in the browser: done 17bf588
- T5 - Upload source maps at build when a Sentry token is set: done 8bb6d8d
- T6 - Flush Sentry after server error reports: done 1277c8d
- T7 - Fix Sentry leftovers in ARCHITECTURE: done c57c48e
- T8 - Remove auth actions test that proves no requirement: done 39e9642

## Notes

### T1

- decision | ErrorReport props type and ID-line markup | props `{ error: Error & { digest?: string } }`; the ID line is a `<p className="text-sm text-muted-foreground">` returned alone (the component renders nothing without a digest); callers place it inside their own layout. Without a digest the call is `captureException(error, undefined)`, so no `tags` at all.

### T2

- decision | placement of the ID line in the 8 screens | rendered after the retry button, inside the existing container (ErrorReport renders its own muted `<p>`); message, button and layout otherwise unchanged
- decision | tests for retry on the 4 new test files | added one retry test each (unstable_retry; `reset` for products) to cover DoD.4 for screens that had no test; they pass on the red run by design (behaviour that stays)

### T3

- decision | Retry button text key for the global error screen (no common "retry" key exists; i18n is outside Files) | reuse `cart.page.retry` ("Spróbuj ponownie"), same as the cart error screen
- decision | Red run import failure | created a null-returning stub of app/global-error.tsx so the 4 tests failed on assertions, then replaced it with the real screen

### T6

- decision | onRequestError became async; whether a rejecting flush may throw there (DoD.5 names only reportError) | wrapped in try/catch like reportError, so reporting never changes the caller's result
- decision | DSN check source | read process.env.NEXT_PUBLIC_SENTRY_DSN at call time (same as sentry.\*.config.ts), not via env.ts, so tests can stub it per case

### T7

- decision | §1.2 row "Sentry / observability" marked "Faza 3" (line ~66) | Row removed from the "Świadomie odkładamy" table, since Sentry is no longer deferred; the Storybook row stays.
- decision | §16 roadmap row "Sentry" marked "(Faza 3)" (line ~2642) | Row renamed to "**Sentry (error tracking, traceId)**" with ✅ in the Faza 2 column, matching the other delivered rows.
- decision | ARCHITECTURE.md working copy had CRLF line endings, which fail `prettier --check` (.prettierrc endOfLine "lf"); the git index holds LF | Converted the working copy to LF so Verify passes; `git diff` shows only the five intended lines (autocrlf keeps the CRLF warning harmless).
- decision | §14.2 heading "Faza 3 — Sentry + co jeszcze?" and §16 "Faza 3 — ... Observability" bullet (line ~3086) also name Faza 3 | Not named by DoD.3, left unchanged; the reader may want them reworded in a later task.
- decision | §6.5 sample calls `reportError(err, { traceId })` without an import | Sample only; the import line is not added, as the spec asks for the call alone.

### Close

- final review | Minor | ARCHITECTURE.md:2437 | Heading still marks Sentry as Phase 3 after P1 and P2 shipped it: "### 14.2. Faza 3 — Sentry + co jeszcze?" (R16 names only §1.2 and §16, so this one was left)
- final review | Minor | ARCHITECTURE.md:3088 | The "Faza 3 — Stripe + Observability + EN + UploadThing (open scope)" list still holds "- Sentry (error tracking + traceId integration)", while the §16 roadmap (line 2641) now marks Sentry as done
- final review | Minor | README.md:142 | "Zdarzenia dostają `environment` z `VERCEL_ENV`" describes only the server; browser events take it from `NEXT_PUBLIC_VERCEL_ENV` (instrumentation-client.ts:16 `environment: process.env.NEXT_PUBLIC_VERCEL_ENV`)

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

### P2 - Sentry in the browser (built)

- Client init in `instrumentation-client.ts`, which keeps importing `zod-error-map`.
- New `app/global-error.tsx`: reports the error and shows "ID błędu: <digest>".
- The 8 existing `error.tsx` boundaries (app/admin/error.tsx, app/admin/orders/error.tsx, app/admin/orders/[number]/error.tsx, app/admin/products/(list)/error.tsx, app/account/orders/error.tsx, app/account/orders/[orderNumber]/error.tsx, app/cart/error.tsx, app/products/error.tsx) report the error to Sentry with tag `digest` and show "ID błędu: <digest>" when a digest is present. Today they take `error` but never read it and show only a translated message and a retry button. Decision (user, Q8); rejected: screens unchanged, report only. Reason: a customer's report can be found in Sentry, consistent with the toasts.
- `withSentryConfig` in `next.config.ts` uploads source maps only when `SENTRY_AUTH_TOKEN` is present at build; without it local and CI builds work as today. Decision (user, Q7); rejected: no source map upload. Reason: browser stack traces would be minified.
- Docs: `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` in README as optional, set in Vercel.
- Accepted consequence of no tunnel: some browser errors from ad-block users are lost.
- Tests: a boundary shows the digest and reports the error.
- Manual step for the user: create the source-map auth token in Sentry and set the three variables in Vercel.
