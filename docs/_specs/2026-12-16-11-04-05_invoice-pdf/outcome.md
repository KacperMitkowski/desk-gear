# Outcome: Faktura VAT w PDF: wystawienie przy PAID i pobieranie

Issue: #75

## Tasks

- T1 - Dodaj model Invoice i sekwencję invoice_number_seq: todo
- T2 - Wystawiaj fakturę przy każdej zmianie zamówienia na PAID: todo
- T3 - Udostępnij PDF faktury pod /orders/<numer>/invoice: todo
- T4 - Dodaj do PDF faktury pozycje z VAT 23% i podsumowanie: todo
- T5 - Pokaż numer faktury i pobieranie w sekcji Faktura: todo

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

### P1 - Wystawienie faktury i PDF do pobrania

- Rekord faktury i numeracja w transakcji PAID, wyliczenie VAT, PDF z treścią z I11, route handler `GET /orders/<numer>/invoice` z dostępem jak strony zamówienia i 404 w pozostałych przypadkach (Q9).
- Sekcja „Faktura” na stronach konta, admina i podziękowania: numer i przycisk po wystawieniu, komunikat dla PENDING, nic dodatkowego dla zamówień sprzed wdrożenia (Q9, Q12, Q13).
- Faktura zostaje po anulowaniu (Q11); lista zamówień bez zmian (Q13).

### P2 - Faktura w mailu

- Mail z potwierdzeniem wysyłany przez webhook po PAID ma PDF w załączniku `faktura-FV-<rok>-<n>.pdf`, jeśli zamówienie ma fakturę; `sendEmail` (lib/email/resend.ts) zaczyna obsługiwać załączniki (Q8); odrzucona opcja: osobny mail z fakturą przy każdym wystawieniu, także przy ręcznym PAID admina.
- Gdy PDF się nie wygeneruje, mail idzie bez załącznika, błąd trafia do logu i Sentry; faktura zostaje do pobrania ze strony zamówienia (Q8).
- Ręczne PAID admina nadal nie wysyła maila: faktura jest wtedy tylko do pobrania (decyzja z P2 Stripe, potwierdzona w Q8).
- Musi dalej działać: mail z potwierdzeniem dla zamówienia bez faktury bez zmian.
