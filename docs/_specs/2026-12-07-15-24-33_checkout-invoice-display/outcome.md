# Outcome: #48 Faktura VAT - invoice display on Podsumowanie and thank-you page (P2)

Issue: #48

## Tasks

- T1 - Show the Faktura block on the Podsumowanie step: done a1c1982
- T2 - Return invoice data in the order view: done a481d45
- T3 - Show the Faktura entry on the thank-you page: done 1ef7c9f
- T4 - Add the guest checkout with invoice e2e scenario: done 7fa72dd

## Notes

### T3

- Minor | tests/integration/checkout-thank-you.integration.test.ts:289 | Test proves no DoD clause: "zamówienie bez faktury nie ma wpisu „Faktura”" repeats at integration level what the unit test "renders nothing without an invoice" (DoD.3) already proves; DoD.5 is carried by the existing unchanged full-page and access tests.

## Phases

Shared facts:

- NIP rules: spaces and hyphens removed, leading "PL" (any case) removed, exactly 10 digits with a valid Polish checksum; stored as 10 digits in `vatId`; messages "To pole jest wymagane", "NIP musi mieć 10 cyfr", "Nieprawidłowy NIP".
- Company name: trimmed, 2-200 characters, stored as `billingAddress.fullName`.
- `billingAddress` shape: `fullName` = company name, `line1`, optional `line2`, `postalCode` (NN-NNN), `city`, `country` "Polska"; no migration.

### P1 - Faktura w formularzu i zapis (built)

- Checkbox "Chcę fakturę na firmę" on step Adres reveals the invoice fields; the checkout keeps 3 steps.
- Company name field with its rules and "organization" autocomplete.
- NIP field with normalization, checksum and three messages.
- Checkbox "Adres do faktury taki sam jak adres dostawy", checked by default; checked saves a copy of the shipping address.
- Separate invoice address fields when unchecked, with billing autocomplete hints and "Kraj: Polska".
- "Dalej" on step Adres validates the visible invoice fields.
- Unchecking the invoice keeps the values but neither validates nor sends them; the order has no invoice.
- The action saves invoiceRequired, NIP and the invoice address.
- A server error on an invoice field returns to step Adres at that field.
- Unit and integration tests of this phase; docs updated.

### P2 - Wyświetlanie faktury

- Podsumowanie shows a "Faktura" block under the address block with a "Zmień" button going to step Adres: company name, "NIP: 1234563218" (stored 10 digits), line1, line2 if any, "postalCode city", "Polska"; the address shows also when it equals the shipping address; no block without an invoice.
- `OrderView` returns the invoice data; the thank-you page shows a "Faktura" entry under the shipping address with the same lines; none without an invoice.
- The guest checkout e2e gets a second scenario with an invoice, ending on the thank-you page with the "Faktura" block.
