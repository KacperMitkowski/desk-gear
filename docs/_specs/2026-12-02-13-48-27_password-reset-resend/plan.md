Invoke the viber:spec-implementor skill to implement this plan.

# Password reset request: /forgot-password page, reset token and Resend email (P1)

Spec: docs/\_specs/2026-12-02-13-48-27_password-reset-resend/spec.md
Plan: C:/Users/Dell/.claude/plans/sunny-waddling-seal-of-ef5bf0d1-07a1-449d-99d5-78c5284618bc.md
Issue: #25

## Order

- Wave 1: T1, T2
- Wave 2: T3
- Wave 3: T4
- Wave 4: T5

## Tasks

### T1 - Validate the Resend env pair in env.ts

Delivers: The app refuses to start when only one of RESEND_API_KEY and EMAIL_FROM is set, or when either is missing in production; the example env file lists both.
Covers: R12, D8
Files: env.ts, +env.test.ts, .env.example
Blocked-by: none
TDD: required
Tests: unit
Seam: env (env.ts) | env.test.ts
Model: sonnet
DoD:

- With neither RESEND_API_KEY nor EMAIL_FROM set and NODE_ENV "development", env loads and both are undefined (R12).
- With both set, env exposes both values (R12).
- With only one of the two set, env validation fails with an issue on both variables, using the superRefine pattern of ADMIN_SEED_EMAIL/ADMIN_SEED_PASSWORD (R12).
- With NODE_ENV "production" and the pair unset, env validation fails (R12).
- .env.example lists both variables as given in Contracts (R12).
  Verify: npx vitest run --project=unit env.test.ts => all tests pass

### T2 - Show forgot-password header and switch link

Delivers: On /forgot-password the auth header shows its own subtitle and the switch link shows "Wróć do logowania" leading to /login, while /login and /register look as before.
Covers: R13, D9, D10
Files: features/auth/components/auth-header.tsx, features/auth/components/auth-header.test.tsx, features/auth/components/auth-switch-link.tsx, features/auth/components/auth-switch-link.test.tsx, +i18n/pl/auth/password-reset.json, i18n/messages.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: AuthHeader, AuthSwitchLink | features/auth/components/auth-header.test.tsx, features/auth/components/auth-switch-link.test.tsx
UI: typography, components-states
Model: sonnet
DoD:

- AuthHeader on /forgot-password renders the subtitle of R13 read through t() from the new password-reset messages merged into `auth` in i18n/messages.ts.
- AuthSwitchLink on /forgot-password renders the link "Wróć do logowania" to ROUTES.LOGIN (R13).
- The existing /login, /register and default cases of both test files stay green unchanged.
  Verify: npx vitest run --project=unit features/auth/components/auth-header.test.tsx features/auth/components/auth-switch-link.test.tsx => all tests pass

### T3 - Add the /forgot-password page with the request form

Delivers: A user follows "Przypomnij hasło" from /login to /forgot-password, submits an email and sees the "Sprawdź skrzynkę" confirmation in the card; an invalid email shows a field error; a logged-in user is sent to /.
Covers: R1, R2, R3, R4, R5, R13, R14, D1, D2
Files: features/auth/components/login-form.tsx, +app/(auth)/forgot-password/page.tsx, +features/auth/components/forgot-password-form.tsx, features/auth/schemas.ts, features/auth/actions.ts, i18n/pl/auth/password-reset.json, features/auth/components/auth-card-tabs.tsx, +tests/e2e/password-reset.spec.ts
Blocked-by: T2
TDD: required
Tests: integration
Seam: /forgot-password page flow | tests/e2e/password-reset.spec.ts
UI: forms, components-states, accessibility, layout-spacing
Model: sonnet
DoD:

