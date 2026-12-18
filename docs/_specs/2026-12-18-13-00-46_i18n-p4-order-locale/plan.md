Invoke the viber:spec-implementor skill to implement this plan.

# #77 i18n P4 - język zamówienia

Spec: docs/\_specs/2026-12-18-13-00-46_i18n-p4-order-locale/spec.md
Plan: C:/Users/Dell/.claude/plans/modular-doodling-blanket-of-e248428e-b2b5-4e8a-90fa-e0d1f7c088ab.md
Issue: #77

## Order

- Wave 1: T1, T3, T11
- Wave 2: T2
- Wave 3: T4
- Wave 4: T5
- Wave 5: T6
- Wave 6: T7
- Wave 7: T8
- Wave 8: T9, T12
- Wave 9: T10

## Tasks

### T1 - Kolumna języka zamówienia i jej odczyt

Delivers: Każde zamówienie w bazie ma język, a odczyt zamówienia go zwraca.
Covers: R3, R4, R5, D1, D10
Files: prisma/schema.prisma, features/orders/types.ts, features/orders/repositories/order.repository.ts, app/account/orders/[orderNumber]/page.test.tsx, features/orders/services/order-confirmation.service.test.ts, features/orders/services/order-status-email.service.test.ts, tests/integration/order-place.integration.test.ts
Blocked-by: none
TDD: none (shape)
Tests: integration
Seam: prisma.order.create, findOrderByNumber | tests/integration/order-place.integration.test.ts
Hard: migracja tabeli zamówień będącej w użyciu: stara wersja aplikacji zapisuje zamówienia już po migracji (D1)
Model: opus
DoD:

- Model `Order` ma wymagane `locale` z wartością domyślną według R5, a nowa migracja w `prisma/migrations/` dodaje kolumnę, daje istniejącym wierszom wartość z R4 i ogranicza wartości według R3 warunkiem CHECK, dopisanym do komentarza o CHECK-ach w schemacie.
- Migracja jest zastosowana na bazie deweloperskiej Neon i na żadnej innej (D10), a klient Prisma jest wygenerowany na nowo.
- Zamówienie zapisane przez Prisma bez `locale` ma w bazie wartość z R5.
- Zapis zamówienia z `locale` innym niż dwie wartości z R3 kończy się błędem bazy.
- `OrderView` i `AdminOrderView` mają wymagane `locale` zawężone do dwóch wartości z R3, a `findOrderByNumber`, `findOrderById` i `findOrderForAdmin` zwracają wartość z bazy; przykładowe zamówienia w wymienionych testach mają `locale: "pl"`.
  Verify: npx vitest run tests/integration/order-place.integration.test.ts => wszystkie testy przechodzą, razem z nowymi o wartości domyślnej, odrzuconej wartości i odczycie języka

### T2 - Złożenie zamówienia zapisuje język żądania

Delivers: Zamówienie klienta i gościa pamięta język, w którym je złożono.
Covers: R1, R2, R6, R22, D8
Files: features/orders/types.ts, features/orders/repositories/order.repository.ts, features/orders/services/order.service.ts, features/orders/actions/place-order.action.ts, tests/integration/order-place.integration.test.ts, tests/integration/checkout-place-order.integration.test.ts, tests/integration/checkout-place-order-invoice.integration.test.ts, tests/integration/checkout-place-order-email.integration.test.ts, tests/integration/checkout-session.integration.test.ts
Blocked-by: T1
TDD: required
Tests: integration
Seam: placeOrderAction, placeOrder | tests/integration/checkout-place-order.integration.test.ts, tests/integration/order-place.integration.test.ts, tests/integration/checkout-place-order-invoice.integration.test.ts, tests/integration/checkout-place-order-email.integration.test.ts, tests/integration/checkout-session.integration.test.ts
Model: sonnet
DoD:

