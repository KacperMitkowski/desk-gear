# Outcome: Faktura VAT w PDF: wystawienie przy PAID i pobieranie

Issue: #75

## Summary

Delivered: R1-R4, R6-R7 (faktura `FV/<rok>/<n>` z sekwencji `invoice_number_seq` powstaje w transakcji zmiany na PAID, z webhooka i ręcznie przez admina, tylko dla `invoiceRequired = true`; błąd zapisu cofa zmianę statusu, więc webhook daje 500), R5 i R16-R18 oraz R22 (`GET /orders/<numer>/invoice` zwraca PDF generowany przy każdym pobraniu, z dostępem jak strony zamówienia i 404 w pozostałych przypadkach, także po anulowaniu), R8-R15 (PDF po polsku z VAT 23%, sprzedawcą, nabywcą, tabelą pozycji, dostawą tylko gdy płatna i podsumowaniem), R19-R21 (sekcja „Faktura” na stronach konta, admina i podziękowania pokazuje numer i przycisk pobrania, komunikat dla PENDING, a dla zamówień sprzed wdrożenia same dane nabywcy).
Not delivered: none
Spec drift: none
Next: testy nie były uruchomione w tej sesji (facts: tests SKIP), więc pełny przebieg trzeba puścić przed scaleniem. Migrację `20261216120000_add_invoice` zastosowano tylko na gałęzi dev Neon, produkcja jej jeszcze nie ma. Tabela PDF z T4 nie miała własnego uruchomienia, pokrywa ją test integracyjny pobrania z T3. Finding końcowego review (Minor) nadal stoi: ARCHITECTURE.md (model `Order` w okolicy linii 872 i diagram ER około linii 595) nie zawiera relacji `invoice`, modelu `Invoice` ani sekwencji `invoice_number_seq`. Faza P2 (faktura w mailu) poza tym runem.

## Tasks

- T1 - Dodaj model Invoice i sekwencję invoice_number_seq: done f9497db
- T2 - Wystawiaj fakturę przy każdej zmianie zamówienia na PAID: done 07f97c9
- T3 - Udostępnij PDF faktury pod /orders/<numer>/invoice: done 01a77e4
- T4 - Dodaj do PDF faktury pozycje z VAT 23% i podsumowanie: done e7d2185
- T5 - Pokaż numer faktury i pobieranie w sekcji Faktura: done eef3ea3

## Notes

### T1

- decision | Typ kolumny sale_date (open: DATE czy timestamp) | @db.Date, bo R4 mówi o dniu zmiany na PAID w Europe/Warsaw; app ma podać wartość jawnie (brak default).
- decision | issuedAt: czy ma default | default(now()) jak created_at; app może nadpisać wartością z tej samej transakcji.
- decision | Nazwa tabeli i kolumn | tabela "invoice" (@@map), kolumny snake_case zgodnie z resztą schematu; unikalne indeksy invoice_order_id_key i invoice_number_key (generowane przez Prisma).
- decision | Sekwencja w tej samej migracji co tabela | Plik 20261216120000_add_invoice/migration.sql zawiera CREATE SEQUENCE "invoice_number_seq" oraz CREATE TABLE; migracja spoza Files taska, zgłoszona w FILES: (DoD.2 bez niej niespełnialne).
- decision | Migracja bez połączenia z bazą | SQL wygenerowany przez `prisma migrate diff --from-schema/--to-schema` (stary schemat z HEAD vs nowy), nie przez migrate dev; baza nie była dotykana.

### T2

- decision | Gdzie liczyć datę sprzedaży | Czysta `warsawSaleDate(paidAt)` w invoice-number.ts: dzień Europe/Warsaw jako północ UTC (kolumna DATE, Prisma zapisuje część UTC). Pokryta tylko przez seam changeStatus (invoice-issue: vi.setSystemTime na 2026-12-31T23:30Z -> sale_date 2027-01-01), bo seam unitowy to tylko buildInvoiceNumber.
- decision | Kolejność w applyStatusChange | Faktura po zmianie statusu i wierszu historii; błąd zapisu faktury rzuca i cofa całą transakcję (własną albo wołającego - webhook -> 500).
- decision | issuedAt | Podawane jawnie z kodu (ta sama chwila co saleDate), nie default(now()) bazy.
- decision | order-change-status.integration.test.ts | Bez zmian: testy changeStatus z fakturą są w nowym invoice-issue.integration.test.ts; istniejące zamówienia mają invoiceRequired=false i dalej przechodzą.