- Clicking "Przypomnij hasło" on /login, its text unchanged, opens /forgot-password via ROUTES.FORGOT_PASSWORD (R1).
- /forgot-password renders in the auth layout without AuthCardTabs, with the field "Adres email" and a submit button (R2, R13); the tabs stay absent because the page does not render them, and features/auth/components/auth-card-tabs.tsx keeps its /login and /register output unchanged.
- Submitting an invalid email shows the validation error on the field, from the schema of the Constraints and the fieldErrors.email of requestPasswordResetAction per Contracts (R3).
- Submitting a non-existent valid email replaces the form with the message and "Wróć do logowania" link of R4, the typed email in place of {email}; requestPasswordResetAction returns success (R5).
- A logged-in user opening /forgot-password lands on / (R14).
- All texts of the page and form come from i18n/pl/auth/password-reset.json through t().
  Verify: npx playwright test tests/e2e/password-reset.spec.ts => all tests pass

### T4 - Create the reset token for an existing account

Delivers: A reset request for an existing account stores one fresh hashed token valid 60 minutes, replacing earlier ones; a request for an unknown email stores nothing.
Covers: R5, R6, R7, R8, D3, D4, D11
Files: +features/auth/services/request-password-reset.service.ts, features/auth/actions.ts, +tests/integration/password-reset-request.integration.test.ts
Blocked-by: T3
TDD: required
Tests: integration
Seam: requestPasswordResetAction (features/auth/actions) | tests/integration/password-reset-request.integration.test.ts
Hard: security: token generation and hashing must follow R7 exactly, and the response must not reveal account existence (R5).
Model: opus
DoD:

- For an email with no account the action returns success and no PasswordResetToken row exists (R5, R6).
- For an existing account, matched case-insensitively, the action returns success and one token row exists whose tokenHash is the SHA-256 of a 32-byte URL-safe raw token and whose expiresAt is the request time plus 60 minutes (R7).
- A second request leaves exactly one token for the user, the newest (R8).
- The test runs on the real Postgres from DATABASE_URL and cleans a fixed test email before and after the suite (D11).
  Verify: npx vitest run --project=integration tests/integration/password-reset-request.integration.test.ts => all tests pass

### T5 - Send the reset email through Resend

Delivers: A reset request for an existing account sends a Polish email with the reset link through Resend when the key is set, logs the link outside production, and still succeeds when Resend fails; a request for an unknown email sends nothing.
Covers: R6, R9, R10, R11, D5, D6, D7, D11
Files: package.json, package-lock.json, lib/routes.ts, +lib/email/resend.ts, +lib/email/templates/reset-password.tsx, i18n/pl/auth/password-reset.json, features/auth/services/request-password-reset.service.ts, tests/mocks/handlers.ts, tests/integration/password-reset-request.integration.test.ts, ARCHITECTURE.md
Blocked-by: T1, T4
TDD: required
Tests: integration
Seam: requestPasswordResetAction (features/auth/actions) | tests/integration/password-reset-request.integration.test.ts
Model: sonnet
DoD:

- With RESEND_API_KEY set, a request for an existing account sends one POST to https://api.resend.com/emails, caught by the MSW handler, from EMAIL_FROM to the user's email, whose content holds the link of Contracts built from ROUTES.RESET_PASSWORD with the raw token matching the stored hash, the 60-minute validity and the ignore sentence (R9, D5).
- With RESEND_API_KEY set, a request for an email with no account sends no request to Resend, logs no reset link and returns success (R6).
- Without RESEND_API_KEY no request reaches Resend and the action still returns success (R10).
- With NODE_ENV not "production" the reset link is logged to the server console (R10).
- When Resend returns an error or the call throws, the error is logged, the action returns success and the token stays in the database (R11).
- The email texts live in i18n/pl/auth/password-reset.json and are read through t().
- ARCHITECTURE.md matches the built code: the checklist at ~2869-2881 (forgot-password schema, page, Resend client, MSW handler) is ticked, and the test tree at ~2053 names the Resend handler in the existing tests/mocks/handlers.ts instead of tests/mocks/handlers/resend.ts (R1, R10).
  Verify: npx vitest run --project=integration tests/integration/password-reset-request.integration.test.ts => all tests pass
