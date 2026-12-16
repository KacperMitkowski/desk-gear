Invoke the viber:spec-implementor skill to implement this plan.

# Faktura VAT w załączniku maila z potwierdzeniem zamówienia

Spec: docs/\_specs/2026-12-16-12-15-01_invoice-email/spec.md
Plan: C:/Users/Dell/.claude/plans/modular-doodling-blanket-of-e248428e-b2b5-4e8a-90fa-e0d1f7c088ab.md
Issue: #75

## Order

- Wave 1: T1, T3
- Wave 2: T2

## Tasks

### T1 - Dołącz PDF faktury do maila z potwierdzeniem zamówienia

Delivers: Klient, którego opłacone zamówienie ma fakturę, dostaje w mailu z potwierdzeniem PDF tej faktury w załączniku i zdanie o nim pod nagłówkiem; mail zamówienia bez faktury jest taki jak dotąd.
Covers: R1, R2, R3, R5, D1, D2
Files: lib/email/resend.ts, features/orders/services/invoice.service.ts, features/orders/services/order-confirmation.service.ts, lib/email/templates/order-confirmation.tsx, i18n/pl/orders/orders.json, tests/integration/order-confirmation.integration.test.ts, features/orders/CLAUDE.md
Blocked-by: none
TDD: required
Tests: integration
Seam: sendOrderConfirmation | tests/integration/order-confirmation.integration.test.ts
UI: typography
Model: sonnet
DoD:

- Dla zamówienia z rekordem faktury przechwycone żądanie do `https://api.resend.com/emails` ma jeden załącznik o nazwie `faktura-FV-<rok>-<n>.pdf` z numeru tej faktury (R1).
- Treść tego załącznika jest bajt w bajt równa `content` zwracanemu przez `getInvoicePdf` dla tego zamówienia i widza z dostępem; PDF do maila powstaje bez kontroli dostępu widza ze wspólnego z `getInvoicePdf` budowania dokumentu (R2, D1).
- HTML tego maila ma pod nagłówkiem „Dziękujemy za zamówienie” zdanie „W załączniku przesyłamy fakturę VAT nr {numer faktury}.” z numerem tej faktury, z nowego klucza pod `confirmationEmail` w i18n/pl/orders/orders.json (R3, D2).
- Dla zamówienia bez rekordu faktury żądanie do Resend nie ma załączników, a HTML nie ma zdania z R3 (R5).
- `sendEmail` przyjmuje opcjonalne załączniki (nazwa pliku i bajty) i przekazuje je do Resend; wywołanie bez nich wysyła mail jak dotąd (R1).
- Akapit o mailu z potwierdzeniem w features/orders/CLAUDE.md mówi, że mail zamówienia z fakturą niesie jej PDF w załączniku i zdanie z R3, a zamówienia bez faktury bez zmian (no test).
  Verify: npx vitest run --project=integration tests/integration/order-confirmation.integration.test.ts => wszystkie testy pliku przechodzą

### T2 - Wyślij mail bez faktury, gdy PDF się nie wygeneruje

Delivers: Gdy PDF faktury się nie wygeneruje, klient i tak dostaje mail z potwierdzeniem, bez załącznika i bez zdania o fakturze, a błąd trafia do logu i Sentry.
Covers: R4, D3
Files: features/orders/services/order-confirmation.service.ts, features/orders/services/order-confirmation.service.test.ts, features/orders/CLAUDE.md
Blocked-by: T1
TDD: required
Tests: unit
Seam: sendOrderConfirmation | features/orders/services/order-confirmation.service.test.ts
Model: sonnet
DoD:

- Gdy generowanie PDF faktury dla zamówienia z fakturą rzuca, `sendEmail` jest wołany raz, bez załączników, a przekazany szablon nie dostaje numeru faktury, więc nie ma zdania z R3 (R4).
- W tym przypadku `console.error` dostaje komunikat z prefiksem `[order-confirmation]` i tekstem „Nie udało się wygenerować faktury PDF” wraz z numerem zamówienia i błędem, a `reportError` dostaje ten błąd z tagiem `source: "order-confirmation"` (R4, D3).
- `sendOrderConfirmation` w tym przypadku nie rzuca i nie loguje porażki wysyłki maila (R4).
- Akapit o mailu z potwierdzeniem w features/orders/CLAUDE.md mówi, że przy porażce generowania PDF mail idzie bez załącznika i zdania, a błąd jest logowany i raportowany (no test).
  Verify: npx vitest run --project=unit features/orders/services/order-confirmation.service.test.ts => wszystkie testy pliku przechodzą

### T3 - Opisz model Invoice w dokumentacji architektury

Delivers: Dokumentacja architektury w części o modelu danych pokazuje model `Invoice`, relację `invoice` w `Order` i sekwencję `invoice_number_seq`.
Covers: R6
Files: ARCHITECTURE.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:

- Listing modelu `Order` w części o modelu danych ARCHITECTURE.md ma relację `invoice`, a obok jest model `Invoice` i sekwencja `invoice_number_seq` (R6.1).
- Diagram ER w ARCHITECTURE.md ma encję `Invoice` i relację `Order` do `Invoice` (R6.2).
  Verify: none
