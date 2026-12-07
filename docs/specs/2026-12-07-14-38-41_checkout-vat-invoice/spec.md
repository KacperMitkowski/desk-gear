# #48 Faktura VAT - NIP w formularzu checkoutu (phase P1)

A VAT invoice option with company name, NIP and invoice address on the checkout step "Adres", saved with the order.

## Goal

Business customers need a VAT invoice for their company, but the checkout ("Kontakt", "Adres", "Podsumowanie") offers no invoice option, so they cannot get one for their purchase. GitHub issue #48 "Faktura VAT: NIP w formularzu checkoutu" asks for it, and the architecture document lists "Faktura VAT (z NIP-em w formularzu)" in Faza 2.

## Requirements

- R1: Step "Adres" shows a checkbox "Chcę fakturę na firmę" below the shipping address and the "Kraj: Polska" text, unchecked by default; checking it reveals the invoice fields (R2, R3, R6), unchecking it hides them. The checkout keeps its 3 steps "Kontakt", "Adres", "Podsumowanie" (D1).
- R2: The company name field has the label "Nazwa firmy" and the autocomplete hint "organization"; its value is trimmed and must have 2 to 200 characters, with the messages of the global error map like other fields ("Wymagane co najmniej 2 znaków", "Dozwolone najwyżej 200 znaków") (D3). It is stored as the `fullName` of the invoice address (D2).
- R3: The NIP field has the label "NIP", the hint "10 cyfr, np. 123-456-32-18", a numeric input mode in which a "PL" prefix can still be pasted, and no autocomplete hint.
- R4: The NIP is normalized: spaces and hyphens are removed and a leading "PL" prefix in any letter case is removed; the order stores exactly the resulting 10 digits as `vatId` (D4).
- R5: The NIP is valid when it has 10 digits with a correct Polish NIP checksum: digits 1-9 weighted 6, 5, 7, 2, 3, 4, 5, 6, 7, the weighted sum mod 11 equals the 10th digit, and a sum mod 11 of 10 is invalid. Messages (D5):
  - empty field: "To pole jest wymagane";
  - after normalization not exactly 10 digits, or other characters left: "NIP musi mieć 10 cyfr";
  - 10 digits with a wrong checksum: "Nieprawidłowy NIP".
    The last two texts are new error codes in the shared Polish error messages, resolved by the shared error-message resolver the same way as the existing `INVALID_POSTAL_CODE` code.