- `locale` jest wymagane w `PlaceOrderInput` i `NewOrder`, więc jego pominięcie zgłasza `tsc` (R6) (no test)
- `placeOrder` zapisuje w `Order.locale` język z wejścia, w „pl” i w „en” (R22.1).
- `placeOrderAction` bierze język z `getLocale()` na serwerze (D8) i zapisuje go w zamówieniu zalogowanego klienta (R1.1).
- `placeOrderAction` zapisuje tak samo język w zamówieniu gościa (R1.2).
- Zamówienie złożone w „en” nadal ma „en”, gdy `getLocale()` zwraca potem „pl” i ten sam klient składa kolejne zamówienie (R2).
- Pozostałe testy składania zamówienia przechodzą z mockiem `getLocale` zwracającym „pl”, bez zmiany swoich polskich asercji.
  Verify: npx vitest run tests/integration/order-place.integration.test.ts tests/integration/checkout-place-order.integration.test.ts tests/integration/checkout-place-order-invoice.integration.test.ts tests/integration/checkout-place-order-email.integration.test.ts tests/integration/checkout-session.integration.test.ts => wszystkie testy przechodzą

### T3 - Kraj zamówienia w języku żądania na stronach sklepu

Delivers: Na stronie podziękowania i w szczegółach zamówienia kraj ma nazwę w języku sklepu, a w panelu admina zostaje po polsku.
Covers: R17, R18, R19, R22, D4
Files: +features/orders/format-country.ts, +features/orders/format-country.test.ts, i18n/pl/orders/orders.json, i18n/en/orders/orders.json, features/orders/components/order-shipping-address.tsx, features/orders/components/order-invoice-entry.tsx, features/orders/components/order-shipping-address.test.tsx, features/orders/components/order-invoice-entry.test.tsx
Blocked-by: none
TDD: required
Tests: unit
Seam: formatCountry, OrderShippingAddress, OrderInvoiceEntry | features/orders/format-country.test.ts, features/orders/components/order-shipping-address.test.tsx, features/orders/components/order-invoice-entry.test.tsx
UI: typography
Model: sonnet
DoD:

- Czysta funkcja `formatCountry` zamienia zapisany kraj na nazwę w podanym języku z nowego klucza w `orders.json` obu języków (R22.5).
- `formatCountry` zwraca każdą inną zapisaną wartość bez zmian, w obu językach (R19).
- Adres dostawy, wspólny dla strony podziękowania (R17.1) i szczegółów zamówienia (R17.2), pokazuje kraj w języku żądania.
- Adres do faktury na tych samych stronach (R17.1, R17.2) pokazuje kraj w języku żądania.
- Pod polskim providerem, jak w panelu admina, oba komponenty pokazują „Polska” (R18).
  Verify: npx vitest run features/orders/format-country.test.ts features/orders/components/order-shipping-address.test.tsx features/orders/components/order-invoice-entry.test.tsx => wszystkie testy przechodzą

### T4 - Potwierdzenie zamówienia w języku zamówienia

Delivers: Klient dostaje potwierdzenie zamówienia w języku, w którym je złożył.
Covers: R7, R16, R19, R22, D4
Files: features/orders/services/order-confirmation.service.ts, lib/email/templates/order-confirmation.tsx, lib/email/templates/order-status.tsx, features/orders/services/order-confirmation.service.test.ts, tests/integration/order-confirmation.integration.test.ts
Blocked-by: T1, T3
TDD: required
Tests: integration
Seam: sendOrderConfirmation | features/orders/services/order-confirmation.service.test.ts, tests/integration/order-confirmation.integration.test.ts
UI: typography
Model: sonnet
DoD:

- Temat potwierdzenia jest w języku zamówienia (R7.1, R22.2).
- `Address` bierze język od wywołującego; mail o zmianie statusu podaje mu „pl”, jak dziś (no test)
- Treść zamówienia w „en”, razem z blokiem adresu, jest po angielsku (R7.2), a `lang` w `<Html>` to „en” (R7.3).
- Kwoty (R7.4), daty (R7.5) i etykiety atrybutów (R7.6) w tym mailu mają format i teksty języka zamówienia.
- Adres dostawy i adres do faktury w mailu pokazują kraj przez `formatCountry` w języku zamówienia (R16.1).
- Mail do zamówienia w „pl” jest taki jak dziś: istniejące polskie asercje przechodzą bez zmian.
  Verify: npx vitest run features/orders/services/order-confirmation.service.test.ts tests/integration/order-confirmation.integration.test.ts => wszystkie testy przechodzą, razem z nowym przypadkiem zamówienia w „en”

### T5 - Maile o wysyłce i doręczeniu w języku zamówienia

Delivers: Klient dostaje maile o wysyłce i doręczeniu w języku zamówienia, bez względu na język admina.
Covers: R8, R16, R22, D4
Files: features/orders/services/order-status-email.service.ts, lib/email/templates/order-status.tsx, features/orders/services/order-status-email.service.test.ts, tests/integration/order-status-email.integration.test.ts
Blocked-by: T1, T4
TDD: required
Tests: integration
Seam: sendOrderStatusEmail | features/orders/services/order-status-email.service.test.ts, tests/integration/order-status-email.integration.test.ts
UI: typography
Model: sonnet
DoD:

- Temat maila o wysyłce (R8.1) i maila o doręczeniu (R8.4) jest w języku zamówienia (R22.2).
- Treść (R8.2) i `lang` (R8.3) maila o wysyłce zamówienia w „en” są angielskie, razem z etykietami atrybutów i blokiem adresu, także gdy język żądania admina to „pl”.
- Treść (R8.5) i `lang` (R8.6) maila o doręczeniu zamówienia w „en” są angielskie, także gdy język żądania admina to „pl”.
- Blok adresu w tych mailach pokazuje kraj w języku zamówienia (R16.1).
- Maile do zamówienia w „pl” są takie jak dziś: istniejące polskie asercje przechodzą bez zmian.
  Verify: npx vitest run features/orders/services/order-status-email.service.test.ts tests/integration/order-status-email.integration.test.ts => wszystkie testy przechodzą, razem z nowymi przypadkami zamówienia w „en”

### T6 - Faktura PDF w języku zamówienia

Delivers: Faktura pobrana i faktura z załącznika maila mają treść i nazwę pliku w języku zamówienia.
Covers: R10, R11, R12, R13, R16, R19, R22, R27, D2, D4, D9
Files: features/orders/types.ts, features/orders/invoice-seller.ts, features/orders/components/invoice-pdf-document.tsx, features/orders/services/invoice.service.ts, tests/integration/order-invoice-download.integration.test.ts, tests/integration/order-confirmation.integration.test.ts
Blocked-by: T1, T3
TDD: required
Tests: integration
Seam: GET app/orders/[orderNumber]/invoice/route.ts, sendOrderConfirmation | tests/integration/order-invoice-download.integration.test.ts, tests/integration/order-confirmation.integration.test.ts
UI: layout-spacing
Model: sonnet
DoD:

- `InvoiceDocumentData` ma wymagane `locale`, a `buildInvoicePdf` podaje w nim język zamówienia (no test)
- Faktura zamówienia w „en” ma po angielsku teksty i etykiety atrybutów (R10.1), a kwoty (R10.2) i daty (R10.3) w formacie tego języka (R22.3).
- Notka sprzedawcy jest w języku zamówienia (R10.4) według R12; pozostałe dane sprzedawcy są te same w obu językach.
- `language` dokumentu odpowiada językowi zamówienia według R11.
- Kraj nabywcy przechodzi przez `formatCountry` w języku zamówienia (R16.2).
- Pobrany plik ma nazwę według R13 w języku zamówienia (R13.1).
- Klient, zalogowany i gość (R27.1), oraz admin (R27.2) dostają fakturę w języku zamówienia, także gdy język żądania jest inny.
- Załącznik potwierdzenia zamówienia w „en” ma nazwę według R13 (R13.2) i te same bajty co faktura pobrana (R27.3).
- Dwa pobrania faktury w „en” dają te same bajty, a faktura w „pl” przechodzi istniejące asercje bez zmian.
  Verify: npx vitest run tests/integration/order-invoice-download.integration.test.ts tests/integration/order-confirmation.integration.test.ts => wszystkie testy przechodzą, razem z nowymi przypadkami zamówienia w „en”