### T3

- decision | Skąd service bierze dane PDF | `findOrderByNumber` (istniejący OrderView: userId, nabywca przez toOrderInvoice, pozycje i kwoty dla T4) plus nowe `findInvoiceByOrderId`; T4 nie ma repozytorium w Files, a OrderView ma już items/shipping/total.
- decision | Kto jest adminem i czy cookie liczy się dla zalogowanego | Admin po `session.user.role === "ADMIN"` (każde zamówienie); zalogowany nie-admin tylko po userId, cookie zamówienia nic mu nie daje - tak jak getOrderForViewer na stronie podziękowania.
- decision | Kształt 404 | Pusty `new Response(null, {status: 404})` dla każdego przypadku, bez notFound(): Next i tak zamienia notFound() w route handlerze na taki sam pusty 404, a test widzi status wprost.
- decision | Dodatkowy nagłówek | `Cache-Control: private, no-store` obok kontraktu, bo dokument niesie dane nabywcy.
- decision | next.config.ts | @react-pdf/renderer jest już na domyślnej liście serverExternalPackages Next 16; dodane tylko outputFileTracingIncludes dla fontów route'a.
- decision | Font | Roboto v2.138 (googlefonts/roboto, release roboto-unhinted.zip, Apache 2.0), pliki statyczne Regular i Bold.
- decision | Red run | Seam to tylko test integracyjny route'a, brak testów unit/composite, więc według tdd.md brak red run i brak logu red.

### T4

- decision | Kształt obliczeń | `calculateInvoice({items, shipping, total})` w invoice-vat.ts liczy w groszach (liczby całkowite, połówki w górę); netto pozycji z jej brutto (nie cena jedn. netto × ilość), razem brutto = `total` zamówienia bez przeliczania. Stała `VAT_RATE_PERCENT = 23` eksportowana stąd i używana też w PDF.
- decision | Przekazanie do PDF | Service liczy `calculateInvoice(order)` i przekazuje do `InvoicePdfDocument` `calculation` oraz `shippingMethod` (typ `InvoiceDocumentData`); nazwa pozycji dostawy "Dostawa: {metoda}" jak w podsumowaniu zamówienia.
- decision | Red run | Stub zwracał pusty wynik, żeby red był na asercjach; log w blocked/T4.md.red.log.

### T5

- decision | Skąd numer w widoku | `OrderInvoice` dostał pole `number: string | null`; `toOrderInvoice` bierze czwartą wartość `invoiceNumber`, a oba odczyty repozytorium (`findOrderView`, `findOrderForAdmin`) dobierają ją przez `invoice: { select: { number } }`.
- decision | Co pokazuje wpis | `OrderInvoiceEntry` dostaje `orderNumber` i `status`; numer z rekordu daje numer + link niezależnie od statusu (także CANCELLED, D10), brak numeru i status PENDING daje komunikat R20, brak numeru i inny status daje same dane nabywcy (R21).
- decision | Link pobrania | Zwykły `<a>` w `Button asChild` (nie `next/link`): to plik z route handlera, bez prefetchu; `h-11` dla celu dotyku 44 px.
- decision | Zakres testów integracyjnych | Po jednym teście na stronę (numer + link z rekordu faktury) i jeden w `order-view-invoice`; komunikat PENDING i R21 pokrywa test jednostkowy komponentu.
- decision | Logi | Log 1 to uruchomienie samych testów jednostkowych po kodzie, log 2 pełny Verify (31 testów zielone).

### Close

- final review | Minor | ARCHITECTURE.md:872 | The data model in ARCHITECTURE.md is out of date. The `model Order` listing (lines 872-895) and the ER diagram entity (around line 595) still show `Order` without the `invoice Invoice?` relation that prisma/schema.prisma:235 adds. Neither section documents the new `Invoice` model (prisma/schema.prisma:279) or the `invoice_number_seq` sequence.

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