- R6: With "Chcę fakturę na firmę" checked, a checkbox "Adres do faktury taki sam jak adres dostawy", checked by default, is shown under the company name and NIP (D6).
- R7: With "taki sam" checked, the order stores as `billingAddress` a copy of the shipping address: `fullName` = the company name (not the shopper's name), `line1`, `line2` (if any), `postalCode` and `city` from the shipping address, and country "Polska".
- R8: With "taki sam" unchecked, invoice address fields appear: "Ulica i numer domu" (line1), "Numer mieszkania (opcjonalnie)" (line2), "Kod pocztowy" (postalCode) with the hint "Format: 00-000", and "Miasto" (city). They follow the rules of the shipping address fields: values trimmed, line1 3-200 characters, line2 optional up to 200, city 2-100, postal code NN-NNN with five digits without the hyphen accepted and saved as NN-NNN. The country is always "Polska" and is not editable.
- R9: The invoice address fields carry billing autocomplete hints: line1 "billing address-line1", line2 "billing address-line2", city "billing address-level2", postal code "billing postal-code" (D7).
- R10: "Dalej" on step "Adres" validates the shipping fields plus the visible invoice fields: company name and NIP when "Chcę fakturę na firmę" is checked, and the invoice address fields only when "taki sam" is also unchecked; invalid fields keep the shopper on the step with field messages, as today.
- R11: Unchecking "Chcę fakturę na firmę" hides the invoice fields but keeps their values in the form; checking it again shows them with those values. While it is unchecked the invoice fields are neither validated nor sent, and the order is saved without an invoice: `invoiceRequired: false`, no `vatId`, no `billingAddress`. The invoice address fields behave the same while "taki sam" is checked: kept, not validated, not sent (D8).
- R12: With "Chcę fakturę na firmę" checked, the order-placing action saves `invoiceRequired: true`, the normalized NIP (R4) as `vatId` and the invoice address (R7 or R8) as `billingAddress`; the server validates with the same shared schema as the form. [CHANGED - was: the action always passes `invoiceRequired: false` and no `billingAddress`/`vatId`; the shared schema has only `email` and `shippingAddress`]
- R13: A server validation error on an invoice field path is shown at that field on step "Adres" (the form returns to that step), like shipping address errors, and is not shown as a business error. [CHANGED - was: only `email` maps to step 1 and `shippingAddress` to step 2; any other error path is shown as a business error on "Podsumowanie"]
- R14: The architecture document and the orders feature notes describe the invoice option. [CHANGED - was: the architecture document says country, shipping and "brak faktury" are fixed and not chosen by the shopper; the orders feature notes say the action fixes "no invoice"]

## Out of scope

- Showing invoice data in the order history (#49) and in admin orders (#53), which do not exist yet.
- Generating an invoice document (PDF).
- Verifying the NIP in GUS/VIES.
- Storing invoice data on the user profile or prefilling it.

## Must not change

- The checkout without an invoice behaves exactly as today: 3 steps, the same fields, the same saved order with `invoiceRequired: false`, `billingAddress` and `vatId` null; the existing integration assertion of that stays valid.
- The order service stores the invoice data as given, unvalidated; the service-level test that stores `vatId: "1234567890"` stays valid.

## Decisions

- D1: The invoice option lives on step "Adres", below the shipping address and "Kraj: Polska". Rejected: a separate 4th step "Faktura", an extra step for every shopper, most of whom need no invoice.
- D2: The company name is stored in `billingAddress.fullName`, with no database migration. Rejected: a new `companyName` column, a migration for a value the existing JSON address shape already carries.
- D3: Company name limit 2-200 characters. Rejected: the 2-100 limit of `fullName` in the shipping address, because company names are longer.
- D4: The NIP accepts spaces, hyphens and a leading "PL", normalized to 10 digits. Rejected: accepting only 10 bare digits, because people type and paste a NIP with hyphens, spaces or PL.
- D5: Three NIP messages distinguishing empty, wrong length and wrong checksum. Rejected: one message "Nieprawidłowy NIP" for every case, less helpful.
- D6: A "taki sam" checkbox, checked by default, copies the shipping address. Rejected: always typing a separate invoice address, because a company ordering to its office usually has the same address.
- D7: The invoice address fields use the billing autocomplete section. Rejected: no hints or the shipping hints, because the browser would fill them with the shipping address.
- D8: Unchecking the invoice option keeps the entered values. Rejected: clearing the fields on uncheck.

## Contracts

The order record already holds the invoice data; this change adds no column (D2):

```
Order
  invoiceRequired  boolean, default false
  vatId            string, nullable        -- exactly 10 digits when invoiceRequired (R4)
  billingAddress   JSON, nullable          -- { fullName, line1, line2?, city, postalCode, country }
                                           -- fullName = company name, postalCode NN-NNN, country "Polska"
```

The order-placing input already carries `billingAddress?`, `invoiceRequired` and `vatId?`, and the order service persists them as given.

## Tests

Unit tests at the shared schema (NIP normalization and checksum messages, company name, invoice address, invoice unchecked) and at the checkout form (reveal of fields, validation on step "Adres", kept values on uncheck); integration tests at the order-placing action against the database (invoice saved with NIP and address, copy of the shipping address with "taki sam" checked, no invoice when unchecked). No e2e test in this phase.

## Phases

Shared facts:

- NIP rules: spaces and hyphens removed, leading "PL" (any case) removed, exactly 10 digits with a valid Polish checksum; stored as 10 digits in `vatId`; messages "To pole jest wymagane", "NIP musi mieć 10 cyfr", "Nieprawidłowy NIP".
- Company name: trimmed, 2-200 characters, stored as `billingAddress.fullName`.
- `billingAddress` shape: `fullName` = company name, `line1`, optional `line2`, `postalCode` (NN-NNN), `city`, `country` "Polska"; no migration.

### P1 - Faktura w formularzu i zapis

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
