# Reset hasła + integracja Resend (GitHub issue #25), faza P2

Issue #25, phase P2: setting a new password through the reset link sent in P1.

## Goal

A user who requested a password reset receives an email with a link to /reset-password carrying a raw token, but that page does not exist today and returns 404, so the user cannot finish the reset. This phase lets the user set a new password through that link and then sign in with it.

## Requirements

- R1: The password rules (at least 12 characters, at least one lowercase letter a-z, one uppercase letter A-Z and one digit 0-9) and the check that the confirmation matches the password (error shown on the confirmation field) are one shared set of rules used by both registration and password reset; registration keeps exactly the same validation and the same error messages.
- R2: The password validation error texts ("Hasło musi mieć co najmniej 12 znaków", "Hasło musi zawierać wielką literę, małą literę i cyfrę", "Hasła muszą być takie same") live in one shared place together with the rules of R1 and are shown by both the register form and the reset form (D1).
- R3: The page /reset-password exists inside the auth layout and reads the `token` query parameter; a logged-in user opening it is redirected to /, as on /register and /forgot-password. [CHANGED - was: /reset-password returned 404]
- R4: A token is valid when a stored reset token exists whose hash equals the SHA-256 hex digest of the raw token, whose expiry is later than now and which has not been used; otherwise (unknown, expired or used) it is invalid.
- R5: On entry the page checks the token (R4); a missing or invalid token shows, instead of the form, the message "Link jest nieprawidłowy lub wygasł" and a link "Wyślij nowy link" to /forgot-password.
- R6: A valid token shows a form with two password fields, "Nowe hasło" (placeholder "Utwórz nowe hasło") and "Powtórz hasło" (placeholder "Wprowadź hasło ponownie"), and a submit button "Zmień hasło" that reads "Zapisywanie…" while submitting; the form validates on submit and the token is carried by the form without being a visible field (D2).
- R7: On /reset-password the auth card tabs are not shown, the header subtitle reads "Ustaw nowe hasło do swojego konta" and the bottom link reads "Wróć do logowania" and leads to /login (D5).
- R8: Submitting values that break R1 or an empty token changes nothing and shows the validation errors on the corresponding fields.
- R9: Submitting a valid new password with a valid token, as one atomic operation: replaces the user's password hash with a hash of the new password, marks that token as used now, and deletes the user's other reset tokens.
- R10: After R9 the form shows the toast "Hasło zostało zmienione. Zaloguj się nowym hasłem" and navigates to /login; the user is not signed in automatically.
- R11: Submitting with an invalid token (R4) leaves the password unchanged and fails with the business error INVALID_RESET_TOKEN, message "Link jest nieprawidłowy lub wygasł. Poproś o nowy link.", the same for every cause (D3).
- R12: When the token becomes invalid between page load and submit, the form shows the R11 error as a toast and stays on screen (D4).
- R13: The README's production environment table for Vercel lists RESEND_API_KEY (a Resend key with Sending access permission) and EMAIL_FROM ("Desk Gear <onboarding@resend.dev>", which without a verified own domain delivers only to the Resend account owner's address) (D8).

## Out of scope

- Rate limiting.
- Invalidating existing JWT sessions after a reset.
- Automatic sign-in after a reset.

## Must not change

- Login, registration (same rules and messages, R1) and the P1 forgot-password flow, with all their tests.
- /login, /register and /forgot-password look and behave as today.

## Decisions

- D1: The password validation error texts are moved out of the registration texts into a shared place reused by both forms (R2). Decided by the user.
- D2: The reset form has a new password field and a confirmation field; rejected: a single password field, and a visible list of password requirements; reason: two fields are consistent with registration, which already has a password and a confirmation with the same error messages, the confirmation protects against a typo that would lock the user out, and a requirements list would be a new UI element that exists nowhere else in the app. Decided by the user.
- D3: Unknown, expired and used tokens produce one error with no distinction of cause (R11). Decided by the user.
- D4: A token that expires between page load and submit is reported as a toast while the form stays (R12); rejected: switching the card to the invalid-link screen of R5; reason: a toast follows the pattern of every auth form, which shows business errors as toasts, this rare case does not justify a separate form state, and the R11 message already tells the user to request a new link. Decided by the user.
- D5: The subtitle on /reset-password is "Ustaw nowe hasło do swojego konta" (R7). Decided by the user.
- D6: Integration tests cover a valid, an expired, a used and an unknown token (see Tests). Decided by the user.
- D7: E2E covers only the invalid-link screen for a bad token and for a missing token; rejected: a full-reset e2e that inserts a token into the database; reason: the full reset path is covered by the integration tests on the real Postgres (D6), the project's e2e tests do not touch the database directly, and inserting tokens from the e2e tests would tie them to the internal token hashing format. Decided by the user.
- D8: The README environment entries left over from P1 are added in this phase (R13). Decided by the user.

## Contracts

```
GET /reset-password?token=<raw token>

resetPasswordAction({ token: string /* non-empty */, password: string, confirmPassword: string })
  success          -> { redirectTo: "/login" }
  validation error -> fieldErrors per field (R8)
  invalid token    -> business error INVALID_RESET_TOKEN (R11)
```

- New error code INVALID_RESET_TOKEN with its message in the common error translations (R11).

## Constraints

- The reset token format and storage are those built in P1; the reset token model is used as is, with no migration.
- The new password hash uses bcryptjs with 12 salt rounds, the same as registration.
- The three writes of R9 happen in one database transaction.
- The texts of the feature live in the existing password-reset translation namespace.

## Tests

- Integration tests on the real Postgres database (configured by DATABASE_URL, a fixed test email cleaned before and after the suite, as the existing password-reset request integration test does), at the reset action: a valid token changes the hash (the new password matches, the old one does not), marks the token used and deletes the other tokens; an expired, a used and an unknown token each return INVALID_RESET_TOKEN with the hash unchanged (D6).
- E2E in the existing password-reset e2e suite: /reset-password?token=zly and /reset-password without a token both show "Link jest nieprawidłowy lub wygasł" with a link to /forgot-password (D7).
- Unit tests for the shared password rules and the reset password validation.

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
