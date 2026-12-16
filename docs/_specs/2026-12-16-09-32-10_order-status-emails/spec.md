# Maile o wysyłce i doręczeniu zamówienia

Klient dostaje mail, gdy admin oznaczy zamówienie jako wysłane albo doręczone (issue #74).

## Goal

Klient dostaje dziś tylko mail z potwierdzeniem zamówienia (wysyłany przez webhook Stripe po PAID); o wysyłce i doręczeniu nie wie nic, chyba że zajrzy do historii zamówienia. Dotyczy to każdego klienta sklepu, z kontem i gościa. Statusy SHIPPED i DELIVERED ustawia wyłącznie admin w panelu, więc to jego zmiana statusu ma informować klienta. Zmiana realizuje punkt „Email: faktura VAT PDF, statusy wysyłki” z Fazy 3 w ARCHITECTURE.md §16 w części o statusach wysyłki.

## Requirements

- R1: Gdy admin zmieni status zamówienia na SHIPPED, klient dostaje mail o wysyłce (treść: R8, R10).
- R2: Gdy admin zmieni status zamówienia na DELIVERED, klient dostaje mail o doręczeniu (treść: R8, R11).
- R3: Żadna inna zmiana statusu nie wysyła nowego maila.
  - R3.1: ręczna zmiana na PAID przez admina
  - R3.2: zmiana na PROCESSING
  - R3.3: zmiana na CANCELLED przez admina
  - R3.4: zmiana na CANCELLED przez webhook Stripe
- R4: Mail jest wysyłany po zapisaniu zmiany statusu; odpowiedź akcji zmiany statusu dla admina nie czeka na wysyłkę przez Resend.
- R5: Porażka przy wysyłce nie cofa zmiany statusu: jest logowana (console.error) i raportowana do Sentry z tagiem `source: "order-status-email"`; admin nie widzi żadnego komunikatu o mailu.
  - R5.1: błąd Resend
  - R5.2: brak zamówienia w chwili wysyłki
- R6: Gdy Resend nie jest skonfigurowany (dev, preview), mail nie jest wysyłany; poza produkcją (NODE_ENV !== "production") zostaje tylko console.info, jak w mailu z potwierdzeniem.
- R7: Odbiorcą maila jest adres e-mail zapisany w zamówieniu, także gdy konto ma dziś inny adres.
- R8: Oba maile mają ten sam układ i wygląd co mail z potwierdzeniem (szare tło, biały kontener o szerokości 480 px, ciemny przycisk) i zawierają: nagłówek h1, jedno zdanie o statusie, „Numer zamówienia: {orderNumber}”, sekcję „Zamówione produkty” z każdą pozycją (nazwa produktu, atrybuty wariantu, „Ilość: {quantity}”), sekcję „Adres dostawy” (jak adres w potwierdzeniu) i przycisk „Zobacz zamówienie” (R9). Maile nie zawierają cen, sum ani danych faktury.
- R9: Obecność przycisku „Zobacz zamówienie” zależy od rodzaju zamówienia, tak samo jak w potwierdzeniu:
  - R9.1: zamówienie z kontem (`userId` różny od null): mail ma przycisk prowadzący do bezwzględnego adresu `${AUTH_URL}/account/orders/<numer>`
  - R9.2: zamówienie gościa: mail nie ma przycisku, bo gość nie ma dostępu do strony zamówienia z maila
- R10: Mail o wysyłce (SHIPPED) ma teksty:
  - R10.1: temat „Zamówienie {orderNumber} zostało wysłane”
  - R10.2: podgląd (Preview) „Twoje zamówienie {orderNumber} jest w drodze”
  - R10.3: nagłówek „Twoje zamówienie jest w drodze”
  - R10.4: zdanie „Przekazaliśmy Twoje zamówienie kurierowi. Wkrótce dotrze na adres podany poniżej.”
- R11: Mail o doręczeniu (DELIVERED) ma teksty:
  - R11.1: temat „Zamówienie {orderNumber} zostało doręczone”
  - R11.2: podgląd „Twoje zamówienie {orderNumber} dotarło”
  - R11.3: nagłówek „Twoje zamówienie zostało doręczone”
  - R11.4: zdanie „Zamówienie dotarło na adres podany poniżej. Dziękujemy za zakupy w Desk Gear!”
- R12: Wspólne napisy obu maili („Numer zamówienia: {orderNumber}”, „Zamówione produkty”, „Ilość: {quantity}”, „Adres dostawy”, „Zobacz zamówienie”) są takie same jak w mailu z potwierdzeniem; teksty maili są w pliku tłumaczeń zamówień.
- R13: Dokumentacja opisuje maile przy SHIPPED i DELIVERED.
  - R13.1: dokumentacja modułu zamówień (obok opisu, kiedy idzie mail z potwierdzeniem)
  - R13.2: ARCHITECTURE.md, gdzie wpis „Email: faktura VAT PDF, statusy wysyłki” w §16 oddaje, że statusy wysyłki są zrobione

## Out of scope

- Numer przesyłki i link do śledzenia kuriera.
- Maile o anulowaniu zamówienia.
- SMS.

## Must not change

- Zmiana statusu przez admina zapisuje autora w historii i odświeża listę oraz szczegóły zamówienia w panelu.
- Webhook Stripe działa bez zmian i nadal wysyła mail z potwierdzeniem zamówienia po PAID.
- Test e2e „admin processes order” przeprowadza zamówienie przez W realizacji -> Wysłane -> Dostarczone; w CI e2e ma klucz zastępczy Resend (`re_ci_placeholder`), więc wysyłka dostaje błąd i jest tylko logowana (R5), bez wpływu na test.

## Decisions

- D1: Mail tylko przy SHIPPED i DELIVERED (R3); odrzucona opcja: mail także przy PROCESSING.
- D2: Wysyłka przez `after()` w akcji admina (R4), tak jak w webhooku z P2; odrzucona opcja: akcja czeka na wysyłkę przed odpowiedzią.
- D3: Porażka wysyłki jest logowana i raportowana do Sentry przez `reportError`, bez komunikatu dla admina (R5); odrzucone opcje: tylko log bez Sentry; toast dla admina o niewysłanym mailu.
- D4: Bez skonfigurowanego Resend tylko console.info poza produkcją (R6).
- D5: Odbiorca to e-mail z zamówienia (R7); odrzucona opcja: aktualny e-mail konta dla zamówienia z kontem.
- D6: Treść z produktami i adresem, bez cen, sum i faktury (R8); odrzucone opcje: pełna treść jak w potwierdzeniu (ceny, sumy, faktura); minimum bez produktów i adresu.
- D7: Mail gościa bez przycisku (R9); odrzucona opcja: przycisk do logowania dla gościa.
- D8: Temat maila o wysyłce jak w R10.1; odrzucona opcja: „Wysłaliśmy Twoje zamówienie {orderNumber}”.
- D9: Zdanie maila o doręczeniu z podziękowaniem (R11.4); odrzucona opcja: bez zdania „Dziękujemy za zakupy w Desk Gear!”.
- D10: Wspólne napisy wzięte z maila z potwierdzeniem (R12).

## Constraints

- Jedyne dozwolone przejścia do tych statusów to PROCESSING -> SHIPPED i SHIPPED -> DELIVERED, więc ta sama zmiana statusu nie może się powtórzyć.
- Akcja admina zna id zamówienia, nie jego numer.
- Wysyłka nigdy nie rzuca błędu, tak jak wysyłka potwierdzenia zamówienia.

## Tests

Testy integracyjne na wzór testu maila z potwierdzeniem, przechwytujące `https://api.resend.com/emails` przez MSW i mockujące `@/env`; akcję admina testują istniejące testy integracyjne zmiany statusu.

## Code

- features/admin/actions/change-order-status.action.ts:24-37 | `changeOrderStatusAction`: woła `changeStatus(orderId, toStatus, { changedById })` i odświeża listę oraz szczegóły zamówienia; zna id zamówienia, nie numer | R1, R2, R3, R4
- features/orders/services/order.service.ts:48 | `changeStatus(orderId, toStatus, { changedById })` | R1, R2, R3
- features/orders/transitions.ts:8-9 | dozwolone przejścia PROCESSING -> SHIPPED i SHIPPED -> DELIVERED | R1, R2
- app/api/webhooks/stripe/route.ts:25 | webhook Stripe wysyła potwierdzenie zamówienia po PAID | R3
- features/orders/services/order-confirmation.service.ts:13-44 | `sendOrderConfirmation(orderNumber)`: nigdy nie rzuca, pobiera zamówienie, sprawdza `isEmailEnabled()`, wysyła `sendEmail`, łapie, loguje i raportuje błąd; linie 33-35 pomijają przycisk dla gościa | R5, R6, R9
- features/orders/repositories/order.repository.ts:250 | `findOrderByNumber` | R1, R2, R5
- features/orders/repositories/order.repository.ts:206 | `findOrderNumberById(tx, orderId)` | R1, R2
- lib/email/resend.ts | `isEmailEnabled()` i `sendEmail({ to, subject, react })` | R1, R2, R6
- lib/observability/report-error.ts:7 | `reportError` | R5
- lib/email/templates/order-confirmation.tsx | szablon maila z potwierdzeniem (react-email, style inline, komponent Address) | R8
- lib/routes.ts:19 | `ROUTES.ACCOUNT_ORDER` | R9
- i18n/pl/orders/orders.json:65 | klucze `orders.confirmationEmail.*` | R10, R11, R12
- features/orders/CLAUDE.md:13 | opis, kiedy idzie mail z potwierdzeniem | R13
- ARCHITECTURE.md:3097 | §16 Faza 3, wpis „Email: faktura VAT PDF, statusy wysyłki” | R13
- tests/e2e/admin-orders.spec.ts | e2e „admin processes order” | R1, R2
- tests/integration/order-confirmation.integration.test.ts | test integracyjny maila z potwierdzeniem (MSW, mock `@/env`) | R1, R2
