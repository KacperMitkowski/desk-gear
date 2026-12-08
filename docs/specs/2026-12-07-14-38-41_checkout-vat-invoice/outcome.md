# Outcome: #48 VAT invoice with NIP on checkout step "Adres" (P1)

Issue: #48

## Summary

Delivered: R1-R14. A shopper can tick "Chcę fakturę na firmę" on step "Adres", enter company name and NIP (normalized, checksum checked, three messages), keep the invoice address the same as shipping or type a separate one, and the order is saved with `invoiceRequired`, `vatId` and `billingAddress`. Server errors on invoice fields return to step "Adres". The checkout without an invoice is unchanged. Architecture document and orders notes are updated. All 5 tasks are done and the tests pass.
Not delivered: none
Spec drift: none
Next: the final-review fix in `features/checkout/components/checkout-form.tsx` (the form now sends raw values to the action, `toOrderInput`) was not reviewed again, so have a person check it. The T3 review returned FAIL with no finding a coder could act on. The Critical T3 finding (the action's second parse rejected invoice orders) was fixed only in the final review. The log `work/blocked/final-fix.md.1.log` is left untracked.

## Tasks

- T1 - Save invoice data with the placed order: done 65937df
- T2 - Validate the NIP checksum with three messages: done 1f5e56e
- T3 - Add invoice checkbox with company name and NIP to step Adres: done ed4c1e3
- T4 - Add same-address checkbox and invoice address fields: done 98f2e58
- T5 - Show server errors on invoice fields at step Adres: done a903db8

## Notes

### T3

- malformed | Critical | features/checkout/components/checkout-form.tsx:137 | Bug | With "Chcę fakturę na firmę" checked, the real action rejects the order the form sends. `form.handleSubmit(placeOrder)` passes the zodResolver's parsed output (no `raw: true`), so `placeOrderAction(values)` gets `{..., invoiceRequired: true, vatId: "1234563218", billingAddress: { fullName: "Acme Sp. z o.o.", ... } }` with no `companyName`. The action runs `placeOrderSchema.parse(input)` again, where `withMode` picks "sameAddress" and `invoiceBase` requires `companyName: z.string().trim().min(2).max(200)`. I re-parsed that output with tsx and got:
  action parse success: false [{"expected":"string","code":"invalid_type","path":["companyName"],...}]
  As a result, every invoice order fails with a validation error on "Nazwa firmy", and `stepOfPath` sends the shopper back to step Adres with the field already filled. The DoD.5 test passes only because the action is mocked. | Make the values sent to the action parse again under `placeOrderSchema`. For example, when the invoice option is on, send `companyName` (the raw trimmed value from `form.getValues("companyName")`) with the parsed values. Leave the no-invoice payload as it is so "wysyła cały formularz do akcji" stays unchanged. Extend the DoD.5 test to assert that `placeOrderSchema.safeParse` succeeds on the payload sent to the action, or that `companyName` is in it.
- review | returned FAIL with no finding a coder can act on

### Close

- final review | fixed, not reviewed again:
  - Critical | features/checkout/components/checkout-form.tsx:184 | R12 | The form sends the schema's parsed output to the action, and the action parses it again with the same schema. That second parse fails for every order with an invoice, so the checkout can never place one. `zodResolver(placeOrderSchema)` (checkout-form.tsx:83) runs without `raw: true`, and @hookform/resolvers 5 returns the parsed `data` (`values: resolverOptions.raw ? Object.assign({}, values) : data`). So `form.handleSubmit(placeOrder)` hands `placeOrderAction(values)` (line 150) a `ParsedPlaceOrder`: `{ email, shippingAddress, invoiceRequired: true, vatId, billingAddress: { fullName, ... } }`, with no `companyName` and no `billingSameAsShipping`. The form test confirms this shape: it expects `billingAddress: expect.objectContaining({ fullName: "Acme Sp. z o.o." })`. The action then runs `placeOrderSchema.parse(input)` (place-order.action.ts:26). There `withMode` picks `"sameAddress"`, because `billingSameAsShipping` is undefined (schemas.ts `values.billingSameAsShipping === false ? "ownAddress" : "sameAddress"`). `invoiceBase` requires `companyName: z.string().trim().min(2).max(200)`, so the action returns a validation error at `companyName`. Even if `companyName` were present, a separate invoice address would be replaced by a copy of the shipping address. The integration tests call the action directly with raw input, and the form tests mock the action, so neither catches this. | Send the raw form values to the action, e.g. `zodResolver(placeOrderSchema, undefined, { raw: true })`, keeping the postal-code display normalisation. Alternatively, make the schema accept its own output. Add a test that runs the form's sent payload through `placeOrderSchema`.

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
