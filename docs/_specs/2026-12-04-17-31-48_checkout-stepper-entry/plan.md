Invoke the viber:spec-implementor skill to implement this plan.

# Checkout stepper at /checkout and the stricter "Do kasy" entry rule

Spec: docs/\_specs/2026-12-04-17-31-48_checkout-stepper-entry/spec.md
Plan: C:/Users/Dell/.claude/plans/sprightly-questing-comet-of-9f83ff13-ce3a-4c1f-bc11-494545d17dc4.md
Issue: #47

## Order

- Wave 1: T1, T2
- Wave 2: T3
- Wave 3: T4
- Wave 4: T5
- Wave 5: T6
- Wave 6: T7

## Tasks

### T1 - Allow "Do kasy" only when every cart item is available

Delivers: On the cart page "Do kasy" is a link only when every item is available; with any unavailable item it is a disabled button with the new description.
Covers: R1, R20, R24, D2
Files: app/cart/page.tsx, app/cart/page.test.tsx, i18n/pl/cart/cart.json
Blocked-by: none
TDD: required
Tests: unit
Seam: CartPage | app/cart/page.test.tsx
UI: accessibility, components-states
Model: sonnet
DoD:

- With a mix of available and unavailable items the cart page shows a disabled "Do kasy" button, described (aria-describedby) by the text of R1, and no link to "/checkout".
- With only unavailable items the cart page shows the same disabled button with the R1 description; `cart.page.checkoutUnavailable` in i18n/pl/cart/cart.json holds the R1 text and the code comment on "Do kasy" in app/cart/page.tsx describes the R1 rule.
- app/cart/page.test.tsx asserts the four cases of R24 (empty, all available, mixed, only unavailable).
  Verify: npx vitest run --project=unit app/cart/page.test.tsx => all tests pass

### T2 - Replace the checkout placeholder with the Kontakt step

Delivers: `/checkout` sends a shopper with an empty cart or an unavailable item back to `/cart`, and otherwise shows the heading "Zamówienie" and the Kontakt step with the e-mail field, prefilled for a logged-in user.
Covers: R2, R9, R10, R11, R12, R20, R21, D1, D2, D5
Files: app/checkout/page.tsx, +app/checkout/page.test.tsx, +features/checkout/components/checkout-form.tsx, +features/checkout/components/checkout-form.test.tsx, i18n/pl/checkout/checkout.json
Blocked-by: none
TDD: required
Tests: unit
Seam: CheckoutPage | app/checkout/page.test.tsx, features/checkout/components/checkout-form.test.tsx
UI: forms, layout-spacing, mobile, typography
Model: sonnet
DoD:

- `/checkout` redirects to `/cart` when the cart is empty (R2).
- `/checkout` redirects to `/cart` when any cart item is unavailable (R2).
- With every item available `/checkout` renders the heading "Zamówienie" above one form (react-hook-form with zodResolver on the shared schema of features/orders/schemas.ts) in one column of the login/register form width, the same on mobile and desktop, showing the step "Kontakt" with the field "E-mail" (autocomplete "email"); the page title stays "Zamówienie | DeskGear" (R9, R11, R12, R21).
- For a logged-in user the "E-mail" field starts with the account email and stays editable; for a guest it starts empty (R10).
- The placeholder text, its "Wróć do koszyka" link and the keys `checkout.placeholder.*` are gone, `checkout.thankYou.*` (with its `shippingMethods.*`) is unchanged; the new texts live in i18n/pl/checkout/checkout.json (R20, R21).
  Verify: npx vitest run --project=unit app/checkout/page.test.tsx features/checkout/components/checkout-form.test.tsx => all tests pass

### T3 - Move through the Kontakt, Adres and Podsumowanie steps

Delivers: The shopper fills the email, goes on to the address and to the summary step with "Dalej", is held on a step with field messages when its fields are invalid, and goes back with "Wstecz" keeping the entered data.
Covers: R3, R4, R5, R6, R8, R11, R12, R19, R20, R25, D1, D3, D4, D6, D7, D12
Files: features/checkout/components/checkout-form.tsx, features/checkout/components/checkout-form.test.tsx, i18n/pl/checkout/checkout.json, ARCHITECTURE.md
Blocked-by: T2
TDD: required
Tests: unit
Seam: CheckoutForm | features/checkout/components/checkout-form.test.tsx
UI: forms, accessibility
Model: sonnet
DoD:

- "Dalej" on Kontakt with an empty or invalid email stays on Kontakt and shows the email field message resolved through the common errors translations (R4, R19).
- "Dalej" on Kontakt with a valid email shows the Adres step with the labels of R11, the hint "Format: 00-000", the text "Kraj: Polska", the autocomplete hints of R12, and a postal code text input with numeric input mode and no mask (R11, R12).
- "Dalej" on Adres validates only the address fields and, when any is invalid, stays on Adres with their messages; an invalid postal code shows the `INVALID_POSTAL_CODE` text (R4, R19).
- "Dalej" on Adres with valid fields shows the Podsumowanie step; step 1 has only "Dalej", step 2 "Wstecz" and "Dalej", step 3 "Wstecz" (R3, R6).
- "Wstecz" on Adres and on Podsumowanie goes to the previous step without validation and the entered values are still in their fields (R5, R6).
- After every step change focus is on the new step's heading (R8).
- ARCHITECTURE.md carries the three edits of R25 (§19 item 13, §9.1 step 1, the checked stepper checklist item).
  Verify: npx vitest run --project=unit features/checkout/components/checkout-form.test.tsx => all tests pass

