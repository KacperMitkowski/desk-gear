# Faktura VAT w PDF

Wystawienie faktury przy opłaceniu zamówienia i PDF do pobrania (issue #75, faza P1).

## Goal

Klient firmowy może w checkoucie zaznaczyć „Chcę fakturę na firmę” i zamówienie zapisuje dane do faktury, ale sklep żadnej faktury nie wystawia. Klient nie dostaje więc dokumentu, o który prosił, a admin nie ma go czym obsłużyć. Ceny są tylko brutto i nigdzie nie ma stawki VAT ani kwot netto.

## Requirements

- R1: Każda zmiana zamówienia z `invoiceRequired = true` na PAID tworzy rekord faktury w tej samej transakcji co zmiana statusu.
  - R1.1: zmiana z webhooka Stripe
  - R1.2: zmiana ręczna przez admina
- R2: Gdy rekord faktury nie powstanie, zmiana statusu na PAID też się cofa; webhook odpowiada wtedy 500 i Stripe ponawia.
- R3: Zamówienie bez faktury (`invoiceRequired = false`) nie dostaje rekordu faktury przy zmianie na PAID.
- R4: Rekord faktury trzyma numer, datę wystawienia i datę sprzedaży; data sprzedaży to dzień zmiany na PAID w strefie Europe/Warsaw.
- R5: PDF nie jest przechowywany; powstaje przy każdym pobraniu z niezmiennych snapshotów zamówienia i rekordu faktury, więc każde pobranie daje ten sam wynik.
- R6: Numer faktury ma postać `FV/<rok>/<n>`: `<rok>` to rok wystawienia w Europe/Warsaw, `<n>` to następna wartość osobnej sekwencji Postgresa, dopełniona zerami do co najmniej 4 cyfr (powyżej 9999 cyfr przybywa); sekwencja nie jest zerowana co roku.
- R7: Numer faktury nie powtarza się przy równoczesnych płatnościach.
- R8: Dla każdej pozycji faktury: brutto = cena jednostkowa brutto ze snapshotu × ilość; netto = brutto / 1,23 zaokrąglone do grosza; VAT = brutto − netto; cena jednostkowa netto = cena jednostkowa brutto / 1,23 zaokrąglona do grosza. Stawka 23% obowiązuje dla wszystkich produktów i dostawy.
- R9: Razem netto i razem VAT to sumy pozycji; razem brutto równa się `total` zamówienia.
- R10: Sprzedawca na fakturze: „Desk Gear sp. z o.o.”, „ul. Przykładowa 1”, „00-001 Warszawa”, NIP „5252248481”; pod jego danymi dopisek „Sklep demonstracyjny, dokument nie jest fakturą w rozumieniu przepisów”.
- R11: Nabywca na fakturze: nazwa firmy z `billingAddress.fullName`, adres do faktury z `billingAddress` (ulica, numer mieszkania, kod pocztowy, miasto, kraj), NIP z `vatId`.
- R12: PDF jest po polsku i ma nagłówek „Faktura VAT nr FV/<rok>/<n>”, datę wystawienia, datę sprzedaży i numer zamówienia, a pod nimi dwie kolumny: Sprzedawca (R10) i Nabywca (R11).
- R13: PDF ma tabelę pozycji z kolumnami: Lp., nazwa produktu z wariantem, ilość, j.m. „szt.”, cena jedn. netto, wartość netto, stawka VAT („23%”), kwota VAT, wartość brutto.
- R14: Dostawa jest pozycją tabeli tylko wtedy, gdy kosztuje więcej niż 0,00 zł.
- R15: PDF ma podsumowanie: razem netto, VAT 23%, razem brutto, a pod nim „Sposób płatności: karta (Stripe)” i „Zapłacono: {brutto}”. Wszystkie kwoty są w formacie złotych jak w sklepie.
- R16: `GET /orders/<numer>/invoice` zwraca PDF faktury jako załącznik o nazwie `faktura-FV-<rok>-<n>.pdf`.
- R17: PDF z R16 dostają te same osoby co strony zamówienia.
  - R17.1: zalogowany właściciel zamówienia
  - R17.2: admin, dla każdego zamówienia
  - R17.3: gość z cookie `__dg_order` z numerem tego zamówienia
- R18: W każdym innym przypadku niż R17, także gdy zamówienie nie ma jeszcze faktury, R16 odpowiada 404.
- R19: Po wystawieniu faktury sekcja „Faktura” pokazuje „Numer faktury: FV/<rok>/<n>” i przycisk-link „Pobierz fakturę (PDF)” do R16. [CHANGED - was: sekcja pokazuje tylko firmę, NIP i adres]
  - R19.1: strona zamówienia w koncie
  - R19.2: strona zamówienia u admina
  - R19.3: strona podziękowania
- R20: Na tych samych stronach co R19 sekcja „Faktura” zamówienia z fakturą w statusie PENDING pokazuje „Faktura zostanie wystawiona po opłaceniu zamówienia.”
- R21: Zamówienia opłacone przed wdrożeniem (z danymi faktury, bez rekordu faktury) nie dostają faktury wstecz; ich sekcja „Faktura” pokazuje dane nabywcy bez numeru, bez przycisku i bez komunikatu.
- R22: Zamówienie anulowane po PAID zachowuje fakturę i nadal można ją pobrać przez R16.

## Out of scope

- Lista zamówień w koncie i u admina się nie zmienia i nie pokazuje numeru faktury.
- KSeF, korekty faktur, faktury proforma, uzupełnianie faktur wstecz.
- Faktura w mailu (faza P2).
- Kwota słownie w PDF.

## Must not change

- Zmiana statusu z historią i zwrotem stanu przy anulowaniu.
- Webhook z idempotencją `ProcessedStripeEvent` i mailem z potwierdzeniem.
- Maile o wysyłce i doręczeniu.
- Strony zamówienia.
- E2e checkoutu z fakturą („guest checkout with invoice and a separate invoice address”).

## Decisions

- D1: Faktura powstaje przy każdej zmianie na PAID, z webhooka i ręcznie przez admina (R1); odrzucona opcja: faktura tylko przy PAID z webhooka.
- D2: PDF nie jest przechowywany, powstaje przy każdym pobraniu (R5); odrzucona opcja: zapis PDF w bazie albo w Vercel Blob.
- D3: Numeracja `FV/<rok>/<n>` z jedną sekwencją bez zerowania co roku, ten sam wzorzec co numer zamówienia (R6); odrzucona opcja: `FV/<n>/<rok>` z licznikiem od 1 w każdym roku.
- D4: Jedna stawka VAT 23% jako stała w kodzie (R8); odrzucona opcja: stawka VAT na produkcie w bazie i w formularzu admina.
- D5: Dane sprzedawcy to stałe w jednym pliku kodu, z dopiskiem o sklepie demonstracyjnym (R10); odrzucone opcje: zmienne środowiskowe; dane bez dopisku.
- D6: PDF generuje `@react-pdf/renderer` po stronie serwera w runtime Node, z fontem TTF w repo (Roboto Regular i Bold), bo standardowe fonty PDF nie mają polskich znaków; odrzucona opcja: `pdf-lib`.
- D7: Pobieranie także na stronie podziękowania, dla gościa z cookie zamówienia (R17.3); odrzucona opcja: bez pobierania na stronie podziękowania.
- D8: Numer faktury widoczny w sekcji „Faktura” (R19); odrzucona opcja: numer tylko w PDF.
- D9: Bez uzupełniania faktur wstecz (R21); odrzucona opcja: jednorazowy skrypt uzupełniający.
- D10: Faktura zostaje po anulowaniu (R22); odrzucona opcja: ukrycie pobierania po anulowaniu.

## Contracts

```
GET /orders/<numer>/invoice
  200: application/pdf, Content-Disposition: attachment; filename="faktura-FV-<rok>-<n>.pdf"
  404: brak dostępu (R18) albo brak faktury
```

## Tests

Wyliczenie VAT i numer faktury testami jednostkowymi. Wystawienie faktury przy PAID (webhook i admin) oraz równoczesne płatności testami integracyjnymi na bazie. Route handler pobierania i dostęp testami integracyjnymi. Sekcja „Faktura” testem komponentu.

## Code

- prisma/schema.prisma:225-227 | pola zamówienia `invoiceRequired`, `vatId`, `billingAddress` | R1, R3, R11
- prisma/schema.prisma:149 | `ProductVariant.priceGross`, ceny tylko brutto | R8
- features/orders/order-invoice.ts | `toOrderInvoice` składa widok faktury z trzech pól (null, gdy niekompletne) | R19, R20, R21
- features/orders/components/order-invoice-entry.tsx | `OrderInvoiceEntry` pokazuje wpis „Faktura” (firma, NIP, adres) | R19, R20, R21
- /account/orders/[orderNumber] page.tsx:59 | strona zamówienia w koncie renderuje wpis „Faktura” | R19.1, R20, R21
- /admin/orders/[number] page.tsx:68 | strona zamówienia u admina renderuje wpis „Faktura” | R19.2, R20, R21
- /checkout/[orderNumber]/thank-you page.tsx:59 | strona podziękowania renderuje wpis „Faktura” | R19.3, R20, R21
- features/orders/services/stripe-webhook.service.ts:93-100 | `markOrderPaid` ustawia PAID przez `changeStatus` w jednej transakcji z wierszem `ProcessedStripeEvent`; nieoczekiwany błąd daje 500 i Stripe ponawia | R1.1, R2
- features/admin/actions/change-order-status.action.ts | `changeOrderStatusAction`, ręczna zmiana statusu przez admina | R1.2
- features/orders/services/order.service.ts:48 | `changeStatus`, jedyna droga zmiany statusu | R1, R2, R3
- features/orders/services/order-number.ts:5 | `buildOrderNumber`, wzorzec numeru zamówienia | R6
- features/orders/repositories/order.repository.ts:137 | sekwencja `order_number_seq` | R6, R7
- features/orders/services/order.service.ts:157 | `getOrderForViewer`, dostęp do zamówienia (także gość z cookie `__dg_order`) | R17, R18
- features/orders/services/order-number.test.ts | wzorzec testu jednostkowego | R6, R8
- tests/integration/stripe-webhook.integration.test.ts | wzorzec testu integracyjnego na bazie | R1, R2, R7
- features/orders/components/order-invoice-entry.test.tsx | wzorzec testu komponentu | R19, R20, R21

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
