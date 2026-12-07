# Order confirmation access by user id or guest order cookie

Status: accepted (2026-12-04)

The thank-you page is addressed by the order number, which is sequential and guessable (built from a database sequence), so the number alone must not grant access to an order's email, address and items. A logged-in user sees an order only when its userId is theirs; a guest sees it only while an httpOnly cookie set by the checkout action holds that order number, valid 24 hours, and every other case answers 404 without revealing whether the order exists. This keeps the order table unchanged and ties guest access to the browser that placed the order.

Rejected: a random access token in the thank-you URL stored in a new order column - it needs a schema change and a secret that leaks with every shared or logged URL, while the cookie never leaves the browser.

Consequences: a guest loses access to the confirmation after 24 hours, on another device or after a later guest order overwrites the cookie, and there is no other way back to it until order lookup by email or account exists.
