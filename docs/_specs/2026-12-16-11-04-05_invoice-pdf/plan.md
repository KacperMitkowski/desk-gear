Invoke the viber:spec-implementor skill to implement this plan.

# Faktura VAT w PDF: wystawienie przy PAID i pobieranie

Spec: docs/\_specs/2026-12-16-11-04-05_invoice-pdf/spec.md
Plan: C:/Users/Dell/.claude/plans/modular-doodling-blanket-of-e248428e-b2b5-4e8a-90fa-e0d1f7c088ab.md
Issue: #75

## Order

- Wave 1: T1
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4
- Wave 5: T5

## Tasks

### T1 - Dodaj model Invoice i sekwencję invoice_number_seq

Delivers: Baza ma tabelę faktur powiązaną 1:1 z zamówieniem i osobną sekwencję numerów faktur, gotowe pod wystawianie i pobieranie.
Covers: R4, R6, R7
Files: prisma/schema.prisma
Blocked-by: none
TDD: none (shape)
Tests: none
Seam: none
Model: haiku
DoD:

- Model `Invoice` w prisma/schema.prisma ma unikalne `orderId` (relacja 1:1 z `Order`, onDelete Cascade), unikalny `number`, `issuedAt` i `saleDate` (R4), a `Order` ma relację `invoice`.
- Nowa migracja wygenerowana do katalogu prisma/migrations tworzy tabelę faktur i osobną sekwencję `invoice_number_seq` bez zerowania (R6, R7); coder podaje jej ścieżkę w `FILES:`.
  Verify: npx prisma validate => schema jest poprawna

### T2 - Wystawiaj fakturę przy każdej zmianie zamówienia na PAID

Delivers: Zamówienie z fakturą zmienione na PAID z webhooka Stripe albo ręcznie przez admina ma rekord faktury z numerem FV/<rok>/<n>, datą wystawienia i datą sprzedaży; zamówienie bez faktury go nie dostaje.
Covers: R1, R2, R3, R4, R6, R7, D1, D3
Files: +features/orders/services/invoice-number.ts, +features/orders/services/invoice-number.test.ts, features/orders/services/order.service.ts, features/orders/repositories/order.repository.ts, +tests/integration/invoice-issue.integration.test.ts, tests/integration/order-change-status.integration.test.ts, tests/integration/stripe-webhook.integration.test.ts, tests/integration/admin-change-order-status.integration.test.ts, features/orders/CLAUDE.md
Blocked-by: T1
TDD: required
Tests: integration
Seam: buildInvoiceNumber, changeStatus, POST /api/webhooks/stripe, changeOrderStatusAction | features/orders/services/invoice-number.test.ts, tests/integration/invoice-issue.integration.test.ts, tests/integration/order-change-status.integration.test.ts, tests/integration/stripe-webhook.integration.test.ts, tests/integration/admin-change-order-status.integration.test.ts
Hard: concurrency: numer z sekwencji i rekord faktury muszą powstać w transakcji zmiany statusu, a równoległe płatności nie mogą dostać tego samego numeru.
Model: opus
DoD:

- `buildInvoiceNumber` daje numer w postaci z R6: rok wystawienia w Europe/Warsaw (także na przełomie roku), `<n>` dopełnione zerami do 4 cyfr, a powyżej 9999 dłuższe.
- `changeStatus` na PAID zamówienia z `invoiceRequired = true` zapisuje w tej samej transakcji rekord faktury z numerem z `invoice_number_seq`, datą wystawienia i datą sprzedaży równą dniowi zmiany w Europe/Warsaw (R1, R4, R6); zamówienie z `invoiceRequired = false` nie dostaje rekordu (R3).
- Gdy rekordu faktury nie da się zapisać, `changeStatus` rzuca błąd, a zamówienie zostaje w poprzednim statusie bez nowego wiersza historii (R2).
- Równoległe zmiany na PAID kilku zamówień z fakturą dają rekordy o różnych numerach (R7).
- Zdarzenie `checkout.session.completed` dla zamówienia z fakturą zapisuje PAID razem z rekordem faktury (R1.1); gdy rekord nie powstaje, webhook odpowiada 500, a zamówienie zostaje PENDING (R2).
- Ręczna zmiana na PAID przez `changeOrderStatusAction` zamówienia z fakturą zapisuje rekord faktury (R1.2).
- features/orders/CLAUDE.md opisuje wystawienie faktury przy PAID w `changeStatus` i numer `FV/<rok>/<n>` z `invoice_number_seq` (no test).
  Verify: npx vitest run features/orders/services/invoice-number.test.ts tests/integration/invoice-issue.integration.test.ts tests/integration/order-change-status.integration.test.ts tests/integration/stripe-webhook.integration.test.ts tests/integration/admin-change-order-status.integration.test.ts => wszystkie testy zielone

