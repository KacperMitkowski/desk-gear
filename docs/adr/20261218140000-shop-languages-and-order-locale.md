# Shop languages and the order locale

Status: accepted (2026-12-18)

The shop language is kept in the `__dg_locale` cookie and not in the URL, so every page keeps one address whatever the language. A visitor without the cookie gets the language from `Accept-Language`, and that detection writes no cookie. An order stores the language of the request that placed it in `Order.locale` ("pl" or "en"), for signed-in and guest customers alike, and a later change of the shop language does not change it. The confirmation email sent from the Stripe webhook, which has no customer cookie, the status email sent whatever the language of the admin who changes the status, the invoice PDF and the Stripe checkout session all use the order's locale; the password-reset email uses the language of the request that asked for the reset. The admin panel stays Polish whatever the language, and its server code uses the Polish translator and formatters explicitly. Where an English text is missing, the Polish text is shown in its place and a warning goes to the console.

Changes from the older ADRs: the two older ADRs, 20261218122320-own-money-date-formatters and 20261218110932-synchronous-explicit-locale-translator, keep their decisions, since their callers still pass the locale. What changes is the value passed. Money and dates in emails and in the invoice PDF are no longer always Polish, and they follow the order's locale, where both older ADRs had them fixed in Polish. The password-reset email follows the request language instead of being fixed in Polish.

Rejected: a `locale` column on `User`, updated when the customer changes the language, since an order would then follow later changes; and the invoice in the language of the current cookie, since the same invoice would come out differently for each visitor.

Consequences: a customer who switches the shop language after ordering still gets that order's emails and invoice in the language of the order. The column is required and has the database default "pl", and existing orders get "pl" in the migration, so an order written by the previous app version during a deploy, before the new version starts, is Polish.
