Invoke the viber:spec-implementor skill to implement this plan.

# Reset hasła P2: ustawienie nowego hasła przez /reset-password

Spec: docs/\_specs/2026-12-02-15-18-06_password-reset-new-password/spec.md
Plan: C:/Users/Dell/.claude/plans/sunny-waddling-seal-of-ef5bf0d1-07a1-449d-99d5-78c5284618bc.md
Issue: #25

## Order

- Wave 1: T1, T5
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4

## Tasks

### T1 - Share password rules and texts between forms

Delivers: Registration validates the password and its confirmation with the shared rules and shows the shared error texts, exactly as before.
Covers: R1, R2, D1
Files: features/auth/schemas.ts, +features/auth/schemas.test.ts, i18n/pl/auth/login.json, i18n/pl/auth/register.json, features/auth/components/register-form.tsx, tests/e2e/register.spec.ts, tests/integration/auth-register.integration.test.ts
Blocked-by: none
TDD: none (refactor)
Tests: integration
Seam: passwordSchema, registerSchema | features/auth/schemas.test.ts
Model: sonnet
DoD:

- The shared password rules of R1 are exported from features/auth/schemas.ts and reject a password shorter than 12 characters, one without a lowercase letter, one without an uppercase letter and one without a digit, and accept one meeting all four.
- The shared confirmation-match rule of R1 reports a mismatch on the confirmPassword path, and registerSchema is built from both shared rules with the same results as today.
- The three texts of R2 sit in the shared auth errors of i18n/pl/auth/login.json, are gone from register.errors in i18n/pl/auth/register.json, and the register form shows them on the same fields as today (tests/e2e/register.spec.ts and tests/integration/auth-register.integration.test.ts pass unchanged).
  Verify: npx vitest run --project=unit features/auth/schemas.test.ts => all tests pass

### T2 - Reset the password through resetPasswordAction

Delivers: Calling resetPasswordAction with a valid token and a valid new password replaces the password and burns the token; an invalid token or invalid values change nothing.
Covers: R1, R4, R8, R9, R11, D3, D6
Files: features/auth/schemas.ts, features/auth/schemas.test.ts, lib/errors/app-error.ts, lib/errors/app-error.test.ts, i18n/pl/common/errors.json, +features/auth/services/reset-password.service.ts, features/auth/actions.ts, +tests/integration/password-reset-new-password.integration.test.ts, ARCHITECTURE.md
Blocked-by: T1
TDD: required
Tests: integration
Seam: resetPasswordAction | tests/integration/password-reset-new-password.integration.test.ts, features/auth/schemas.test.ts, lib/errors/app-error.test.ts
Hard: security of the token check (R4) and atomicity of the three writes of R9 in one transaction.
Model: opus
DoD:

- resetPasswordAction with a valid token (R4) and valid values returns { redirectTo: "/login" }; afterwards the stored hash matches the new password and not the old one, that token has usedAt set and the user's other reset tokens are gone (R9).
- An expired token returns the business error INVALID_RESET_TOKEN with the R11 message and leaves the password hash unchanged.
- A used token returns INVALID_RESET_TOKEN with the R11 message and leaves the password hash unchanged.
- An unknown token returns INVALID_RESET_TOKEN with the R11 message and leaves the password hash unchanged.
- The token check the page uses reports a token valid only under the conditions of R4, and invalid for an unknown, expired or used token.
- resetPasswordSchema built from the shared rules of R1 rejects an empty token, a password breaking R1 and a confirmation that does not match (error on confirmPassword), and resetPasswordAction given such values returns fieldErrors per field and changes nothing (R8).
- INVALID_RESET_TOKEN is a business AppError code whose message in i18n/pl/common/errors.json is the R11 text.
- ARCHITECTURE.md describes resetPasswordAction as in Contracts and lists INVALID_RESET_TOKEN among the error codes.
  Verify: npx vitest run --project=integration tests/integration/password-reset-new-password.integration.test.ts => all tests pass

### T3 - Show the invalid-link screen on /reset-password

Delivers: Opening /reset-password with a missing or invalid token shows "Link jest nieprawidłowy lub wygasł" with "Wyślij nowy link" to /forgot-password inside the auth card with the reset page header and bottom link.
Covers: R3, R4, R5, R7, D5, D7
Files: +app/(auth)/reset-password/page.tsx, i18n/pl/auth/password-reset.json, features/auth/components/auth-header.tsx, features/auth/components/auth-header.test.tsx, features/auth/components/auth-switch-link.tsx, features/auth/components/auth-switch-link.test.tsx, tests/e2e/password-reset.spec.ts
Blocked-by: T2
TDD: required
Tests: unit
Seam: /reset-password | tests/e2e/password-reset.spec.ts, features/auth/components/auth-header.test.tsx, features/auth/components/auth-switch-link.test.tsx
UI: layout-spacing, components-states, accessibility
Model: sonnet
DoD:

- /reset-password?token=zly shows "Link jest nieprawidłowy lub wygasł" and a link "Wyślij nowy link" to /forgot-password instead of a form (R5).
- /reset-password without a token shows the same message and link (R5).
- On /reset-password the auth card shows no tabs, AuthHeader shows the subtitle of D5 and AuthSwitchLink shows "Wróć do logowania" leading to /login (R7), while /login, /register and /forgot-password keep their header and link.
- A logged-in user opening /reset-password is redirected to / (R3).
  Verify: npx playwright test tests/e2e/password-reset.spec.ts => all tests pass

### T4 - Set a new password in the /reset-password form

Delivers: With a valid token the user fills in the new password twice, submits, sees the success toast and lands on /login, or sees the R11 toast while the form stays when the token went bad meanwhile.
Covers: R1, R2, R6, R8, R10, R12, D2, D4
Files: +features/auth/components/reset-password-form.tsx, app/(auth)/reset-password/page.tsx, i18n/pl/auth/password-reset.json, ARCHITECTURE.md
Blocked-by: T2, T3
TDD: none (shape)
Tests: none
Seam: none
UI: forms, components-states, accessibility
Model: sonnet
DoD:

- With a valid token /reset-password shows the fields "Nowe hasło" and "Powtórz hasło" with the placeholders of R6, the token carried unseen (D2), and the button "Zmień hasło" reading "Zapisywanie…" while submitting.
- Submitting values that break R1 shows the shared error texts of R2 on the corresponding fields and calls nothing that changes the password (R8).
- A successful submit shows the toast "Hasło zostało zmienione. Zaloguj się nowym hasłem" and navigates to /login without signing in (R10).
- A submit answered with INVALID_RESET_TOKEN shows the R11 message as a toast and the form stays on screen (R12, D4).
- The /reset-password item of the ARCHITECTURE.md checklist is ticked.
  Verify: npx tsc --noEmit => no errors

### T5 - Document the Resend variables for Vercel in README

Delivers: The README's Vercel production environment table lists RESEND_API_KEY and EMAIL_FROM as R13 describes.
Covers: R13, D8
Files: README.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:

- The Vercel production environment table in README.md has a RESEND_API_KEY row and an EMAIL_FROM row with the content of R13.
  Verify: npx prettier --check README.md => no formatting issues
