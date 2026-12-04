# Outcome: #47 Checkout P1: order placing action and thank-you page

Issue: #47

## Summary

Delivered: a guest or logged-in customer can place an order from the cart through `placeOrderAction` (R1-R15): the whole input is validated by one shared Zod schema with Polish postal code message, the order is stored with country "Polska", courier `COURIER` at 0.00 and no invoice, and `CART_EMPTY` and `ORDER_ITEM_UNAVAILABLE` come back as business errors. A logged-in order carries the user's id. For a guest the cart cookie is cleared, the 24 h httpOnly `__dg_order` cookie is set, the header cart count is refreshed, and the action returns `/checkout/{orderNumber}/thank-you`. The thank-you page (R16-R18) shows the order from its snapshots, and responds 404 unless the viewer is the owner or the guest holding the order cookie. Tests pass; the architecture doc (R19) was not re-checked here.
Not delivered: none
Spec drift: none
Next: nothing for P1; phase P2 (stepper form, "Do kasy" gating, `/checkout` redirect, e2e) is a later run on the same branch.

## Tasks

- T1 - Add the checkout Zod schema for the order input: done e2fe16a
- T2 - Add placeOrderAction placing the order from the cart: done 77e5b9e
- T3 - Add the thank-you page with owner and guest-cookie access: done 1f8db1f

## Phases

Shared facts:

- Validation: email valid format; fullName 2-100 chars; line1 3-200; line2 optional up to 200; city 2-100; postalCode `NN-NNN`; country fixed "Polska"; spaces trimmed. Same schema on server and in the form.
- Shipping: one method "Kurier", 0,00 zł, no choice; no invoice and no billing address.
- Thank-you page `/checkout/{orderNumber}/thank-you`: logged-in user sees only an order with their userId; guest only with an httpOnly cookie holding that order number, valid 24 h, set when placing; everything else 404.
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
