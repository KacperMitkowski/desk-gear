# Reset hasła + integracja Resend (issue #25), faza P1

Requesting a password reset: the /forgot-password page, a reset token and the reset email sent through Resend.

## Goal

A user who forgot their password cannot recover it: the app has no password reset flow and sends no transactional email. The login form already links to a reset page that does not exist (404). This phase lets the user request a reset and receive a reset link by email.

## Requirements

- R1: The "Przypomnij hasło" link on the login form keeps its text and leads to a working /forgot-password page. [CHANGED - was: the link pointed to /forgot-password, which returned 404]
- R2: /forgot-password uses the existing auth layout (header, card, footer) and shows a form with one email field labelled "Adres email" and a submit button.
- R3: The email field uses the same email rule as the login form; an invalid email format returns a validation error shown on the field, as in login.
- R4: After a successful submit the form in the card is replaced by the message "Sprawdź skrzynkę. Jeśli konto z adresem {email} istnieje, wysłaliśmy link do zmiany hasła. Link jest ważny 60 minut." followed by a link "Wróć do logowania" to /login; {email} is the address the user typed.
- R5: For any valid email the request returns success, whether an account with that email exists or not, so the response never reveals account existence.
- R6: For an email with no account, no token is created and no email is sent; the request still returns success (R5).
- R7: For an email with an account, matched case-insensitively, a reset token is created: the raw token is 32 cryptographically random bytes encoded for use in a URL; the database stores only its SHA-256 hash; the expiry is the request time plus 60 minutes.
- R8: A new request deletes all previous reset tokens of that user before creating the new one, so only the latest link works.
  - Given a user who already requested a reset, When they request again, Then exactly one token exists for them and only the newest link is valid.
- R9: The reset email, in Polish, goes from the sender in EMAIL_FROM to the user's email address and contains a button with the reset link, the information that the link is valid 60 minutes, and the sentence that if it was not you, ignore this message. The link has the form given in Contracts; its target page does not exist in this phase.
- R10: The email is sent through Resend only when RESEND_API_KEY is set. When NODE_ENV is not "production", the reset link is additionally always logged to the server console.
- R11: If Resend returns an error or throws, the error is logged on the server, the request still returns success, and the created token stays in the database.
- R12: RESEND_API_KEY and EMAIL_FROM are optional but must be set together, and both are required when NODE_ENV is "production"; the example env file lists both (see Contracts).
- R13: On /forgot-password the auth card tabs are not shown, the auth header shows the subtitle "Nie pamiętasz hasła? Wyślemy Ci link do zmiany", and the auth switch link shows "Wróć do logowania" leading to /login. [CHANGED - was: every path other than /register was treated as login]
- R14: A logged-in user opening /forgot-password is redirected to /.

## Out of scope

- Rate limiting of reset requests: no limiter exists in the repo; recorded as a risk for a separate issue.
- Invalidating existing JWT sessions after a reset (ARCHITECTURE.md §7.5 accepts this).
- Automatic sign-in after a reset.

## Must not change

- Login, registration and their tests.
- The existing pages of the auth route group.
- The auth header, card tabs and switch link on /login and /register.

## Decisions

- D1: After submit the card shows the confirmation message (R4); rejected: a toast and redirect to /login, because the user would lose the context of what to do next.
- D2: The request always returns success for a valid email (R5), per ARCHITECTURE.md §7.6.
- D3: The token is valid 60 minutes (R7), per ARCHITECTURE.md §7.6; rejected: 30 minutes and 24 hours.
- D4: A new request removes the user's previous tokens (R8); rejected: every link valid until it expires.
- D5: The email template is a React component built with @react-email/components and passed to Resend through its `react` option; rejected: a plain HTML string.
- D6: Resend is called only when the key is set, with the link always logged outside production (R10); rejected: never calling Resend in dev, and always requiring Resend in dev.
- D7: A Resend failure still returns success (R11); rejected: returning a server error, because it would reveal that the account exists.
- D8: The email env vars are optional together and mandatory in production (R12); rejected: always required, because it would break dev and CI.
- D9: /forgot-password has its own look in the shared auth components (R13); rejected: the page looking like login.
- D10: The /forgot-password header subtitle text (R13); rejected: "Odzyskaj dostęp do konta".
- D11: Integration tests run on a real Postgres with Resend mocked at the HTTP level; rejected: mocking Prisma as the existing registration integration test does.

## Contracts

Server action, input and result:

```
requestPasswordResetAction({ email: string }) -> ActionResult
  invalid email format -> validation error with fieldErrors.email
  any valid email      -> success
```

Reset link in the email (AUTH_URL is the existing required env var; the path comes from the new RESET_PASSWORD route constant):

```
${AUTH_URL}/reset-password?token=<raw token>
```

Server env vars, added to the example env file:

```
RESEND_API_KEY=
EMAIL_FROM="Desk Gear <onboarding@resend.dev>"
```

## Constraints

- Stack: Next.js 16, Prisma, Auth.js with JWT and Credentials, env validated with @t3-oss/env-nextjs and zod 4; email through the npm package resend.
- The form follows the login form: react-hook-form with zodResolver, validation mode "onSubmit", native browser validation off, the shared form text input and submit button components.
- The validation schema is { email: z.email() }, the same email rule as the login schema.
- The action follows ARCHITECTURE.md §3.2: zod parse of the input, then the service, then the result, wrapped in toActionResult; a thin service may call Prisma directly without a repository, as the registration service does.
- The env pair rule (R12) uses the same superRefine pattern as ADMIN_SEED_EMAIL/ADMIN_SEED_PASSWORD.
- The existing, migrated PasswordResetToken model is used as is (id, userId, unique tokenHash, expiresAt, nullable usedAt, cascade delete with User, indexes on userId and expiresAt, no createdAt); no migration is added.
- User email matching relies on the citext email column (R7).
- Paths come from the shared route constants: the login link uses FORGOT_PASSWORD, the email link uses a new RESET_PASSWORD ("/reset-password").
- The logged-in redirect (R14) is done in the async page with auth() and redirect, as the register page does.
- All texts of the reset feature live in a new password-reset message file merged into the `auth` messages like the login and register files, and are read through t().
- The sender onboarding@resend.dev only delivers to the Resend account owner's address and a vercel.app domain cannot be verified; this is enough for the manual production test from the DoD.

## Tests

Server behaviour (R5-R11) at the integration layer: the node integration project on a real Postgres from DATABASE_URL, cleaning up a fixed test email before and after the suite, with Resend mocked by an MSW handler for POST https://api.resend.com/emails while unhandled requests fail. The page flow (R1, R4) at the e2e layer with Playwright and Polish locators, using a non-existent email. Unit tests, if any, go in the jsdom unit project next to the code.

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