### T3 - Udostępnij PDF faktury pod /orders/<numer>/invoice

Delivers: Właściciel zamówienia, admin i gość z cookie zamówienia pobierają PDF faktury z nagłówkiem, datami, numerem zamówienia, sprzedawcą i nabywcą; każdy inny dostaje 404.
Covers: R5, R10, R11, R12, R16, R17, R18, R22, D2, D5, D6, D7, D10
Files: +features/orders/invoice-seller.ts, +features/orders/services/invoice.service.ts, +features/orders/components/invoice-pdf-document.tsx, +features/orders/fonts/Roboto-Regular.ttf, +features/orders/fonts/Roboto-Bold.ttf, +app/orders/[orderNumber]/invoice/route.ts, features/orders/repositories/order.repository.ts, features/orders/types.ts, i18n/pl/orders/orders.json, package.json, package-lock.json, next.config.ts, +tests/integration/order-invoice-download.integration.test.ts, features/orders/CLAUDE.md
Blocked-by: T1
TDD: required
Tests: integration
Seam: GET /orders/<numer>/invoice | tests/integration/order-invoice-download.integration.test.ts
Hard: security: dostęp do dokumentu z danymi nabywcy musi odpowiadać dokładnie stronom zamówienia, a każdy inny przypadek dawać ten sam 404.
UI: typography, layout-spacing
Model: opus
DoD:

- `GET /orders/<numer>/invoice` (runtime Node) dla zamówienia z rekordem faktury odpowiada 200 według Contracts, z nazwą pliku `faktura-FV-<rok>-<n>.pdf` (R16), dla zalogowanego właściciela (R17.1), admina przy dowolnym zamówieniu (R17.2) i gościa z cookie `__dg_order` tego numeru (R17.3).
- Każdy inny widz, nieznany numer i zamówienie bez rekordu faktury dostają 404 (R18).
- Dwa pobrania tej samej faktury zwracają identyczne bajty, a PDF nie jest nigdzie zapisywany (R5).
- Zamówienie anulowane po PAID nadal zwraca PDF swojej faktury (R22).
- PDF (`@react-pdf/renderer` z fontem Roboto Regular i Bold z repo, D6) ma nagłówek, daty wystawienia i sprzedaży oraz numer zamówienia z R12, kolumnę Sprzedawca z danymi i dopiskiem z R10 (stałe w features/orders/invoice-seller.ts, D5) i kolumnę Nabywca z R11 (no test).
- features/orders/CLAUDE.md opisuje pobieranie faktury i jego dostęp (no test).
  Verify: npx vitest run --project=integration tests/integration/order-invoice-download.integration.test.ts => wszystkie testy zielone

### T4 - Dodaj do PDF faktury pozycje z VAT 23% i podsumowanie

Delivers: PDF faktury pokazuje tabelę pozycji z kwotami netto, VAT i brutto (dostawa tylko gdy płatna) oraz podsumowanie z kwotą zapłaconą.
Covers: R8, R9, R13, R14, R15, D4
Files: +features/orders/invoice-vat.ts, +features/orders/invoice-vat.test.ts, features/orders/components/invoice-pdf-document.tsx, features/orders/services/invoice.service.ts, features/orders/types.ts, i18n/pl/orders/orders.json
Blocked-by: T3
TDD: required
Tests: unit
Seam: invoice-vat (wyliczenie pozycji i sum faktury) | features/orders/invoice-vat.test.ts
UI: typography, data-display
Model: sonnet
DoD:

