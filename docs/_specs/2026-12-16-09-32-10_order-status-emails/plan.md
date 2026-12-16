Invoke the viber:spec-implementor skill to implement this plan.

# Maile do klienta przy zmianie statusu zamówienia na SHIPPED i DELIVERED

Spec: docs/\_specs/2026-12-16-09-32-10_order-status-emails/spec.md
Plan: C:/Users/Dell/.claude/plans/modular-doodling-blanket-of-e248428e-b2b5-4e8a-90fa-e0d1f7c088ab.md
Issue: #74

## Order

- Wave 1: T1
- Wave 2: T2
- Wave 3: T3

## Tasks

### T1 - Udostępnij komponent Address maila z potwierdzeniem

Delivers: Mail z potwierdzeniem zamówienia wygląda i działa jak dotąd, a jego komponent adresu może być użyty przez inny szablon maila.
Covers: R8
Files: lib/email/templates/order-confirmation.tsx
Blocked-by: none
TDD: none (refactor)
Tests: integration
Seam: sendOrderConfirmation | tests/integration/order-confirmation.integration.test.ts
Model: sonnet
DoD:

- Komponent `Address` i style, których potrzebuje, są eksportowane z `lib/email/templates/order-confirmation.tsx`, a treść i wygląd maila z potwierdzeniem się nie zmieniają.
  Verify: npx vitest run --project=integration tests/integration/order-confirmation.integration.test.ts => wszystkie testy przechodzą bez zmian w pliku testu

### T2 - Wysyłaj mail o wysyłce i doręczeniu zamówienia

Delivers: Wywołanie `sendOrderStatusEmail(orderId, status)` dla SHIPPED albo DELIVERED wysyła klientowi mail o wysyłce albo o doręczeniu jego zamówienia.
Covers: R5, R6, R7, R8, R9, R10, R11, R12, D3, D4, D5, D6, D7, D8, D9, D10
Files: +features/orders/services/order-status-email.service.ts, +lib/email/templates/order-status.tsx, features/orders/repositories/order.repository.ts, i18n/pl/orders/orders.json, +tests/integration/order-status-email.integration.test.ts
Blocked-by: T1
TDD: required
Tests: integration
Seam: sendOrderStatusEmail | tests/integration/order-status-email.integration.test.ts
UI: accessibility, typography
Model: sonnet
DoD:

- Dla zamówienia znalezionego po id `sendOrderStatusEmail(orderId, "SHIPPED")` wysyła przez Resend mail o temacie z R10.1 i treści z R10.2, R10.3, R10.4, a `sendOrderStatusEmail(orderId, "DELIVERED")` mail o temacie z R11.1 i treści z R11.2, R11.3, R11.4.
- Odbiorcą jest adres e-mail zapisany w zamówieniu, także gdy konto użytkownika ma inny adres (R7).
- Treść maila ma układ, sekcje produktów i adresu dostawy z R8, bez cen, sum i danych faktury.
- R9.1: zamówienie z kontem ma przycisk „Zobacz zamówienie” z bezwzględnym adresem `${AUTH_URL}/account/orders/<numer>`; R9.2: mail zamówienia gościa nie ma przycisku.
- R12: wspólne napisy pochodzą z kluczy `orders.confirmationEmail.*`, a teksty z R10 i R11 z nowych kluczy w `i18n/pl/orders/orders.json`.
- R5.1: błąd Resend nie wyrzuca wyjątku z `sendOrderStatusEmail`, jest logowany przez console.error i raportowany przez `reportError` z tagiem `source: "order-status-email"`.
- R5.2: brak zamówienia o danym id nie wyrzuca wyjątku, jest logowany przez console.error i raportowany przez `reportError` z tym samym tagiem, bez wysyłki.
- Bez skonfigurowanego Resend mail nie jest wysyłany, a poza produkcją zostaje tylko console.info (R6).
  Verify: npx vitest run --project=integration tests/integration/order-status-email.integration.test.ts => wszystkie testy przechodzą

### T3 - Wysyłaj mail o statusie po zmianie przez admina

Delivers: Gdy admin zmieni status zamówienia na Wysłane albo Dostarczone, klient dostaje mail, a odpowiedź panelu nie czeka na jego wysyłkę.
Covers: R1, R2, R3, R4, R13, D1, D2
Files: features/admin/actions/change-order-status.action.ts, tests/integration/admin-change-order-status.integration.test.ts, features/orders/CLAUDE.md, features/admin/CLAUDE.md, ARCHITECTURE.md
Blocked-by: T2
TDD: required
Tests: integration
Seam: changeOrderStatusAction | tests/integration/admin-change-order-status.integration.test.ts
Model: sonnet
DoD:

- Po udanej zmianie statusu na SHIPPED (R1) albo DELIVERED (R2) `changeOrderStatusAction` planuje przez `after()` z `next/server` wywołanie `sendOrderStatusEmail` z id zamówienia i nowym statusem, a zwraca wynik bez czekania na wysyłkę (R4).
- R3.1, R3.2, R3.3: zmiana przez admina na PAID, PROCESSING i CANCELLED nie planuje maila o statusie; nieudana zmiana statusu też go nie planuje.
- R3.4: anulowanie przez webhook Stripe nie wysyła maila o statusie, bo `sendOrderStatusEmail` jest wołany tylko z `changeOrderStatusAction`.
- R13.1: `features/orders/CLAUDE.md` opisuje maile przy SHIPPED i DELIVERED obok opisu maila z potwierdzeniem, a `features/admin/CLAUDE.md` w opisie `changeOrderStatusAction` wymienia planowany mail o statusie (no test).
- R13.2: wpis „Email: faktura VAT PDF, statusy wysyłki” w §16 Faza 3 `ARCHITECTURE.md` oddaje, że statusy wysyłki są zrobione, a faktura VAT PDF nadal otwarta (no test).
  Verify: npx vitest run --project=integration tests/integration/admin-change-order-status.integration.test.ts => wszystkie testy przechodzą
