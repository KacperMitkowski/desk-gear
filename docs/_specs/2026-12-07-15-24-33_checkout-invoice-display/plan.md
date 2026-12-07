Invoke the viber:spec-implementor skill to implement this plan.

# #48 Faktura VAT - invoice display on Podsumowanie and thank-you page (P2)

Spec: docs/\_specs/2026-12-07-15-24-33_checkout-invoice-display/spec.md
Plan: C:/Users/Dell/.claude/plans/streamed-mapping-feather-of-77e4a9eb-5125-4087-aba6-fd27b4ed8ef3.md
Issue: #48

## Order

- Wave 1: T1, T2
- Wave 2: T3
- Wave 3: T4

## Tasks

### T1 - Show the Faktura block on the Podsumowanie step

Delivers: With the invoice option checked, the shopper sees on "Podsumowanie" a "Faktura" block under the shipping address with the company name, the normalized NIP and the invoice address, and its "Zmień" button returns to step "Adres"; without the option no block appears.
Covers: R1, R2, R3, R4, R5, R6, R7
Files: features/checkout/components/checkout-summary.tsx, features/checkout/components/checkout-form.tsx, features/orders/schemas.ts, i18n/pl/checkout/checkout.json, features/checkout/components/checkout-summary.test.tsx, features/checkout/components/checkout-form.test.tsx
Blocked-by: none
TDD: required
Tests: unit
Seam: CheckoutSummary and CheckoutForm | features/checkout/components/checkout-summary.test.tsx, features/checkout/components/checkout-form.test.tsx
UI: components-states, layout-spacing, typography, accessibility
Model: sonnet
DoD:

- `CheckoutSummary` given invoice data renders a "Faktura" block directly under the shipping address block, built as a `SummaryBlock` with the title "Faktura" and an outline "Zmień" button, holding the lines of R3 in that order, line2 only when present, "Polska" as the last line (R1, R3).
- Clicking "Zmień" of the "Faktura" block calls its edit handler, and in `CheckoutForm` that handler shows step "Adres" (R2).
- `CheckoutForm` reaching "Podsumowanie" with the invoice option checked and NIP typed "pl 123-456-32-18" shows "NIP: 1234563218", while the NIP field still holds the typed value after going back to "Adres" (R4).
- With "Adres do faktury taki sam jak adres dostawy" unchecked and the invoice postal code typed "00950", the block shows "00-950" and the invoice postal code field still holds "00950" after going back to "Adres" (R5).
- With "taki sam" checked, the block's line1, line2, postal code and city come from the shipping address even when the hidden invoice address fields hold other values; with it unchecked they come from the invoice address fields (R6).
- With the invoice option unchecked, "Podsumowanie" shows no "Faktura" block and none of the values kept in the hidden company name, NIP and invoice address fields appear anywhere on it (R7).
- The new texts (block title, "NIP: " line) come from keys in `i18n/pl/checkout/checkout.json` (no test).
  Verify: npx vitest run --project=unit features/checkout/components/checkout-summary.test.tsx features/checkout/components/checkout-form.test.tsx => all tests pass

### T2 - Return invoice data in the order view

Delivers: Reading a saved order for its viewer returns its NIP and invoice address as one `invoice` field, or `null` for an order without an invoice or with half-filled invoice data.
Covers: R8, D1, D3
Files: features/orders/types.ts, +features/orders/order-invoice.ts, +features/orders/order-invoice.test.ts, features/orders/repositories/order.repository.ts, features/orders/services/order.service.ts, +tests/integration/order-view-invoice.integration.test.ts, features/orders/CLAUDE.md
Blocked-by: none
TDD: required
Tests: integration
Seam: toOrderInvoice, getOrderForViewer | features/orders/order-invoice.test.ts, tests/integration/order-view-invoice.integration.test.ts
Model: sonnet
DoD:

