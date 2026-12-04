# #47 Checkout, phase P1 - order placing action and thank-you page

Issue #47 "Checkout: stepper + "Fake PAID" + strona thank-you", phase P1 only: a server action that places the order and the thank-you page. Phase P2 is a later run on the same branch.

## Goal

A customer, guest or logged-in, has a cart but cannot place an order: `/checkout` is a static placeholder ("Składanie zamówień będzie dostępne wkrótce."). The `placeOrder` service from #46 already creates a PAID ("Fake PAID") order in one transaction, decrements stock and deletes the cart, but nothing calls it, and it leaves input validation and cookie handling to the checkout action. Without this, the shop cannot take a single order.

## Requirements

- R1: A new server action `placeOrderAction` places an order for the current cart owner by calling `placeOrder` and returns an `ActionResult`, following the pattern of the existing cart actions (cart context first, then schema validation, wrapped by `toActionResult`).
- R2: The action accepts the input in Contracts; the country is not taken from input and every order is stored with country "Polska" (D1).
- R3: One Zod schema validates the whole input on the server before `placeOrder` is called, and is reusable by a later form:
  - leading and trailing spaces are trimmed on every text field;
  - email has a valid format;
  - fullName has 2-100 characters;
  - line1 (street with number) has 3-200 characters;
  - line2 is optional, at most 200 characters, and an empty string counts as absent;
  - city has 2-100 characters;
  - postalCode has the format `NN-NNN` (two digits, hyphen, three digits, e.g. 00-950) (D2).
- R4: Invalid input returns a validation error (`type: "validation"`) with `fieldErrors` keyed by field path, nested for address fields (e.g. the postal code under the shipping address); `placeOrder` is not called and nothing is saved.
- R5: Validation messages come from the global zod error map and i18n; the postal code format error has a Polish message.
- R6: The action always passes the shipping method code `COURIER` and shipping cost 0.00 to `placeOrder` (D3, D7); the Polish name "Kurier" lives only in i18n.
- R7: The action always passes no invoice (`invoiceRequired: false`), no billing address and no VAT id.
- R8: When the cart is empty, the action returns the business error `CART_EMPTY` with the message `errors.CART_EMPTY` ("Twój koszyk jest pusty") and no order is created.
- R9: When an item is unavailable in the requested quantity, the action returns the business error `ORDER_ITEM_UNAVAILABLE` with the message `errors.ORDER_ITEM_UNAVAILABLE` and params `{ productName, available, requested }`, and no order is created.
- R10: The action checks no role: guests and logged-in users of any role may place an order. The cart owner is the logged-in user's cart, otherwise the guest cart identified by the `__dg_guest_cart` cookie.
- R11: A logged-in user's order is saved with their `userId`.
- R12: On success for a guest, the guest cart cookie is cleared.
- R13: On success for a guest, an httpOnly cookie holding the placed order's number is set, valid 24 hours; it authorizes the thank-you page (R17). The cookie holds only the latest order number: a second guest order overwrites it with the new number and a fresh 24 hours, so the earlier order's thank-you page responds 404 (D8).
- R14: On success, the cart count in the header is refreshed so the cart badge shows 0, the same way cart actions refresh the layout.
- R15: On success, the action returns the thank-you URL `/checkout/{orderNumber}/thank-you` as data and does not redirect itself, like the auth actions return a redirect target.
- R16: A new page `/checkout/[orderNumber]/thank-you`, with its route constant among the app routes, shows (D5):
  - the heading "Dziękujemy za zamówienie";
  - the order number;
  - the status "Opłacone";
  - the order email;
  - the shipping address;
  - the items from the order snapshots: product name, variant attributes, quantity, unit price;
  - subtotal, shipping ("Kurier", 0,00 zł) and total, formatted with `formatMoney`;
  - a link "Kontynuuj zakupy" to `/products`.
    All texts are Polish and come from i18n under the checkout namespace.