### T7 - Mail z resetem hasła w języku żądania

Delivers: Klient, który prosi o reset hasła, dostaje mail w języku, w którym używa sklepu.
Covers: R9, R22, D8
Files: features/auth/actions.ts, features/auth/services/request-password-reset.service.ts, lib/email/templates/reset-password.tsx, features/auth/services/request-password-reset.service.test.ts, tests/integration/password-reset-request.integration.test.ts
Blocked-by: none
TDD: required
Tests: integration
Seam: requestPasswordResetAction, requestPasswordReset | tests/integration/password-reset-request.integration.test.ts, features/auth/services/request-password-reset.service.test.ts
UI: typography
Model: sonnet
DoD:

- `requestPasswordReset` przyjmuje wymagany język i wysyła mail z tematem w tym języku (R9.1, R22.2); znika komentarz, że mail jest zawsze po polsku.
- `requestPasswordResetAction` bierze język z `getLocale()` na serwerze (D8); dla żądania w „en” treść (R9.2) i `lang` (R9.3) maila są angielskie.
- Dla żądania w „pl” mail jest taki jak dziś: istniejące polskie asercje przechodzą bez zmian.
  Verify: npx vitest run features/auth/services/request-password-reset.service.test.ts tests/integration/password-reset-request.integration.test.ts => wszystkie testy przechodzą, razem z nowymi przypadkami w „en”

### T8 - Płatność Stripe w języku zamówienia

Delivers: Strona płatności Stripe i etykiety atrybutów w jej pozycjach są w języku zamówienia.
Covers: R14, R15, R22, D3
Files: features/orders/services/checkout-session.service.ts, tests/integration/checkout-session.integration.test.ts, tests/integration/checkout-payment-page.integration.test.ts
Blocked-by: T1, T2
TDD: required
Tests: integration
Seam: placeOrderAction, createCheckoutSession, retryPaymentAction | tests/integration/checkout-session.integration.test.ts, tests/integration/checkout-payment-page.integration.test.ts
Model: sonnet
DoD:

- Sesja tworzona przy składaniu zamówienia dostaje `locale` z języka zamówienia, w „pl” i w „en” (R14.1, R22.4).
- Etykiety atrybutów w pozycjach tej sesji są w języku zamówienia, a nazwy produktów i wartości atrybutów zostają z zamówienia (R15.1).
- Sesja ponownej płatności dostaje `locale` (R14.2) i etykiety atrybutów (R15.2) z języka zamówienia, także gdy język żądania jest już inny.
  Verify: npx vitest run tests/integration/checkout-session.integration.test.ts tests/integration/checkout-payment-page.integration.test.ts => wszystkie testy przechodzą, razem z nowymi przypadkami w „en”

### T9 - Helper e2e płaci kartą w każdym języku strony Stripe

Delivers: Testy e2e z płatnością kartą przechodzą przez stronę Stripe niezależnie od jej języka.
Covers: R21, D5
Files: tests/e2e/helpers/guest-checkout.ts
Blocked-by: T8
TDD: none (refactor)
Tests: integration
Seam: placeGuestOrder | tests/e2e/checkout.spec.ts
Model: sonnet
DoD:

