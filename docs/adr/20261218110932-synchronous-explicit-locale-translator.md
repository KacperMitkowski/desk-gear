# Synchronous translator with an explicit locale outside the request language

Status: accepted (2026-12-18)

Partly superseded by [shop languages and the order locale](20261218140000-shop-languages-and-order-locale.md): emails, the invoice PDF and Stripe line items no longer always use Polish.

Emails, the invoice PDF, Stripe line items and the server side of the admin panel need texts in a language that does not follow the visitor's request, and some of them are rendered with no visitor request at all. They take texts from one synchronous function in `i18n/`, built on next-intl's `createTranslator`, which receives the locale from its caller. Email and PDF templates are called as plain functions and their nested components render later inside Resend and react-pdf, so they cannot await a translator.

Rejected: next-intl's standard `getTranslations({ locale })` - it is asynchronous, so every email and PDF template would have to receive the translator as a parameter, and service and page tests would need a mock of `next-intl/server`.

Consequences: `getTranslations()` or `useTranslations()` without a locale in a server component of the admin panel silently follows the visitor's language, so new server code there must use this translator with Polish.
