Invoke the viber:spec-implementor skill to implement this plan.

# #48 VAT invoice with NIP on checkout step "Adres" (P1)

Spec: docs/\_specs/2026-12-07-14-38-41_checkout-vat-invoice/spec.md
Plan: C:/Users/Dell/.claude/plans/streamed-mapping-feather-of-77e4a9eb-5125-4087-aba6-fd27b4ed8ef3.md
Issue: #48

## Order

- Wave 1: T1
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4
- Wave 5: T5

## Tasks

### T1 - Save invoice data with the placed order

Delivers: An order placed with the invoice option is saved with `invoiceRequired: true`, the normalized NIP as `vatId` and the invoice address as `billingAddress`; an order without it is saved as today.
Covers: R2, R4, R7, R8, R11, R12, R14, D2, D3, D4, D6, D8
Files: features/orders/schemas.ts, features/orders/schemas.test.ts, features/orders/actions/place-order.action.ts, +tests/integration/checkout-place-order-invoice.integration.test.ts, tests/integration/checkout-place-order.integration.test.ts, tests/integration/order-place.integration.test.ts, features/orders/CLAUDE.md
Blocked-by: none
TDD: required
Tests: integration
Seam: placeOrderSchema (features/orders/schemas.ts) and placeOrderAction (features/orders/actions/place-order.action.ts) | features/orders/schemas.test.ts, tests/integration/checkout-place-order-invoice.integration.test.ts, tests/integration/checkout-place-order.integration.test.ts, tests/integration/order-place.integration.test.ts
Model: sonnet
DoD:

- `placeOrderSchema` parses an input without invoice fields, and one with the invoice option off and filled invoice fields (also invalid ones), to only `email` and `shippingAddress`, exactly as today (R11, D8).
- With the invoice option on, the company name is trimmed and checked 2-200 characters with the global error map messages (R2, D3).
- With the invoice option on, the NIP is normalized per R4: spaces, hyphens and a leading "PL" in any letter case removed, e.g. " pl 123-456-32-18 " parses to "1234563218" (D4).
- With the invoice option on and "taki sam" on, the parsed billing address is the copy of R7: `fullName` = company name, `line1`, `line2` (when present), `postalCode`, `city` from the shipping address; the invoice address fields are kept unvalidated (R11).
- With the invoice option on and "taki sam" off, the invoice address fields follow the rules of R8, five digits of the postal code parse to NN-NNN.
- `placeOrderAction` with the invoice option on saves the order against the database with `invoiceRequired: true`, the 10-digit `vatId` and `billingAddress` with country "Polska", for both "taki sam" on (copy of the shipping address with the company name) and off (separate address); with the option off the order has `invoiceRequired: false`, `vatId` and `billingAddress` null (R12, R7, R11).
- The existing tests in tests/integration/checkout-place-order.integration.test.ts (order without invoice saved with `invoiceRequired: false`, `billingAddress` and `vatId` null) and tests/integration/order-place.integration.test.ts (service stores `vatId` "1234567890" as given) pass, their input changed at most to state the invoice option off (R11, R12).
- The `placeOrderAction` note in features/orders/CLAUDE.md describes the invoice option instead of "no invoice" (R14) (no test).
  Verify: npx vitest run --project=unit features/orders/schemas.test.ts && npx vitest run --project=integration tests/integration/checkout-place-order-invoice.integration.test.ts tests/integration/checkout-place-order.integration.test.ts tests/integration/order-place.integration.test.ts => all tests pass

### T2 - Validate the NIP checksum with three messages

Delivers: An invoice with an empty NIP, a NIP of the wrong length or a NIP with a wrong checksum is rejected with its own Polish message.
Covers: R5, D5
Files: features/orders/schemas.ts, features/orders/schemas.test.ts, i18n/pl/common/errors.json, lib/validation/resolve-error-message.test.ts
Blocked-by: T1
TDD: required
Tests: unit
Seam: placeOrderSchema (features/orders/schemas.ts) and the shared error-message resolver (lib/validation/resolve-error-message.ts) | features/orders/schemas.test.ts, lib/validation/resolve-error-message.test.ts
Model: sonnet
DoD:

- With the invoice option on, a NIP of 10 digits with a valid checksum per R5 (e.g. "1234563218") parses, one with a wrong checksum fails at the NIP path with the new "Nieprawidłowy NIP" error code, and one whose weighted sum mod 11 is 10 fails with it too.
- A NIP that after normalization is not exactly 10 digits or keeps other characters fails at the NIP path with the new "NIP musi mieć 10 cyfr" error code.
- An empty NIP fails at the NIP path with "To pole jest wymagane".
- The shared error-message resolver turns both new codes into "NIP musi mieć 10 cyfr" and "Nieprawidłowy NIP" from i18n/pl/common/errors.json, the same way as `INVALID_POSTAL_CODE`.
- With the invoice option off, an invalid NIP is not validated (R11).
  Verify: npx vitest run --project=unit features/orders/schemas.test.ts lib/validation/resolve-error-message.test.ts => all tests pass