- `stripePaymentFrame` znajduje ramkę z formularzem karty bez żadnego tekstu etykiety w jakimkolwiek języku.
- `payOnStripe` tak samo znajduje pola karty, nazwisko, kod pocztowy, zgodę na zapis danych i przycisk płatności; komentarz nad nim nie mówi już o angielskich etykietach.
- „guest checkout” i „guest checkout with invoice and a separate invoice address” płacą na polskiej stronie Stripe i wracają na stronę podziękowania.
  Verify: npx playwright test tests/e2e/checkout.spec.ts => testy płacą kartą i dochodzą do strony podziękowania; lokalnie bez Stripe CLI mogą zatrzymać się dopiero na oczekiwaniu na status „Opłacone”, który sprawdza CI

### T10 - Test e2e checkoutu gościa po angielsku

Delivers: Test e2e dowodzi, że angielskie zamówienie otwiera angielską stronę Stripe także w polskiej przeglądarce.
Covers: R20
Files: +tests/e2e/checkout-locale.spec.ts
Blocked-by: T2, T8
TDD: none (no-runtime)
Tests: integration
Seam: strona /products, strona /checkout | tests/e2e/checkout-locale.spec.ts
Model: haiku
DoD:

- Test ustawia język przeglądarki i ciasteczko według Given z R20, zamiast domyślnego ciasteczka z konfiguracji Playwright.
- Test przechodzi jako gość przez angielski sklep od dodania do koszyka do przekierowania na `checkout.stripe.com`.
- Test sprawdza angielski tekst widoczny na stronie Stripe, którego nie ma w jej polskiej wersji, i kończy się bez płacenia.
  Verify: npx playwright test tests/e2e/checkout-locale.spec.ts => test przechodzi

### T11 - ADR o językach sklepu i języku zamówienia

Delivers: Osoba czytająca ADR-y znajduje decyzje o językach sklepu i trafia do nich ze starszych ADR-ów.
Covers: R23, R24, D6, D7
Files: +docs/adr/20261218140000-shop-languages-and-order-locale.md, docs/adr/20261218122320-own-money-date-formatters.md, docs/adr/20261218110932-synchronous-explicit-locale-translator.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:

- Nowy ADR, w układzie istniejących ADR-ów, opisuje decyzje R23.1, R23.2, R23.3, R23.4 i R23.5.
- Nowy ADR mówi, co się zmieniło względem starszych ADR-ów: R23.6 i R23.7.
- ADR z R24.1 ma jeden nowy wiersz z odesłaniem do nowego ADR-a, reszta treści bez zmian.
- ADR z R24.2 ma jeden nowy wiersz z odesłaniem do nowego ADR-a, reszta treści bez zmian.
  Verify: git status --short docs/adr => jeden nowy plik i dwa zmienione, żadnego innego

### T12 - Dokumentacja języka zamówienia zgodna ze stanem

Delivers: ARCHITECTURE.md i opis modułu zamówień mówią, skąd biorą język maile, faktura i Stripe.
Covers: R25, R26
Files: ARCHITECTURE.md, features/orders/CLAUDE.md
Blocked-by: T2, T3, T4, T5, T6, T7, T8
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:

- ARCHITECTURE.md §11.2 opisuje język zamówienia w mailach, fakturze i Stripe oraz język żądania w mailu z resetem hasła, zamiast stałego „pl” (R25).
- Szkic modelu Order oraz opisy faktury i Stripe w ARCHITECTURE.md zgadzają się z tym stanem (R25).
- Punkt z R26 w ARCHITECTURE.md §16 jest oznaczony jako zrobiony, tak jak inne zrobione punkty.
- features/orders/CLAUDE.md opisuje zapis języka przy składaniu zamówienia, język maili i faktury, obie nazwy pliku faktury i `locale` sesji Stripe, bez zdań o stałym języku polskim.
  Verify: git grep -n "Dziś wszystkie wywołania podają" -- ARCHITECTURE.md => brak wyników
