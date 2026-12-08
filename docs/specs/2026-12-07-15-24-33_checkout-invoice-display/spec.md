# #48 Faktura VAT - wyświetlanie faktury (phase P2)

Show the invoice data of an order on the checkout step "Podsumowanie" and on the thank-you page (GitHub issue #48 "Faktura VAT: NIP w formularzu checkoutu").

## Goal

Since phase P1 a shopper can order with a VAT invoice, and the order keeps the invoice data, but neither the checkout step "Podsumowanie" nor the thank-you page shows that data. The shopper therefore cannot check the company name, NIP and invoice address before placing the order or after it.

## Requirements

- R1: On "Podsumowanie", when the invoice option is checked, a block titled "Faktura" appears directly under the shipping address block, built like the existing email and shipping address blocks (title and an outline "Zmień" button).
- R2: The "Zmień" button of the "Faktura" block goes to step "Adres".
- R3: The "Faktura" block shows, in this order: the company name; "NIP: " followed by the NIP; line1; line2 only when present; "postalCode city"; "Polska".
- R4: The form keeps the NIP as the shopper typed it; the block shows it reduced to its 10 digits, with spaces, hyphens and a leading "PL" in any case removed.
  - Given the NIP typed as "pl 123-456-32-18", the block shows "NIP: 1234563218".
- R5: The form keeps the invoice postal code as typed; the block shows it in NN-NNN form, five digits typed without the hyphen being shown as NN-NNN (e.g. "00950" shows "00-950").
- R6: When "Adres do faktury taki sam jak adres dostawy" is checked, the address lines of the block (line1, line2, postal code, city) come from the shipping address; when it is unchecked, they come from the invoice address fields. The address is shown in both cases.
- R7: Without the invoice option checked, "Podsumowanie" shows no "Faktura" block, and values kept in the hidden invoice fields are not shown anywhere on it.
- R8: The order view carries the invoice data of the saved order as one field (see Contracts, D1): the NIP and the invoice address, or nothing for an order without an invoice. An order marked as requiring an invoice but missing its NIP or its invoice address counts as an order without an invoice (D3).
- R9: The thank-you page shows an entry "Faktura" in its order details list directly under the shipping address entry, with the lines of R3 taken from the saved order: company name, "NIP: " followed by the stored 10-digit NIP, line1, line2 only when present, "postalCode city", the stored country.
- R10: For an order without an invoice the thank-you page has no "Faktura" entry; the rest of the page stays as it is.

## Out of scope

- Invoice display in the order history (#49) and in the admin orders (#53).
- Invoice PDF.
- GUS/VIES checks of the NIP.

## Must not change

- Checkout and the thank-you page for an order without an invoice look and behave exactly as today.
- The existing "guest checkout" e2e scenario passes unchanged.
- The access rules of the thank-you page for logged-in shoppers and guests.

## Decisions

- D1: The order view gets one nullable invoice field holding the NIP and the invoice address, empty for an order without an invoice; it is built from the three stored invoice values (invoice required flag, NIP, invoice address). Rejected: three flat fields mirroring the stored values, because the thank-you page and later #49/#53 would each have to combine them and handle half-filled states.
- D2: The guest checkout e2e gets one second scenario with an invoice: invoice option checked, "Adres do faktury taki sam jak adres dostawy" unchecked, a separate invoice address different from the shipping address, NIP typed as "123-456-32-18"; on "Podsumowanie" and on the thank-you page it checks the company name, "NIP: 1234563218" and the invoice address lines that differ from the shipping address. Rejected: only the "taki sam" variant, because the separate-address path is where a critical bug was found in P1; also rejected: two invoice scenarios, because they cost more e2e time for little extra.
- D3: An order marked as requiring an invoice but missing its NIP or its invoice address is treated as having no invoice: the invoice field of the order view is empty and the thank-you page shows no "Faktura" entry. Such an order cannot be created through the checkout, whose order action requires both values; it can only arise from calling the order service directly, which stores its input unvalidated, or from editing the database. Rejected: showing the available lines with optional fields.

## Contracts

Order view, new field (D1); `OrderAddress` is the existing address shape, whose `fullName` holds the company name:

```ts
invoice: { vatId: string; billingAddress: OrderAddress } | null
```

`null` when the order has no invoice, including the half-filled case of D3.

## Tests

- Unit tests at the summary step and the checkout form cover R1-R7.
- Integration tests at the order view for a viewer and the thank-you page cover R8-R10, for an order with an invoice and one without.
- The e2e scenario of D2 also proves end to end that the real form sends invoice orders the real order action accepts: in P1 the last fix of the form input was not reviewed a second time and no test drove the real form into the real action.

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
