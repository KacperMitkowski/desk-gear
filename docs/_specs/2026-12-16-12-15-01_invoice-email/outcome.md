# Outcome: Faktura VAT w załączniku maila z potwierdzeniem zamówienia

Issue: #75

## Tasks

- T1 - Dołącz PDF faktury do maila z potwierdzeniem zamówienia: done 04717af
- T2 - Wyślij mail bez faktury, gdy PDF się nie wygeneruje: done d8379eb
- T3 - Opisz model Invoice w dokumentacji architektury: done f6763dc

## Notes

### T1

- decision | how the mail shares the PDF build with getInvoicePdf | exported `buildInvoicePdf(order: OrderView)` from invoice.service.ts (no viewer check); getInvoicePdf calls it after access checks. The mail passes `invoiceNumber` to the template only when the PDF was built (T2 adds the failure path: a throw from buildInvoicePdf is currently caught by the outer catch, so no mail is sent until T2).
- decision | TDD red run | task has only an integration test at the seam, so no unit/composite test and no red run.

### T2

- decision | message form of the PDF failure log | console.error(`[order-confirmation] Nie udało się wygenerować faktury PDF dla zamówienia <number>`, error): number in the message, error as the second argument, like the send-failure log.

### T3

- decision | Listing Order w sekcji 5.5 jest szkicem bez @map; model Invoice w listingu | Przepisany z faktycznego schema.prisma (z @map/@@map), żeby dokument zgadzał się z kodem
- decision | Sekwencja invoice_number_seq nie jest modelem Prisma | Wzmiankowana komentarzem przy modelu Invoice w listingu 5.5 (CREATE SEQUENCE w migracji 20261216120000_add_invoice)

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
