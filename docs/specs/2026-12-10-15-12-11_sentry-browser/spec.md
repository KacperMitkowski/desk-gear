# Sentry error tracking - P2: Sentry in the browser

Browser errors and error screens reported to Sentry, error screens showing an error ID, source maps uploaded at build, server events flushed. This PR closes issue #72.

## Goal

P1 (built, merged in PR #80) reports unexpected server errors to Sentry, but errors in the browser and errors shown by the error screens are still invisible: the screens receive the error, never read it, show no ID, and nothing reports them. The maintainer cannot connect a customer's report of an error screen to a Sentry event. On the Vercel Node runtime some server events can also be lost, because the SDK does not flush them by itself.

## Requirements

- R1: With `NEXT_PUBLIC_SENTRY_DSN` set, unexpected errors in the browser are reported to Sentry; without it nothing is sent and dev, tests and CI work as today. The browser keeps loading the Polish Zod error map. [CHANGED - was: errors in the browser are invisible; the client instrumentation only loads the Zod error map]
- R2: Browser events are sent with `sendDefaultPii: false`, without tracing (`tracesSampleRate: 0`), without Session Replay and without a tunnel route, and take `environment` from `NEXT_PUBLIC_VERCEL_ENV` (assumed, not verified: Vercel exposes it to Next.js projects; the browser has no `VERCEL_ENV`).
- R3: Browser events pass through the same scrubbing as server and edge events (P1): no request headers, cookies or query string, `token=` values redacted in the URL and in breadcrumb messages and arguments.
- R4: Browser events carry no user; the `digest` tag links them to the server event.
- R5: The build does not warn about a missing `onRouterTransitionStart` export of the client instrumentation; router transitions are reported through the SDK's `captureRouterTransitionStart`.
- R6: Each of the 8 existing error screens (admin dashboard, admin orders list, admin order details, admin products list, account orders list, account order details, cart, products) reports the shown error to Sentry, with tag `digest` when the error has a digest; an error without a digest is still reported, without any tag. [CHANGED - was: the screens take `error` but never read it and nothing reports them]
- R7: Each of the 8 error screens shows the line "ID błędu: <digest>" when the error has a digest, and no ID line without one. Their message, retry button, texts and layout stay as they are. [CHANGED - was: the screens show only a translated message and a retry button]
- R8: A new root global error screen exists. It renders its own document (`<html lang="pl" className="dark">` and `<body>`) with the global styles, shows centred the message `errors.unexpected`, the ID line of R7 when a digest is present, and a "Spróbuj ponownie" retry button calling `unstable_retry`, in the style of the other error screens; it reports the error as in R6. `unstable_retry` is assumed (not verified) to be available there as in the other screens. [CHANGED - was: there is no root global error screen]
- R9: The ID line of R7 and R8 comes from the new i18n key `errors.errorId` with value "ID błędu: {id}" in the `errors` namespace.
- R10: When `SENTRY_AUTH_TOKEN` is present at build, the build creates a release, uploads the browser source maps to Sentry and then deletes them from the public build output; without it local and CI builds succeed as today (the plugin warns and skips release and upload).
- R11: The build configuration reads org, project and auth token from `SENTRY_ORG`, `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN`, is silent outside CI and sends no telemetry.
- R12: With a DSN set, `reportError` and `onRequestError` (P1) wait for `Sentry.flush(2000)` after reporting; without a DSN they do not flush. [CHANGED - was: no flush, so an event can be lost when the function freezes after the response]
- R13: README documents `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` and `SENTRY_PROJECT` as optional, set in Vercel.
- R14: ARCHITECTURE §14.2 no longer lists "Performance: TTFB na PDP, PLP (samplowane)". [REMOVES - reason: there is no tracing]
- R15: The `toActionResult` sample in ARCHITECTURE §6.5 shows `await reportError(err, { traceId })` in its unknown-error branch right after `console.error("[Server Action]", { traceId, err })`, as the real `toActionResult` does. [CHANGED - was: the unknown-error branch generates `traceId` with `crypto.randomUUID()`, logs with `console.error("[Server Action]", { traceId, err })` and returns `{ status: "error", error: { type: "server", message: "errors.unexpected", traceId } }`, with no report call]
- R16: ARCHITECTURE §1.2 (line ~66) and the roadmap in §16 (line ~2642) no longer mark Sentry as "Faza 3". [CHANGED - was: Sentry marked as "Faza 3"]
- R17: The auth actions test "po udanym scaleniu nic nie raportuje" is removed. [REMOVES - reason: it proves no requirement]

## Out of scope

- The toasts showing "ID błędu: <traceId>", including their three i18n keys and the hard-coded literal in the 5 components (forgot-password, login, register, reset-password forms and cart item quantity).
- A client-side session (`SessionProvider`, `useSession`, `next-auth/react`).
- Public source maps.
- Creating the source-map auth token in Sentry and setting the three variables of R13 in Vercel: a manual step for the user.

## Must not change

- The existing assertions of the 4 admin error-screen tests: the Polish message and retry called once.
- Every error screen's message and retry button; the products error screen keeps `reset`.
- The toasts and their tests asserting "ID błędu: …" (admin order status actions, admin product form at two places, checkout form).
- Local and CI builds without any SENTRY variable.
- All P1 tests.

## Decisions

- D1: The browser uses the same `beforeSend: scrubEvent` and `beforeBreadcrumb: scrubBreadcrumb` as server and edge (R3). Rejected: rely only on the SDK's own filter (which already replaces `token` in `request.url` but adds `Referer`/`User-Agent` headers). Reason: one scrubbing policy for server, edge and browser.
- D2: Browser events carry no user (R4). Rejected: add `SessionProvider` and attach id and role in the browser. Reason: no client session exists and adding one is out of proportion.
- D3: The error screens report and show the ID (R6, R7). Rejected: screens unchanged, report only. Reason: a customer's report can be found in Sentry, consistent with the toasts.
- D4: One shared client component reports the error with tag `digest` after rendering and renders the ID line; the 8 screens and the global error screen use it. Rejected: the same code copied into 9 files with a test each. Reason: one place for the behaviour.
- D5: New key `errors.errorId` only for the error screens (R9); the toasts stay as they are. Rejected: also move the 5 hard-coded toasts to the new key. Reason: keep the change to the error screens.
- D6: The global error screen has a retry button (R8). Rejected: no retry, a link to the home page instead. Reason: consistent with the other error screens.
- D7: Source maps are uploaded only with `SENTRY_AUTH_TOKEN` (R10). Rejected: no source-map upload. Reason: browser stack traces would be minified.
- D8: Source maps are deleted from the public build after upload, the SDK default (R10). Rejected: keep them public (`deleteSourcemapsAfterUpload: false`). Reason: the source code is not exposed publicly, while Sentry still shows readable stack traces.
- D9: Server reporting flushes (R12). Rejected: accept losing some server events. Reason: on the Vercel Node runtime automatic flushing only happens through `waitUntil`, a no-op outside the edge runtime.
- D10: Export `onRouterTransitionStart` (R5). Rejected: `suppressOnRouterTransitionStartWarning: true` in the build configuration. Reason: the SDK convention, one line.
- D11: P2 also fixes the P1 leftovers (R14-R17). Rejected: only ARCHITECTURE; out of scope.

## Contracts

i18n, namespace `errors`:

```json
{ "errorId": "ID błędu: {id}" }
```

Build-time environment variables, all optional, set in Vercel:

```
SENTRY_AUTH_TOKEN   # enables release creation and source-map upload
SENTRY_ORG
SENTRY_PROJECT
```

## Constraints

- `@sentry/nextjs` stays on 10.x (pinned ^10.78.0 in P1, because v11 removed `sendDefaultPii`).
- With R12, a response after an unexpected server error can be delayed by up to 2 seconds; ordinary requests are unchanged.
- Without a tunnel route, some browser errors from ad-block users are lost (accepted).

## Tests

Unit tests (Vitest, component render) with `@sentry/nextjs` mocked, no real Sentry in tests or CI: the shared error-report component reports and shows the digest, and without a digest reports and shows no ID line; each of the 8 error screens shows the digest. Today only the 4 admin screens have tests; the cart, products and both account screens have none.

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
