# Outcome: Checkout stepper at /checkout and the stricter "Do kasy" entry rule

Issue: #47

## Summary

Delivered: R1, R24 (Do kasy only when every item is available, disabled with the new text otherwise); R2 and R21 (/checkout redirects to /cart for an empty or unavailable cart, placeholder removed); R3-R8, R10-R12 (three-step form Kontakt, Adres, Podsumowanie with step bar, Wstecz/Dalej, per-step validation, focus on heading, prefilled email); R9, R13 (Podsumowanie with items, amounts, "Kurier: 0,00 zł", entered data and "Zmień"); R14-R19 (placing the order, redirect to thank-you, business and server errors); R20; R22 and R23 (guest checkout e2e, cart e2e ends at Kontakt); R25 (ARCHITECTURE.md updated). Tests: PASS.
Not delivered: none
Spec drift: none
Next: nothing

## Tasks

- T1 - Allow "Do kasy" only when every cart item is available: done cfae489
- T2 - Replace the checkout placeholder with the Kontakt step: done da45d20
- T3 - Move through the Kontakt, Adres and Podsumowanie steps: done 078cfac
- T4 - Show the checkout step bar with return to completed steps: done 47c19d4
- T5 - Show cart, amounts and entered data on Podsumowanie: done 3d93a8c
- T6 - Place the order from Podsumowanie and handle its result: done a5ff3da
- T7 - Add the guest checkout e2e and end the cart e2e at Kontakt: done 000f510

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

### P2 - Stepper i wejście do kasy (built)

- "Do kasy" active only when all cart items are available; otherwise disabled with text "Usuń z koszyka niedostępne produkty, aby przejść do kasy." (cart page unit test changes).
- `/checkout` redirects to `/cart` when the cart is empty or has an unavailable item.
- One page `/checkout`, one RHF form with the shared Zod schema, steps rendered conditionally: 1 Kontakt (email), 2 Adres, 3 Podsumowanie; step bar returns to a completed step; "Dalej" validates only the current step's fields and blocks with field messages; data kept when going back; page refresh starts at step 1; ARCHITECTURE.md §19 open decision closed.
- Logged-in user gets the account email prefilled (editable).
- Summary step shows items, subtotal, "Kurier: 0,00 zł" and total.
- "Zamawiam i płacę" disabled while submitting; a business error shows the message on the summary step with a link "Wróć do koszyka", form data kept; success redirects to thank-you.
- New e2e `tests/e2e/checkout.spec.ts` ("guest checkout", Gate Fazy 2); `cart.spec.ts` placeholder test ends at the visible "Kontakt" step; placeholder page and its texts removed.
