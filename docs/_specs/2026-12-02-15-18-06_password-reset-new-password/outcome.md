# Outcome: Reset hasła P2: ustawienie nowego hasła przez /reset-password

Issue: #25

## Tasks

- T1 - Share password rules and texts between forms: done 8e504df
- T2 - Reset the password through resetPasswordAction: done 04339a5
- T3 - Show the invalid-link screen on /reset-password: done 34bf0bf
- T4 - Set a new password in the /reset-password form: done d0a1d9a
- T5 - Document the Resend variables for Vercel in README: done d5eb478

## Phases

Shared facts:

- ROUTES.RESET_PASSWORD in lib/routes.ts.
- Texts in i18n/pl/auth/password-reset.json merged in i18n/messages.ts.
- PasswordResetToken model used as is, no migration.
- Out of scope: rate limiting, JWT session invalidation, auto sign-in after reset.

### P1 - Prośba o reset (/forgot-password + Resend) (built)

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
