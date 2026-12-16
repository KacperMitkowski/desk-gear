# Faktura VAT w mailu z potwierdzeniem zamówienia

Faza P2 issue #75: PDF faktury w załączniku maila wysyłanego po opłaceniu.

## Goal

Faza P1 wystawia fakturę przy PAID i pozwala ją pobrać ze strony zamówienia, ale klient nie dostaje jej w mailu po opłaceniu (issue #75). Klient, który zapłacił, musi dziś sam wejść na stronę zamówienia, żeby pobrać fakturę.

## Requirements

- R1: Mail z potwierdzeniem zamówienia, które ma fakturę (rekord faktury), ma w załączniku PDF tej faktury o nazwie `faktura-FV-<rok>-<n>.pdf`; wysyłka maili zaczyna obsługiwać załączniki. [CHANGED - was: wysyłka maili nie przyjmuje załączników]
- R2: Plik w załączniku jest identyczny z PDF tej faktury pobieranym ze strony zamówienia.
- R3: Gdy załącznik z R1 jest dołączony, pod nagłówkiem maila „Dziękujemy za zamówienie” jest zdanie „W załączniku przesyłamy fakturę VAT nr {numer faktury}.”.
- R4: Gdy PDF faktury się nie wygeneruje, mail idzie bez załącznika i bez zdania z R3; błąd jest logowany z prefiksem `[order-confirmation]` i komunikatem „Nie udało się wygenerować faktury PDF” wraz z numerem zamówienia i błędem oraz raportowany z tagiem `source: "order-confirmation"`; faktura zostaje do pobrania ze strony zamówienia.
- R5: Mail z potwierdzeniem zamówienia bez faktury (bez rekordu faktury) jest bez zmian: bez załącznika i bez zdania z R3.
- R6: Dokumentacja architektury, w części o modelu danych, zawiera model `Invoice`, relację `invoice` w `Order` i sekwencję `invoice_number_seq`.
  - R6.1: listing modelu `Order`
  - R6.2: diagram ER

## Out of scope

- Ręczne oznaczenie zamówienia jako PAID przez admina nadal nie wysyła maila; faktura jest wtedy tylko do pobrania.

## Must not change

- Mail z potwierdzeniem jest wysyłany przez webhook Stripe po zatwierdzeniu transakcji PAID, w której powstaje rekord faktury.
- Wysyłka potwierdzenia zamówienia nigdy nie rzuca: sprawdza, czy wysyłka maili jest włączona, a błędy loguje z prefiksem `[order-confirmation]` i raportuje z tagiem `source: "order-confirmation"`.

## Decisions

- D1: PDF do maila powstaje bez kontroli dostępu widza, z tych samych danych co PDF do pobrania (R2).
- D2: Zdanie z R3 w treści maila; odrzucona opcja: sam załącznik bez zmian w treści.
- D3: Błąd generowania PDF raportowany z tagiem z R4; odrzucona opcja: osobny tag `source: "invoice-pdf"`.

## Tests

Test integracyjny wysyłki potwierdzenia zamówienia, w którym przechwycone żądanie do API Resend pokazuje załącznik i treść maila (R1-R3, R5), oraz test jednostkowy serwisu potwierdzenia z mockami dla gałęzi błędu generowania PDF (R4).

## Code

- app/api/webhooks/stripe/route.ts:25 | po zapisaniu PAID wysyła mail przez `after(() => sendOrderConfirmation(orderNumber))` | R1
- features/orders/services/order-confirmation.service.ts | `sendOrderConfirmation`: pobiera zamówienie, sprawdza `isEmailEnabled()`, wysyła `sendEmail({ to, subject, react })` z szablonem `OrderConfirmationEmail`, loguje i raportuje błędy, nigdy nie rzuca | R1, R3, R4, R5
- lib/email/templates/order-confirmation.tsx | szablon `OrderConfirmationEmail` | R3, R4, R5
- lib/email/resend.ts | `sendEmail` bez obsługi załączników | R1
- features/orders/services/invoice.service.ts:20 | `getInvoicePdf(numer, widz)` generuje PDF z kontrolą dostępu widza | R1, R2
- features/orders/services/invoice.service.ts:9 | helper budujący nazwę pliku `faktura-FV-<rok>-<n>.pdf` | R1
- tests/integration/order-confirmation.integration.test.ts | MSW przechwytuje `https://api.resend.com/emails` | R1, R2, R3, R5
- features/orders/services/order-confirmation.service.test.ts | testy serwisu na mockach | R4
- ARCHITECTURE.md:872 | listing `model Order` (około linii 872) | R6
- ARCHITECTURE.md:595 | diagram ER (około linii 595) | R6

## Phases

Wspólne dla faz:

- Każda zmiana zamówienia z fakturą na PAID (webhook albo admin) tworzy rekord faktury w tej samej transakcji; brak rekordu cofa zmianę statusu (Q2); odrzucona opcja: tylko z webhooka.
- Rekord: numer, data wystawienia, data sprzedaży (dzień PAID, Europe/Warsaw); PDF generowany z niezmiennych snapshotów, nieprzechowywany (Q4); odrzucona: zapis PDF.
- Numer `FV/<rok>/<n>`, osobna sekwencja Postgresa, min. 4 cyfry, bez zerowania co roku (Q3); odrzucona: licznik od 1 co roku.
- VAT 23% stała w kodzie, netto = brutto / 1,23 zaokrąglone per pozycja, VAT = brutto − netto, razem brutto = `total` (Q1); odrzucona: stawka na produkcie.
- Sprzedawca: stałe w kodzie, „Desk Gear sp. z o.o.”, „ul. Przykładowa 1”, „00-001 Warszawa”, NIP „5252248481”, dopisek „Sklep demonstracyjny, dokument nie jest fakturą w rozumieniu przepisów” (Q5, Q6).
- Nabywca z checkoutu: `billingAddress.fullName`, adres do faktury, `vatId`.
- PDF przez `@react-pdf/renderer` z fontem Roboto w repo (Q7).
- Poza zakresem: KSeF, korekty, proforma, uzupełnianie wstecz.

### P1 - Wystawienie faktury i PDF do pobrania (built)

- Rekord faktury i numeracja w transakcji PAID, wyliczenie VAT, PDF z treścią z I11, route handler `GET /orders/<numer>/invoice` z dostępem jak strony zamówienia i 404 w pozostałych przypadkach (Q9).
- Sekcja „Faktura” na stronach konta, admina i podziękowania: numer i przycisk po wystawieniu, komunikat dla PENDING, nic dodatkowego dla zamówień sprzed wdrożenia (Q9, Q12, Q13).
- Faktura zostaje po anulowaniu (Q11); lista zamówień bez zmian (Q13).

### P2 - Faktura w mailu

- Mail z potwierdzeniem wysyłany przez webhook po PAID ma PDF w załączniku `faktura-FV-<rok>-<n>.pdf`, jeśli zamówienie ma fakturę; `sendEmail` (lib/email/resend.ts) zaczyna obsługiwać załączniki (Q8); odrzucona opcja: osobny mail z fakturą przy każdym wystawieniu, także przy ręcznym PAID admina.
- Gdy PDF się nie wygeneruje, mail idzie bez załącznika, błąd trafia do logu i Sentry; faktura zostaje do pobrania ze strony zamówienia (Q8).
- Ręczne PAID admina nadal nie wysyła maila: faktura jest wtedy tylko do pobrania (decyzja z P2 Stripe, potwierdzona w Q8).
- Musi dalej działać: mail z potwierdzeniem dla zamówienia bez faktury bez zmian.
