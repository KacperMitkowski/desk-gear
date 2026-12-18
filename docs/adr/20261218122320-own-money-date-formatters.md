# Own money and date formatters instead of next-intl's

Status: accepted (2026-12-18)

Partly superseded by [shop languages and the order locale](20261218140000-shop-languages-and-order-locale.md): money and dates in emails and the invoice PDF no longer always use Polish.

Money and dates follow the visitor's language in the shop but stay Polish in the admin panel, emails and the invoice PDF. All of these places format through the project's own functions in `lib/money` and `lib/date`, which are told the language by their caller. One implementation then serves every place, including those where the request language is the wrong one.

Rejected: next-intl's standard `useFormatter` / `getFormatter` - emails, the invoice PDF and the server side of the admin panel would need a separate solution anyway, leaving two formatting mechanisms.

Consequences: next-intl's formatter without an explicit locale in a server component of the admin panel would silently follow the visitor's language, so new code there must use these functions with Polish.