### T3 - Add invoice checkbox with company name and NIP to step Adres

Delivers: On step "Adres" the shopper checks "Chcę fakturę na firmę", fills company name and NIP, "Dalej" validates them, and unchecking hides them while keeping their values and sending no invoice.
Covers: R1, R2, R3, R10, R11, D1, D8
Files: features/checkout/components/checkout-form.tsx, features/checkout/components/checkout-form.test.tsx, i18n/pl/checkout/checkout.json
Blocked-by: T1, T2
TDD: required
Tests: unit
Seam: CheckoutForm (features/checkout/components/checkout-form.tsx) | features/checkout/components/checkout-form.test.tsx
UI: forms, accessibility, components-states
Model: sonnet
DoD:

- Step "Adres" shows the unchecked checkbox "Chcę fakturę na firmę" below the shipping fields and "Kraj: Polska"; checking it shows the "Nazwa firmy" and "NIP" fields, unchecking hides them; the checkout keeps its 3 steps (R1, D1).
- The company name field has autocomplete "organization"; the NIP field has the hint "10 cyfr, np. 123-456-32-18", input mode numeric and no autocomplete attribute (R2, R3) (no test).
- With the checkbox checked, "Dalej" with an empty company name and a NIP "123" keeps the shopper on step "Adres" with the field messages of R2 and "NIP musi mieć 10 cyfr"; with valid values it goes to "Podsumowanie" (R10).
- After typing values, unchecking and checking again shows the same values; with the checkbox unchecked, "Dalej" passes despite invalid invoice values and the order sent to the action holds no invoice data (R11, D8).
- With the checkbox checked and valid values, the order sent to the action carries the invoice option on, the company name and the NIP.
- The existing test "wysyła cały formularz do akcji" passes unchanged.
  Verify: npx vitest run --project=unit features/checkout/components/checkout-form.test.tsx => all tests pass

### T4 - Add same-address checkbox and invoice address fields

Delivers: With the invoice option checked, the shopper keeps "Adres do faktury taki sam jak adres dostawy" checked to use the shipping address, or unchecks it and fills a separate invoice address that "Dalej" validates.
Covers: R6, R8, R9, R10, R11, R14, D6, D7
Files: features/checkout/components/checkout-form.tsx, features/checkout/components/checkout-form.test.tsx, i18n/pl/checkout/checkout.json, ARCHITECTURE.md
Blocked-by: T3
TDD: required
Tests: unit
Seam: CheckoutForm (features/checkout/components/checkout-form.tsx) | features/checkout/components/checkout-form.test.tsx
UI: forms, accessibility, components-states
Model: sonnet
DoD:

- With "Chcę fakturę na firmę" checked, a checked checkbox "Adres do faktury taki sam jak adres dostawy" shows under company name and NIP; unchecking it shows "Ulica i numer domu", "Numer mieszkania (opcjonalnie)", "Kod pocztowy" with hint "Format: 00-000", "Miasto" and the non-editable "Kraj: Polska" (R6, R8).
- The invoice address fields carry the billing autocomplete hints of R9 (D7) (no test).
- With "taki sam" unchecked, "Dalej" with invalid invoice address values keeps the shopper on step "Adres" with the field messages of R8; with valid values it goes to "Podsumowanie" and the order sent to the action carries the invoice address with a postal code typed as five digits given as NN-NNN (R10, R8).
- With "taki sam" checked, "Dalej" passes despite invalid hidden invoice address values, and they are kept when it is unchecked again (R11).
- ARCHITECTURE.md describes the invoice option on step "Adres" in the checkout form description and no longer says "brak faktury" is fixed (R14) (no test).
  Verify: npx vitest run --project=unit features/checkout/components/checkout-form.test.tsx => all tests pass

### T5 - Show server errors on invoice fields at step Adres

Delivers: A server validation error on an invoice field returns the form to step "Adres" with the message at that field instead of a business error.
Covers: R13
Files: features/checkout/components/checkout-form.tsx, features/checkout/components/checkout-form.test.tsx
Blocked-by: T4
TDD: required
Tests: unit
Seam: CheckoutForm (features/checkout/components/checkout-form.tsx) | features/checkout/components/checkout-form.test.tsx
UI: forms, accessibility
Model: sonnet
DoD:

- A validation error from the action on the NIP path brings the form back from "Podsumowanie" to step "Adres" with its message at the NIP field and no business error shown.
- A validation error on an invoice address field path shows at that field on step "Adres", with "taki sam" unchecked.
  Verify: npx vitest run --project=unit features/checkout/components/checkout-form.test.tsx => all tests pass