- `OrderView` has the `invoice` field of the Contracts section (no test).
- `toOrderInvoice` in `features/orders/order-invoice.ts`, given `invoiceRequired` true, a `vatId` and a `billingAddress`, returns `{ vatId, billingAddress }` with the company name as `fullName` (R8, D1).
- `toOrderInvoice` returns `null` when `invoiceRequired` is false, also when a `vatId` and a `billingAddress` are stored (R8).
- `toOrderInvoice` returns `null` when `invoiceRequired` is true but the `vatId` is missing (R8, D3).
- `toOrderInvoice` returns `null` when `invoiceRequired` is true but the `billingAddress` is missing (R8, D3).
- `getOrderForViewer` for a saved order with `invoiceRequired` true, a `vatId` and a `billingAddress` returns `invoice` holding that `vatId` and `billingAddress`, built by `toOrderInvoice` from the stored values, seeded and purged by the test itself (R8, D1).
- The access rules of `getOrderForViewer` stay as they are: the existing thank-you integration tests still pass.
- `features/orders/CLAUDE.md` states that `OrderView.invoice` holds the NIP and invoice address and is `null` without an invoice, also for the half-filled case (no test).
  Verify: npx vitest run --project=unit --project=integration features/orders/order-invoice.test.ts tests/integration/order-view-invoice.integration.test.ts tests/integration/checkout-thank-you.integration.test.ts => all tests pass

### T3 - Show the Faktura entry on the thank-you page

Delivers: The thank-you page of an order with an invoice lists a "Faktura" entry under the shipping address with the company name, NIP and invoice address; an order without an invoice shows the page as before.
Covers: R9, R10
Files: +features/checkout/components/thank-you-invoice-entry.tsx, +features/checkout/components/thank-you-invoice-entry.test.tsx, app/checkout/[orderNumber]/thank-you/page.tsx, i18n/pl/checkout/checkout.json, tests/integration/checkout-thank-you.integration.test.ts, features/orders/CLAUDE.md, ARCHITECTURE.md
Blocked-by: T2
TDD: required
Tests: integration
Seam: ThankYouInvoiceEntry, ThankYouPage | features/checkout/components/thank-you-invoice-entry.test.tsx, tests/integration/checkout-thank-you.integration.test.ts
UI: layout-spacing, typography
Model: sonnet
DoD:

- `ThankYouInvoiceEntry` given a non-null `invoice` with line2 renders a "Faktura" term with, in order, the company name, "NIP: " followed by the stored 10-digit NIP, line1, line2, "postalCode city" and the stored country (R9).
- `ThankYouInvoiceEntry` given a non-null `invoice` without line2 renders the same lines with no line2 and no empty line in its place (R9).
- `ThankYouInvoiceEntry` given `invoice: null` renders nothing (R10).
- For a seeded order with an invoice, the page's order details list has the "Faktura" entry directly after the shipping address entry, its lines taken from the saved order (R9).
- For an order without an invoice the existing full-page check still passes unchanged, and the existing access tests still pass (R10).
- The new texts (entry label, "NIP: " line) come from keys in `i18n/pl/checkout/checkout.json` (no test).
- The thank-you bullet of `features/orders/CLAUDE.md` and the thank-you page contents in the checkout flow of `ARCHITECTURE.md` name the "Faktura" entry, absent without an invoice (no test).
  Verify: npx vitest run --project=unit --project=integration features/checkout/components/thank-you-invoice-entry.test.tsx tests/integration/checkout-thank-you.integration.test.ts => all tests pass

### T4 - Add the guest checkout with invoice e2e scenario

Delivers: An e2e scenario drives a guest through the real checkout form with an invoice and a separate invoice address into the real order action and sees the invoice data on "Podsumowanie" and on the thank-you page.
Covers: D2
Files: tests/e2e/checkout.spec.ts
Blocked-by: T1, T3
TDD: none (no-runtime)
Tests: integration
Seam: guest checkout e2e | tests/e2e/checkout.spec.ts
Model: haiku
DoD:

- A second test in `tests/e2e/checkout.spec.ts` set up as D2 says checks on "Podsumowanie" the company name, "NIP: 1234563218" and the invoice address lines that differ from the shipping address, places the order, and checks the same on the thank-you page "Faktura" entry (D2).
- The existing "guest checkout" test is unchanged and still passes.
  Verify: npx playwright test tests/e2e/checkout.spec.ts => both scenarios pass
