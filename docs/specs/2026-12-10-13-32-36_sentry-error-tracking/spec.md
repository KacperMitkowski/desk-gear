# Sentry error tracking with traceId (Issue #72), phase P1 - Sentry on the server

Unexpected server errors are reported to Sentry, with the traceId shown to the user as a tag.

## Goal

When a Server Action fails unexpectedly, the user sees a toast with "ID błędu: <traceId>", but neither the traceId nor the original error is recorded anywhere. If a customer reports a traceId, the maintainer (shop owner/developer) cannot find out what went wrong in production. Sentry must show unexpected server errors with their context before Stripe payments (#73) arrive.

## Requirements

- R1: For an error that is neither a `ZodError` nor an `AppError`, `toActionResult` reports the error to Sentry with a tag `traceId` equal to the traceId it returns to the user. [CHANGED - was: it creates a traceId, returns `{ type: "server", message: "errors.unexpected", traceId }`, logs nothing and discards the error]
- R2: In the same server branch, `toActionResult` always calls `console.error("[Server Action]", { traceId, err })`, with or without Sentry, as ARCHITECTURE states (D2). [CHANGED - was: it logs nothing, although ARCHITECTURE says it should]
- R3: `toActionResult` does not report a `ZodError` (validation) or any `AppError` (business or auth codes) to Sentry, and returns the same results for them as today.
- R4: An `onRequestError` hook reports errors from rendering React Server Components and from Route Handlers (today only the NextAuth handler, which has no custom error handling) to Sentry. [CHANGED - was: there is no `onRequestError`]
- R5: Each of the four errors that are swallowed today is reported to Sentry: the password-reset email send failure; the order-confirmation email send failure and order not found (runs via `after()`); the guest cart merge failure after login; the cart read failure in the header. They stay swallowed and keep their existing `console.error` calls. Users see no change: login succeeds, the header shows 0, and the order and reset flows succeed. [CHANGED - was: they are only logged with `console.error`]
- R6: `@sentry/nextjs` is initialised for the Node.js server runtime and the edge runtime, loaded from the instrumentation `register()`, which keeps importing `@/lib/validation/zod-error-map`.
- R7: `NEXT_PUBLIC_SENTRY_DSN` is an optional URL in the `client` section of the env schema and is read on both server and client (D3). A value that is not a URL fails env validation.
- R8: When `NEXT_PUBLIC_SENTRY_DSN` is not set, nothing is sent to Sentry, and dev, tests and CI behave as today: the app starts and all existing tests pass unchanged.
- R9: Each event gets `environment` from `VERCEL_ENV` (production or preview) (D4).
- R10: An event carries only the user's `id` and role from the session. It carries no email, name or IP (D5).
- R11: `NEXT_PUBLIC_SENTRY_DSN` is documented in the README (setup, and the Vercel env for Production and Preview), in ARCHITECTURE.md §14 (observability) and §15.4 (env list, replacing `SENTRY_DSN=`), and in `.env.example`.

## Out of scope

- Vercel Analytics, uptime monitoring, Axiom, PostHog, performance tracing and a staging environment.
- The unused `INTERNAL_ERROR` code of `AppError` stays untouched.
- Manual steps for the user, not code: creating the Sentry project and setting `NEXT_PUBLIC_SENTRY_DSN` in Vercel for Production and Preview.

## Must not change

- `ZodError` maps to `type: "validation"`. `AppError` maps to `type: "auth"` for the codes UNAUTHORIZED, FORBIDDEN and INVALID_CREDENTIALS, and to `type: "business"` for every other code.
- The unit test of `toActionResult`: an unknown error gives `type: "server"` with a truthy traceId.
- The register integration test: P1001 gives `server`, `errors.unexpected`, a string traceId and no fieldErrors.
- The integration tests that spy on `console.error` for the swallowed errors: cart-merge, checkout-place-order-email, order-confirmation, password-reset-request and header-cart.

## Decisions

- D1: Everything unexpected is reported. This phase covers the server part: the server branch of `toActionResult`, `onRequestError` and the four swallowed errors. Rejected: the server without the swallowed errors, or only `toActionResult`. Reason: these are all the places where unexpected errors are lost today.
- D2: `toActionResult` logs to the console in addition to reporting to Sentry, so that the traceId can be found in the Vercel logs. Rejected: Sentry only, with no console log. Reason: without a DSN the traceId would otherwise lead nowhere.
- D3: One variable, `NEXT_PUBLIC_SENTRY_DSN`, is used for both server and client. Rejected: two variables, `SENTRY_DSN` for the server and `NEXT_PUBLIC_SENTRY_DSN` for the client. Reason: the DSN is not a secret, since it ships in the client bundle anyway, and one variable is simpler.
- D4: Events are sent wherever the DSN is set. The user sets it in Vercel for Production and Preview. Dev, tests and CI have no DSN and send nothing. Rejected: Production only, or Production, Preview and local dev. Reason: preview (a Neon branch with a copy of production data, #56) is where migrations and features are tested before merge.
- D5: `sendDefaultPii: false`, and only the user's `id` and role are attached. Rejected: no user data at all, or full PII (email, IP). Reason: this is enough to find the affected account without storing personal data in Sentry.
- D6: Error tracking only: no performance tracing (`tracesSampleRate: 0`) and no Session Replay. Rejected: tracing sampled at 10% in production, or 10% tracing plus Replay for sessions with an error. Reason: the issue is about errors; tracing and Replay use up the Sentry free-tier quota, and Replay records customer sessions (privacy).
- D7: No tunnel route (`tunnelRoute`) for ad blockers. The server reports everything. Rejected: a tunnel at `/monitoring`. Reason: simplicity and cost; a tunnel is an extra route and a Vercel function invocation per event, the server reports everything anyway, and losing some browser errors is acceptable.
- D8: Tests are unit tests with `vi.mock("@sentry/nextjs")`, and no real Sentry runs in tests or CI. Rejected: only a test for `toActionResult`. Reason: every place that reports to Sentry has a test; without one a silent regression would hide errors again, which is exactly the problem of #72.

## Contracts

```
NEXT_PUBLIC_SENTRY_DSN=   # optional, URL; unset = nothing sent
```

## Constraints

- Assumed, not verified: the current `@sentry/nextjs` supports Next.js 16.2.6 and `onRequestError`, and the Sentry free tier is enough.

## Tests

Unit tests, with `@sentry/nextjs` mocked (D8). For an unknown error, `toActionResult` reports with the `traceId` tag and logs to the console. It does not report validation errors or `AppError` business and auth errors. Each of the four swallowed errors is reported.

## Phases

Shared by the phases:

- Package `@sentry/nextjs`; one optional variable `NEXT_PUBLIC_SENTRY_DSN` (decision I14); without it nothing is sent and dev, tests and CI work as today.
- Events get `environment` from `VERCEL_ENV`; DSN set in Vercel for Production and Preview (I16).
- `sendDefaultPii: false`, only `user.id` and role (I17).
- No tracing, no Session Replay, no tunnel route (I18, I19).
- Not reported: validation (`ZodError`), `AppError` business and auth errors (I11).
- Tests: unit tests with `vi.mock("@sentry/nextjs")`; no real Sentry in tests or CI (I22).
- Out of scope: Vercel Analytics, uptime monitoring, Axiom, PostHog, performance tracing, staging (I24).

### P1 - Sentry on the server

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