### T4 - Show the checkout step bar with return to completed steps

Delivers: Above the current step a step bar lists Kontakt, Adres and Podsumowanie, marks the current one and lets the shopper click back to a completed step.
Covers: R7, R8, R9, R20
Files: +features/checkout/components/checkout-step-bar.tsx, +features/checkout/components/checkout-step-bar.test.tsx, features/checkout/components/checkout-form.tsx, features/checkout/components/checkout-form.test.tsx, i18n/pl/checkout/checkout.json
Blocked-by: T3
TDD: required
Tests: unit
Seam: CheckoutForm | features/checkout/components/checkout-step-bar.test.tsx, features/checkout/components/checkout-form.test.tsx
UI: accessibility, components-states
Model: sonnet
DoD:

- The step bar renders an ordered list of the three steps with numbers and the labels Kontakt, Adres, Podsumowanie, the current step with `aria-current="step"` (R7).
- Completed steps are buttons that report their step; future steps are plain text and no buttons (R7).
- In the form the step bar sits between the page heading and the current step; clicking a completed step shows that step with the entered values kept and focus on its heading (R7, R8, R9).
  Verify: npx vitest run --project=unit features/checkout/components/checkout-step-bar.test.tsx features/checkout/components/checkout-form.test.tsx => all tests pass

### T5 - Show cart, amounts and entered data on Podsumowanie

Delivers: The Podsumowanie step shows the cart items, subtotal, "Kurier: 0,00 zł", total, the entered email and address, each block with "Zmień" back to its step.
Covers: R9, R13, R20, D5, D8, D13
Files: +features/checkout/components/checkout-summary.tsx, +features/checkout/components/checkout-summary.test.tsx, features/checkout/components/checkout-form.tsx, features/checkout/components/checkout-form.test.tsx, app/checkout/page.tsx, app/checkout/page.test.tsx, i18n/pl/checkout/checkout.json
Blocked-by: T3
TDD: required
Tests: unit
Seam: CheckoutPage | features/checkout/components/checkout-summary.test.tsx, features/checkout/components/checkout-form.test.tsx, app/checkout/page.test.tsx
UI: layout-spacing, typography
Model: sonnet
DoD:

- Each cart item shows its product name, its variant attributes, the quantity with the unit price (e.g. "2 × 149,00 zł") and the line total (e.g. "298,00 zł"), money through the shop's money formatter (R13, D13).
- The summary shows the subtotal, the line "Kurier: 0,00 zł" and the total (R13).
- The summary shows the entered email and the shipping address with country "Polska", each block with a "Zmień" control (R13, D8).
- In the form "Zmień" on the email block shows Kontakt and on the address block shows Adres, the entered values kept (R13).
- `/checkout` passes the cart it read to the form; the cart items and amounts appear only on Podsumowanie, not on Kontakt or Adres (R9, D5).
  Verify: npx vitest run --project=unit features/checkout/components/checkout-summary.test.tsx features/checkout/components/checkout-form.test.tsx app/checkout/page.test.tsx => all tests pass

### T6 - Place the order from Podsumowanie and handle its result

Delivers: "Zamawiam i płacę" places the order and opens the thank-you page; a business, validation or technical error is shown with the form data kept.
Covers: R6, R14, R15, R16, R17, R18, R20, D9, D10
Files: features/checkout/components/checkout-form.tsx, features/checkout/components/checkout-form.test.tsx, i18n/pl/checkout/checkout.json
Blocked-by: T3
TDD: required
Tests: unit
Seam: CheckoutForm | features/checkout/components/checkout-form.test.tsx
UI: forms, components-states
Model: sonnet
DoD:

- Step Podsumowanie has "Zamawiam i płacę", which submits the whole form to `placeOrderAction` and is disabled while submitting (R6, R14).
- On success the client replaces the current history entry with the returned thank-you URL and shows no toast (R15, D9).
- A business error (e.g. `CART_EMPTY`, `ORDER_ITEM_UNAVAILABLE` with params) shows its translated message on Podsumowanie with a link "Wróć do koszyka" to `/cart`, the form values kept (R16).
- A server validation error sets each message on the field of its full path joined with "." (e.g. `shippingAddress.city`) and moves the form to the earliest step with an error (R17, D10).
- A technical error shows a toast with the error message and the description "ID błędu: <traceId>" as the register form does, the form values kept (R18).
  Verify: npx vitest run --project=unit features/checkout/components/checkout-form.test.tsx => all tests pass

### T7 - Add the guest checkout e2e and end the cart e2e at Kontakt

Delivers: The e2e suites prove that a guest goes from the cart through the three steps to the thank-you page, and that the cart flow ends on the Kontakt step.
Covers: R22, R23, D11
Files: +tests/e2e/checkout.spec.ts, tests/e2e/cart.spec.ts
Blocked-by: T1, T4, T5, T6
TDD: none (no-runtime)
Tests: integration
Seam: /cart | tests/e2e/checkout.spec.ts, tests/e2e/cart.spec.ts
Model: haiku
DoD:

- tests/e2e/checkout.spec.ts has the test "guest checkout" (Gate Fazy 2) running the flow of R22, finding an addable product on `/products` as tests/e2e/cart.spec.ts does, and passes.
- The guest test of tests/e2e/cart.spec.ts ends at `/checkout` with the "Kontakt" step visible, and its title and header comment no longer mention the placeholder (R23).
  Verify: npx playwright test tests/e2e/checkout.spec.ts tests/e2e/cart.spec.ts => all tests pass
