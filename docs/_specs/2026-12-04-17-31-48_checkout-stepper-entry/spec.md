# #47 Checkout, phase P2 - stepper i wejście do kasy

A three-step checkout form at `/checkout` and a stricter entry rule on the cart page; phase P2 of GitHub issue #47 "Checkout: stepper + "Fake PAID" + strona thank-you".

## Goal

A shopper, guest or logged-in, cannot place an order from the UI: `/checkout` is a static placeholder and nothing in the UI calls the order-placing action built in phase P1. Without a checkout form the shop cannot take orders. The cart page also lets shoppers into checkout with unavailable items in the cart, although placing such an order is always rejected as a whole (ORDER_ITEM_UNAVAILABLE).

## Requirements

- R1: On the cart page "Do kasy" is a link to `/checkout` only when every cart item is available; when any item is unavailable it is a disabled button described by the text "Usuń z koszyka niedostępne produkty, aby przejść do kasy.", which replaces the text of `cart.page.checkoutUnavailable`. An empty cart shows no "Do kasy". See D2. [CHANGED - was: a link when at least one item is available; a disabled button described by "Żaden produkt w koszyku nie jest dostępny do zamówienia." only when no item is available]
- R2: `/checkout` redirects to `/cart` when the cart is empty or has any unavailable item.
- R3: `/checkout` is one page with one form validated by the shared order schema (`email`, `shippingAddress` with `fullName`, `line1`, optional `line2`, `city`, `postalCode`; rules in Phases, shared facts). Steps are rendered conditionally in this order: 1 "Kontakt" (email), 2 "Adres" (shipping address fields), 3 "Podsumowanie". See D1.
- R4: "Dalej" validates only the current step's fields (step 1: email; step 2: the shipping address fields) and, when any is invalid, stays on the step and shows the field messages.
- R5: Data entered stays when going back to an earlier step; a page refresh starts at step 1 with no data or step kept.
- R6: Navigation buttons: step 1 "Dalej"; step 2 "Wstecz" and "Dalej"; step 3 "Wstecz" and "Zamawiam i płacę". "Wstecz" validates nothing. See D3.
- R7: A step bar shows an ordered list of the three steps with numbers and labels Kontakt, Adres, Podsumowanie; the current step has `aria-current="step"`; completed steps are buttons that go back to that step; future steps are plain text and cannot be clicked.
- R8: After any step change, focus moves to the new step's heading. See D4.
- R9: Layout: one column of the width of the login/register forms; on top the page heading "Zamówienie", then the step bar, then the current step; the same on mobile and desktop. Cart items and amounts appear only on the Podsumowanie step. See D5.
- R10: A logged-in user starts with their account email prefilled in the email field, still editable; a guest starts with an empty email.
- R11: Field labels: step 1 "E-mail"; step 2 "Imię i nazwisko" (fullName), "Ulica i numer domu" (line1), "Numer mieszkania (opcjonalnie)" (line2), "Kod pocztowy" (postalCode) with the hint "Format: 00-000", "Miasto" (city). Below the address fields a non-editable text "Kraj: Polska". See D6.
- R12: The postal code is a plain text input with no mask and numeric input mode; five digits without the hyphen are accepted and saved as `NN-NNN` (the iPhone numeric keypad has no hyphen). Autocomplete hints: email "email", fullName "name", line1 "address-line1", line2 "address-line2", city "address-level2", postalCode "postal-code". See D7.
- R13: The Podsumowanie step shows the cart items (product name, variant attributes, the quantity with the unit price, e.g. "2 × 149,00 zł", and the line total, e.g. "298,00 zł"), the subtotal, the shipping line "Kurier: 0,00 zł" and the total, money formatted with the shop's money formatter; plus the entered email and the shipping address with country "Polska", each block with a "Zmień" control going to step Kontakt or Adres respectively. See D8, D13.
- R14: "Zamawiam i płacę" submits the whole form to the order-placing action and is disabled while submitting.
- R15: On success the client replaces the current history entry with the thank-you URL returned by the action, with no toast, so browser back does not return to the form. See D9.
- R16: A business error (e.g. `CART_EMPTY`, `ORDER_ITEM_UNAVAILABLE` with params) shows its translated message on the Podsumowanie step together with a link "Wróć do koszyka" to `/cart`; form data is kept.
- R17: A validation error returned by the server sets messages on the fields addressed by the full error path joined with "." (nested paths such as `shippingAddress.city` included) and moves the form to the earliest step that has an error. See D10.
- R18: A technical error shows a toast with the error message and the description "ID błędu: <traceId>", as the register form does; form data is kept.
- R19: Validation messages resolve as in the existing forms, through the global error map and the shared error-message resolver with texts in the common errors translations; an invalid postal code shows the existing `INVALID_POSTAL_CODE` text.
- R20: All new UI texts are Polish and live in i18n: checkout texts in the checkout namespace, the cart text of R1 in the cart namespace.
- R21: The placeholder content of `/checkout` (heading "Zamówienie", text "Składanie zamówień będzie dostępne wkrótce.", link "Wróć do koszyka") and its keys `checkout.placeholder.*` are gone; the keys `checkout.thankYou.*` and `shippingMethods.*` stay; the page title stays "Zamówienie | DeskGear". [REMOVES - reason: replaced by the checkout form]
- R22: A new e2e checkout suite has the test "guest checkout" (Gate Fazy 2): a guest adds an available product (found by searching `/products` for a product page with enabled "Dodaj do koszyka", as the cart e2e suite does, since seed stock is random), opens `/cart`, clicks "Do kasy"; on Kontakt clicks "Dalej" with an empty email and sees a field message; fills email and address; on Podsumowanie sees the product and "Kurier: 0,00 zł"; clicks "Zamawiam i płacę" and lands on `/checkout/DG-.../thank-you` with heading "Dziękujemy za zamówienie" and status "Opłacone"; afterwards the header cart count is empty. See D11.
- R23: The guest test of the cart e2e suite, which today ends on the placeholder text and "Wróć do koszyka", ends at `/checkout` with the "Kontakt" step visible. [CHANGED - was: ends on the placeholder page]
- R24: The cart page unit test follows R1: empty cart has no "Do kasy"; all items available gives a link "Do kasy" to "/checkout"; a mix of available and unavailable items, and only unavailable items, give a disabled button with the R1 description. [CHANGED - was: the mixed case gives a link]
- R25: ARCHITECTURE.md: §19 item 13 "Decyzje pre-Faza 2" marks the stepper part decided (one page, one form, steps Kontakt, Adres, Podsumowanie) and keeps the Neon preview branches part open; §9.1 step 1 "Stepper: Koszyk → Dane → Dostawa → Podsumowanie" becomes "Kontakt → Adres → Podsumowanie"; the checklist item "Stepper checkout (1 form RHF, conditional steps)" is checked. See D12.

