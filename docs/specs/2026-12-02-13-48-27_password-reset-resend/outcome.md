# Outcome: Password reset request: /forgot-password page, reset token and Resend email (P1)

Issue: #25

## Summary

Delivered: R1-R14 (T1-T5 done). A user can open /forgot-password from the login link, submit an email, and see the "Sprawdź skrzynkę" confirmation. For an existing account a hashed 60-minute token is created, the older tokens are deleted, and the reset email goes out through Resend. Unknown emails and Resend errors still return success. The Resend env pair is validated and listed in .env.example.
Not delivered: none
Spec drift: none
Next:

- Tests are FAIL. `npm run build` exits 1 on this machine because RESEND_API_KEY and EMAIL_FROM are not set in .env.local. R12 requires that failure in production, and the build passes with the pair set. The repair coder returned BLOCKED (work/blocked/test-fix.md). To fix it, set the pair in .env.local or .env.production.local, or change the spec.
- The final-review Critical finding (CI build and e2e jobs lack the Resend pair) was fixed in .github/workflows/ci.yml, which has uncommitted changes. The fix was not reviewed again. The placeholders sit on the build and e2e job envs, not at workflow level.
- Minor finding left standing: README.md:94-103 lists the Vercel production env without RESEND_API_KEY and EMAIL_FROM, so a deploy that follows it fails its build.

## Tasks

- T1 - Validate the Resend env pair in env.ts: done 0973864
- T2 - Show forgot-password header and switch link: done ea6de39
- T3 - Add the /forgot-password page with the request form: done b1a5f34
- T4 - Create the reset token for an existing account: done b3927fc
- T5 - Send the reset email through Resend: done 4ff8f7d

## Notes

### Close

- final review | Minor | README.md:94-103 | The Vercel production env table lists DATABASE*URL, DIRECT_DATABASE_URL, AUTH_SECRET, AUTH_URL and ADMIN_SEED*\* but not RESEND_API_KEY or EMAIL_FROM. env.ts now requires both in production, so a deploy that follows the README fails its build.
- final review | fixed, not reviewed again:
  - Critical | .github/workflows/ci.yml:17 | Contract | The new production rule in env.ts breaks the CI `build` and `e2e` jobs. `next build` runs with NODE_ENV=production and loads next.config.ts, which imports "./env". The CI env defines neither RESEND_API_KEY nor EMAIL_FROM, so validation fails and `npm run build` aborts. The same happens to `npm run start` in the e2e job (playwright.config.ts: `command: process.env.CI ? "npm run start" : "npm run dev"`). | Add placeholder RESEND_API_KEY and EMAIL_FROM values to the workflow-level `env:` in .github/workflows/ci.yml. The e2e suite only uses an email with no account, so Resend is never called.
    env.ts:46-47: `const productionMissing = value.NODE_ENV === "production" && !(resendKeySet && emailFromSet)` / `if (resendKeySet !== emailFromSet || productionMissing) {`
    next.config.ts:5: `import "./env"`
    .github/workflows/ci.yml:17-19: `env:` / `AUTH_SECRET: ci-secret-min-32-chars-long-pad-pad` / `AUTH_URL: http://localhost:3000` (no RESEND_API_KEY / EMAIL_FROM)
    .github/workflows/ci.yml:80: `- run: npm run build` (build job); :116: `- run: npm run build` (e2e job)
- tests | failing, the repair coder returned BLOCKED:
  - Critical | env.ts | Test | build (npm run build): "Invalid environment variables" - RESEND_API_KEY i EMAIL_FROM są wymagane na produkcji (next.config.ts fails to load, exit=1) | npm run build

## Phases

Shared facts:

- ROUTES.RESET_PASSWORD in lib/routes.ts.
- Texts in i18n/pl/auth/password-reset.json merged in i18n/messages.ts.
- PasswordResetToken model used as is, no migration.
- Out of scope: rate limiting, JWT session invalidation, auto sign-in after reset.

### P1 - Prośba o reset (/forgot-password + Resend)

- Page /forgot-password with an email field; after submit the card shows "Sprawdź skrzynkę... Link jest ważny 60 minut." with "Wróć do logowania".
- requestPasswordResetAction always returns success, also for an unknown email (then no token and no email).
- For an existing email a token is created: 32 random bytes, SHA-256 hash in DB, expiresAt = now + 60 min.
- A new request deletes the user's previous tokens.
- Email through Resend (lib/email/resend.ts, React Email template lib/email/templates/reset-password.tsx, link ${AUTH_URL}/reset-password?token=...) when RESEND_API_KEY is set; when NODE_ENV !== "production" the link is also logged to the console.
- A Resend error is logged on the server and the action still returns success.
- env.ts: RESEND_API_KEY and EMAIL_FROM required together and mandatory in production; both in .env.example.
- On /forgot-password no AuthCardTabs; AuthHeader has its own subtitle; AuthSwitchLink shows "Wróć do logowania".
- A logged-in user is redirected to /.
- Tests: integration on Postgres + MSW (existing email, unknown email, old token deleted, Resend error), e2e (link from /login, "Sprawdź skrzynkę" message).

### P2 - Ustawienie nowego hasła (/reset-password)

- passwordSchema (min 12 chars, lowercase, uppercase, digit) extracted and used by registerSchema and resetPasswordSchema (token, password, confirmPassword with the match refine on confirmPassword).
- Page /reset-password?token=... checks the token on entry; a bad, expired, used or missing token shows "Link jest nieprawidłowy lub wygasł" with a link "Wyślij nowy link" to /forgot-password instead of the form.
- resetPasswordAction with a valid token, in one Prisma transaction: new passwordHash (bcryptjs, 12 rounds), usedAt = now on the token, deletes the user's other tokens.
- An expired, used or unknown token returns AppError INVALID_RESET_TOKEN (business error, toast), message in i18n/pl/common/errors.json, no distinction of cause.
- After success: toast "Hasło zostało zmienione. Zaloguj się nowym hasłem" and router.push to /login.
- On /reset-password no AuthCardTabs; AuthHeader has its own subtitle; AuthSwitchLink shows "Wróć do logowania".
- A logged-in user is redirected to /.
- Tests: integration (valid, expired, used token), e2e (bad token message).