- Wyliczenie pozycji ze snapshotu zamówienia daje dla każdej pozycji brutto, netto, VAT i cenę jednostkową netto według R8, ze stawką 23% jako stałą w kodzie (D4).
- Dostawa jest pozycją tylko przy koszcie powyżej 0,00 zł (R14).
- Razem netto i razem VAT to sumy pozycji, a razem brutto równa się `total` zamówienia (R9).
- PDF ma tabelę pozycji z kolumnami z R13 i podsumowanie z R15, z kwotami w formacie złotych sklepu (no test).
  Verify: npx vitest run --project=unit features/orders/invoice-vat.test.ts => wszystkie testy zielone

### T5 - Pokaż numer faktury i pobieranie w sekcji Faktura

Delivers: Sekcja „Faktura” na stronie zamówienia w koncie, u admina i na stronie podziękowania pokazuje numer faktury i przycisk pobrania po wystawieniu, komunikat dla zamówienia PENDING i same dane nabywcy dla zamówień opłaconych przed wdrożeniem.
Covers: R19, R20, R21, D8, D9
Files: features/orders/types.ts, features/orders/order-invoice.ts, features/orders/order-invoice.test.ts, features/orders/repositories/order.repository.ts, features/orders/components/order-invoice-entry.tsx, features/orders/components/order-invoice-entry.test.tsx, app/account/orders/[orderNumber]/page.tsx, app/admin/orders/[number]/page.tsx, app/checkout/[orderNumber]/thank-you/page.tsx, i18n/pl/orders/orders.json, lib/routes.ts, tests/integration/order-view-invoice.integration.test.ts, tests/integration/account-order-details.integration.test.ts, tests/integration/admin-order-details.integration.test.ts, tests/integration/checkout-thank-you.integration.test.ts, ARCHITECTURE.md
Blocked-by: T1
TDD: required
Tests: integration
Seam: toOrderInvoice, OrderInvoiceEntry, getOrderForViewer, getOrderForAdmin, strony zamówienia w koncie, u admina i podziękowania | features/orders/order-invoice.test.ts, features/orders/components/order-invoice-entry.test.tsx, tests/integration/order-view-invoice.integration.test.ts, tests/integration/account-order-details.integration.test.ts, tests/integration/admin-order-details.integration.test.ts, tests/integration/checkout-thank-you.integration.test.ts
UI: typography, accessibility
Model: sonnet
DoD:

- `OrderInvoiceEntry` zamówienia z wystawioną fakturą pokazuje „Numer faktury: FV/<rok>/<n>” i przycisk-link „Pobierz fakturę (PDF)” do `ROUTES.ORDER_INVOICE(<numer>)` (R19).
- `OrderInvoiceEntry` zamówienia z fakturą w statusie PENDING pokazuje komunikat z R20, bez numeru i przycisku.
- `OrderInvoiceEntry` zamówienia z danymi faktury bez rekordu faktury poza PENDING pokazuje tylko dane nabywcy, bez numeru, przycisku i komunikatu (R21).
- `getOrderForViewer` i `getOrderForAdmin` zwracają w widoku faktury numer z rekordu faktury, a dla zamówienia bez rekordu widok bez numeru (R19, R21).
- Strona zamówienia w koncie (R19.1), strona zamówienia u admina (R19.2) i strona podziękowania (R19.3) pokazują w sekcji „Faktura” numer i link pobrania dla zamówienia z wystawioną fakturą.
- ARCHITECTURE.md opisuje numer faktury, pobieranie i route `/orders/<numer>/invoice` przy sekcji „Faktura” strony podziękowania (no test).
  Verify: npx vitest run features/orders/order-invoice.test.ts features/orders/components/order-invoice-entry.test.tsx tests/integration/order-view-invoice.integration.test.ts tests/integration/account-order-details.integration.test.ts tests/integration/admin-order-details.integration.test.ts tests/integration/checkout-thank-you.integration.test.ts => wszystkie testy zielone