## Out of scope

- Stripe, VAT invoice, confirmation email, phone, saved addresses, shipping choice.
- A second e2e test for a logged-in user.
- Persisting the step or the entered data across a page refresh (R5).

## Must not change

- Everything phase P1 built (see Phases, P1): the order-placing action, the order cookie, the thank-you page and its access rules.
- Cart page behaviour other than the "Do kasy" rule of R1.
- All existing tests, apart from the changes of R23 and R24.

## Decisions

- D1: One page with one form and conditionally rendered steps. Rejected: a sub-route per step.
- D2: "Do kasy" only when every item is available (R1), and `/checkout` redirects otherwise (R2). Rejected: keeping "one available item is enough", because placing the order rejects the whole order on any unavailable item (ORDER_ITEM_UNAVAILABLE).
- D3: "Wstecz" buttons on steps 2 and 3 besides the step bar. Rejected: no "Wstecz", only the step bar.
- D4: Focus moves to the new step's heading on every step change. Rejected: no focus move.
- D5: One column, cart shown only on Podsumowanie. Rejected: two columns with a sticky cart summary on every step.
- D6: Label "Numer mieszkania (opcjonalnie)" and the country shown as fixed text. Rejected: label "Adres, linia 2 (opcjonalnie)" and no country shown.
- D7: Plain postal code input; the hyphen may be typed or left out, five digits are normalized to `NN-NNN` by the shared schema. Rejected: an input mask adding the hyphen; a text keypad (slower digit entry). [CHANGED in PR review - was: the user types the hyphen]
- D8: Entered email and address shown on the summary with "Zmień". Rejected: no entered data on the summary.
- D9: Replace navigation with no toast on success. Rejected: push navigation plus a "Zamówienie złożone" toast.
- D10: Server validation errors go onto their fields and move the form to the earliest step with an error. Rejected: showing every error only on the summary step. The existing auth forms map only the first path segment, which is not enough for nested fields.
- D11: The e2e test also checks the blocked "Dalej" with an empty email. Rejected: happy path only.
- D12: ARCHITECTURE.md §19 item 13 is partly closed. Rejected: deleting the whole item 13.
- D13: Each summary item shows both the quantity with the unit price and the line total (R13). Rejected: line total only, unit price only.

## Constraints

- CI coverage thresholds hold: global 60% lines, feature services 80%, feature actions 80%.
- The project has form field wrappers (text input with error messages and description, submit button with a submitting label) and UI components, but no stepper component.

## Tests

Unit layer (vitest, jsdom, testing-library): the cart page (R24), the `/checkout` page redirect and rendering as an async server page with mocked services, as the cart page test does, and the checkout form steps. E2e layer (Playwright, database seeded by the project seed): the guest flow of R22 and the cart flow of R23.

## Phases

Shared facts:

- Validation: email valid format; fullName 2-100 chars; line1 3-200; line2 optional up to 200; city 2-100; postalCode `NN-NNN` (five digits without the hyphen are normalized to it); country fixed "Polska"; spaces trimmed. Same schema on server and in the form.
- Shipping: one method "Kurier", 0,00 zł, no choice; no invoice and no billing address.
- Thank-you page `/checkout/{orderNumber}/thank-you`: logged-in user sees only an order with their userId; guest only with an httpOnly cookie holding that order number with an expiry, signed with HMAC (`AUTH_SECRET`) so a typed-in sequential number grants nothing, valid 24 h, set when placing; everything else 404.
- Out of scope: Stripe, VAT invoice, confirmation email, phone, saved addresses, shipping choice, a second e2e for a logged-in user.

### P1 - Akcja składania i strona thank-you (built)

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