- R17: Thank-you access (D4):
  - a logged-in user sees the order only if the order's `userId` equals their user id;
  - a guest (not logged in) sees the order only if the order cookie from R13 holds this order number and has not expired;
  - in every other case (unknown number, someone else's order, missing or wrong cookie, a logged-in user opening a guest order) the page responds 404 without revealing whether the order exists.
- R18: The thank-you page reads an order by its order number together with its items (snapshots); no such read exists today.
- R19: The architecture documentation's checkout flow (section 9.1, steps 3-4) describes the action and the thank-you page as built.

## Out of scope

- The stepper form and any checkout UI form; the "Do kasy" button and the `/checkout` placeholder stay unchanged (phase P2).
- E2e tests.
- Stripe, VAT invoice, confirmation email, phone number, saved addresses, choice of shipping method, country chosen by the customer.

## Must not change

- Existing cart, auth, product and order behaviour and their tests.
- The placeholder `/checkout` page and its tests (the cart e2e spec and the cart page unit test).

## Decisions

- D1: Country fixed to "Polska"; rejected: country chosen by the customer.
- D2: Postal code must match `NN-NNN`; rejected: any text of 3-10 characters.
- D3: One fixed shipping method "Kurier" at 0,00 zł with no choice; rejected: Kurier at 14,99 zł, and a choice between Kurier 14,99 zł and Odbiór osobisty 0 zł.
- D4: Logged-in access by `userId`, guest access by an httpOnly order cookie valid 24 hours; rejected: guest sees the page only once with the cookie deleted on first view, and a random token in the URL stored in a new column.
- D5: The thank-you page lists the ordered items; rejected: a page with only number, status, email and total.
- D6: Tests on the real database for the action and thank-you access, unit tests for the schema; see Tests.
- D7: The courier shipping method code is `COURIER`; rejected: `courier`, `Kurier`.
- D8: The guest order cookie holds only the latest order number; rejected: a list of all order numbers from the last 24 hours.

## Contracts

Action input:

```ts
{
  email: string
  shippingAddress: {
    fullName: string
    line1: string
    line2?: string
    city: string
    postalCode: string // NN-NNN
  }
}
```

Action result on success: `ActionResult` whose data is the thank-you URL `/checkout/{orderNumber}/thank-you`.

Route: `/checkout/[orderNumber]/thank-you`.

## Constraints

- CI coverage thresholds hold: global 60% lines, services 80% lines, actions 80% lines.
- The order cookie is httpOnly and expires after 24 hours (R13).

## Tests

Integration tests on the real database (vitest project `integration`, unique keys per file and own purge before and after, as existing integration tests do) at the action and thank-you page seams cover R4, R8, R9, R11-R13 and R17; session and cookies are mocked as in existing action tests. Unit tests cover the schema rules of R3.

## Phases

Shared facts:

- Validation: email valid format; fullName 2-100 chars; line1 3-200; line2 optional up to 200; city 2-100; postalCode `NN-NNN`; country fixed "Polska"; spaces trimmed. Same schema on server and in the form.
- Shipping: one method "Kurier", 0,00 zł, no choice; no invoice and no billing address.
- Thank-you page `/checkout/{orderNumber}/thank-you`: logged-in user sees only an order with their userId; guest only with an httpOnly cookie holding that order number, valid 24 h, set when placing; everything else 404.
- Out of scope: Stripe, VAT invoice, confirmation email, phone, saved addresses, shipping choice, a second e2e for a logged-in user.

### P1 - Akcja składania i strona thank-you

- `placeOrderAction` validates the whole input with the shared schema; invalid input returns field errors and does not call `placeOrder`.
- `CART_EMPTY` and `ORDER_ITEM_UNAVAILABLE` come back as business messages (texts from errors.json).
- On success: guest cart cookie cleared, guest gets the order cookie (24 h), header cart count refreshed to 0, action returns the thank-you URL.
- Thank-you page shows heading "Dziękujemy za zamówienie", number, status "Opłacone", email, shipping address, items from snapshots, subtotal, shipping, total, link "Kontynuuj zakupy" to /products.
- Thank-you access as in the shared facts, else 404.
- Integration tests of the action and of thank-you access; unit tests of the schema.

### P2 - Stepper i wejście do kasy

- "Do kasy" active only when all cart items are available; otherwise disabled with text "Usuń z koszyka niedostępne produkty, aby przejść do kasy." (cart page unit test changes).
- `/checkout` redirects to `/cart` when the cart is empty or has an unavailable item.
- One page `/checkout`, one RHF form with the shared Zod schema, steps rendered conditionally: 1 Kontakt (email), 2 Adres, 3 Podsumowanie; step bar returns to a completed step; "Dalej" validates only the current step's fields and blocks with field messages; data kept when going back; page refresh starts at step 1; ARCHITECTURE.md §19 open decision closed.
- Logged-in user gets the account email prefilled (editable).
- Summary step shows items, subtotal, "Kurier: 0,00 zł" and total.
- "Zamawiam i płacę" disabled while submitting; a business error shows the message on the summary step with a link "Wróć do koszyka", form data kept; success redirects to thank-you.
- New e2e `tests/e2e/checkout.spec.ts` ("guest checkout", Gate Fazy 2); `cart.spec.ts` placeholder test ends at the visible "Kontakt" step; placeholder page and its texts removed.
