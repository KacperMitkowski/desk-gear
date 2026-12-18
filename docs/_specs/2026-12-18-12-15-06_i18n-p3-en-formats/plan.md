Invoke the viber:spec-implementor skill to implement this plan.

# #77 i18n P3 - formaty EN, opis strony i nazwy dla czytnika ekranu w języku żądania

Spec: docs/\_specs/2026-12-18-12-15-06_i18n-p3-en-formats/spec.md
Plan: C:/Users/Dell/.claude/plans/modular-doodling-blanket-of-e248428e-b2b5-4e8a-90fa-e0d1f7c088ab.md
Issue: #77
ADR: .temp/viber/2026-12-18-12-15-06_i18n-p3-en-formats/adr/20261218122320-own-money-date-formatters.md

## Order

- Wave 1: T1, T9, T10, T13
- Wave 2: T2, T3, T4, T5, T11, T12
- Wave 3: T6
- Wave 4: T7
- Wave 5: T8
- Wave 6: T14

## Tasks

### T1 - Format kwot i dat w języku „en”

Delivers: Funkcje formatujące wywołane z językiem „en” zwracają kwotę i datę w formacie angielskim, a z „pl” w dotychczasowym polskim.
Covers: R1, R2, R3, D2
Files: lib/money/format.ts, lib/money/format.test.ts, lib/date/format.ts, lib/date/format.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: formatMoney (lib/money/format.ts), formatDate, formatDateTime (lib/date/format.ts) | lib/money/format.test.ts, lib/date/format.test.ts
Model: sonnet
DoD:

- `formatMoney` z „en” zwraca format z R1, z twardą spacją po „PLN”, także dla tysięcy i zera.
- `formatDate` i `formatDateTime` z „en” zwracają formaty z R2, północ w Warszawie jako 00:00.
- Trzy funkcje przyjmują język typu `Locale` z `i18n/locale.ts`; z „pl” wynik jest jak dziś, a istniejące testy polskie podają „pl” i zachowują swoje asercje (R3).
- `formatMoney` nie ma parametru waluty, a funkcje dat parametru strefy: w obu językach obowiązują wartości z R3 (no test)
- Do czasu T8 pominięty język znaczy „pl”, więc wywołania, których to zadanie nie zmienia, dalej się kompilują i dają polski format (no test)
  Verify: npx vitest run --project=unit lib/money/format.test.ts lib/date/format.test.ts => wszystkie testy przechodzą, w tym nowe przypadki „en”

### T2 - Ceny produktów i listy życzeń w języku żądania

Delivers: Klient widzi ceny na liście produktów, stronie produktu i liście życzeń w formacie języka żądania.
Covers: R1, R4, D6
Files: components/shared/product-card.tsx, components/shared/product-card.test.tsx, app/products/[slug]/page.tsx, app/products/[slug]/page.test.tsx, features/wishlist/components/wishlist-list.tsx
Blocked-by: T1
TDD: required
Tests: unit
Seam: ProductCard (components/shared/product-card.tsx), ProductPage (app/products/[slug]/page.tsx), WishlistList (features/wishlist/components/wishlist-list.tsx) | components/shared/product-card.test.tsx, app/products/[slug]/page.test.tsx, features/wishlist/components/wishlist-list.test.tsx
UI: typography
Model: sonnet
DoD:

- Karta produktu pod providerem „en” pokazuje cenę w formacie z R1; istniejący test „en” oczekuje tego formatu (R4.1).
- Strona produktu przy języku żądania „en” pokazuje cenę w formacie z R1, a przy „pl” jak dziś; mock `next-intl/server` w jej teście ma `getLocale` (R4.2).
- Lista życzeń podaje `formatMoney` język z `useLocale()` (R4.11) (no test)
  Verify: npx vitest run --project=unit components/shared/product-card.test.tsx "app/products/[slug]/page.test.tsx" features/wishlist/components/wishlist-list.test.tsx => wszystkie testy przechodzą, polskie asercje bez zmian

### T3 - Kwoty koszyka i checkoutu w języku żądania

Delivers: Klient widzi kwoty w koszyku i w podsumowaniu checkoutu w formacie języka żądania.
Covers: R1, R4, D6
Files: app/cart/page.tsx, app/cart/page.test.tsx, features/cart/components/cart-item-row.tsx, features/checkout/components/checkout-summary.tsx, features/checkout/components/checkout-summary.test.tsx
Blocked-by: T1
TDD: required
Tests: unit
Seam: CartPage (app/cart/page.tsx), CartItemRow (features/cart/components/cart-item-row.tsx), CheckoutSummary (features/checkout/components/checkout-summary.tsx) | app/cart/page.test.tsx, features/cart/components/cart-item-row.test.tsx, features/checkout/components/checkout-summary.test.tsx
UI: typography
Model: sonnet
DoD:

- Strona koszyka przy języku żądania „en” pokazuje sumę w formacie z R1, a przy „pl” jak dziś; mock `next-intl/server` w jej teście ma `getLocale` (R4.3).
- Pozycja koszyka podaje `formatMoney` język z `useLocale()` dla ceny jednostkowej i wartości pozycji (R4.3) (no test)
- Podsumowanie checkoutu pod providerem „en” pokazuje kwoty pozycji, dostawy i sumy w formacie z R1; istniejący test „en” oczekuje tego formatu (R4.4).
  Verify: npx vitest run --project=unit app/cart/page.test.tsx features/cart/components/cart-item-row.test.tsx features/checkout/components/checkout-summary.test.tsx => wszystkie testy przechodzą, polskie asercje bez zmian

### T4 - Pozycje i podsumowanie zamówienia w języku providera

Delivers: Pozycje i podsumowanie zamówienia pokazują kwoty w języku żądania na stronach sklepu, a w panelu admina po polsku.
Covers: R1, R4, R5, D6
Files: features/orders/components/order-items.tsx, features/orders/components/order-items.test.tsx, features/orders/components/order-summary.tsx
Blocked-by: T1
TDD: required
Tests: unit
Seam: OrderItems (features/orders/components/order-items.tsx), OrderSummary (features/orders/components/order-summary.tsx) | features/orders/components/order-items.test.tsx, features/orders/components/order-summary.test.tsx
UI: typography
Model: sonnet
DoD:

- `OrderItems` pod providerem „en” pokazuje cenę jednostkową w formacie z R1; istniejący test „en” oczekuje tego formatu (R4.5, R4.6, R4.7).
- `OrderSummary` podaje `formatMoney` język z `useLocale()` dla wartości pozycji, dostawy i sumy (R4.5, R4.6, R4.7) (no test)
- Pod providerem „pl”, jaki ma panel admina, kwoty obu komponentów są jak dziś (R5.5).
  Verify: npx vitest run --project=unit features/orders/components/order-items.test.tsx features/orders/components/order-summary.test.tsx => wszystkie testy przechodzą, polskie asercje bez zmian

### T5 - Lista zamówień i daty zamówienia w języku żądania

Delivers: Klient widzi daty i kwoty na liście zamówień oraz daty w szczegółach i historii statusów zamówienia w formacie języka żądania.
Covers: R1, R2, R4, D6
Files: app/account/orders/[orderNumber]/page.tsx, +app/account/orders/[orderNumber]/page.test.tsx, tests/integration/account-order-details.integration.test.ts, features/orders/components/orders-list.tsx, features/orders/components/order-status-history.tsx
Blocked-by: T1
TDD: required
Tests: integration
Seam: strona szczegółów zamówienia (app/account/orders/[orderNumber]/page.tsx), OrdersList (features/orders/components/orders-list.tsx), OrderStatusHistory (features/orders/components/order-status-history.tsx) | app/account/orders/[orderNumber]/page.test.tsx, tests/integration/account-order-details.integration.test.ts, features/orders/components/orders-list.test.tsx, features/orders/components/order-status-history.test.tsx
UI: typography
Model: sonnet
DoD:

- Strona szczegółów zamówienia przy języku żądania „en” pokazuje datę złożenia w formacie z R2, a przy „pl” jak dziś; dowodzi tego nowy test unit strony z mockami serwisu zamówień i sesji (R4.9).
- Mock `next-intl/server` w `tests/integration/account-order-details.integration.test.ts` ma `getLocale`, a asercje tego pliku są bez zmian (R4.9) (no test)
- Lista zamówień podaje `formatDate` i `formatMoney` język z `useLocale()` (R4.8) (no test)
- Historia statusów zamówienia podaje `formatDateTime` język z `useLocale()` (R4.10) (no test)
  Verify: npx vitest run "app/account/orders/[orderNumber]/page.test.tsx" tests/integration/account-order-details.integration.test.ts features/orders/components/orders-list.test.tsx features/orders/components/order-status-history.test.tsx => wszystkie testy przechodzą, polskie asercje bez zmian

### T6 - Jawny polski format kwot i dat w panelu admina

Delivers: Admin widzi w szczegółach, historii i tabelach panelu te same polskie kwoty i daty co dziś, bez względu na język żądania.
Covers: R5
Files: app/admin/orders/[number]/page.tsx, features/admin/components/admin-order-status-history.tsx, features/admin/components/admin-orders-table.tsx, features/admin/components/admin-products-table.tsx
Blocked-by: T1
TDD: none (refactor)
Tests: integration
Seam: strona szczegółów zamówienia w panelu (app/admin/orders/[number]/page.tsx), AdminOrderStatusHistory, AdminOrdersTable, AdminProductsTable (features/admin/components) | tests/integration/admin-order-details.integration.test.ts, tests/integration/admin-orders-list.integration.test.ts, features/admin/components/admin-order-status-history.test.tsx, features/admin/components/admin-products-table.test.tsx
Model: sonnet
DoD:

- Strona szczegółów zamówienia w panelu podaje `formatDateTime` stałe „pl”, nie `getLocale()` (R5.1).
- Historia statusów w panelu podaje `formatDateTime` stałe „pl” (R5.2).
- Tabela zamówień podaje `formatDateTime` i `formatMoney` stałe „pl” (R5.3).
- Tabela produktów podaje stałe „pl” funkcji `formatMoney` dla obu końców zakresu cen i funkcji `formatDate` (R5.4).
  Verify: npx vitest run tests/integration/admin-order-details.integration.test.ts tests/integration/admin-orders-list.integration.test.ts features/admin/components/admin-order-status-history.test.tsx features/admin/components/admin-products-table.test.tsx => wszystkie testy przechodzą bez zmian w ich plikach

### T7 - Jawny polski format w mailu i fakturze PDF

Delivers: Klient dostaje mail z potwierdzeniem i fakturę PDF z tymi samymi polskimi kwotami i datami co dziś, bez względu na język żądania.
Covers: R5, R6
Files: lib/email/templates/order-confirmation.tsx, features/orders/components/invoice-pdf-document.tsx
Blocked-by: T1
TDD: none (refactor)
Tests: integration
Seam: sendOrderConfirmation (features/orders/services/order-confirmation.service.ts), GET /orders/[orderNumber]/invoice (app/orders/[orderNumber]/invoice/route.ts) | features/orders/services/order-confirmation.service.test.ts, tests/integration/order-confirmation.integration.test.ts, tests/integration/order-invoice-download.integration.test.ts
Model: sonnet
DoD:

- Szablon maila z potwierdzeniem podaje `formatDateTime` i `formatMoney` stałe „pl” w każdym wywołaniu (R5.6).
- Dokument faktury podaje `formatDate` i `formatMoney` stałe „pl” w każdym wywołaniu (R5.7).
- Poza argumentem języka dokument faktury jest bez zmian, także `language` i `creationDate`, więc ta sama faktura daje te same bajty (R6).
  Verify: npx vitest run features/orders/services/order-confirmation.service.test.ts tests/integration/order-confirmation.integration.test.ts tests/integration/order-invoice-download.integration.test.ts => wszystkie testy przechodzą bez zmian w ich plikach

### T8 - Wymagany język w funkcjach formatujących

Delivers: Wywołanie formatu kwoty lub daty bez języka zatrzymuje się na błędzie `tsc`, zamiast po cichu dać polski format.
Covers: D1, R1
Files: lib/money/format.ts, lib/date/format.ts, ARCHITECTURE.md
Blocked-by: T2, T3, T4, T5, T6, T7
TDD: none (shape)
Tests: none
Seam: none
Model: haiku
DoD:

- `formatMoney`, `formatDate` i `formatDateTime` mają parametr języka zgodny z D1, a wartość domyślna z T1 znika.
- Miejsca ARCHITECTURE.md opisujące `formatMoney` (okolice linii 1016-1019, 2136 i 2926) podają obecną sygnaturę z wymaganym językiem i wynik dla obu języków (R1).
  Verify: npx tsc --noEmit => zero błędów

### T9 - Nazwy przycisków Google i Facebook w języku żądania

Delivers: Czytnik ekranu czyta nazwy przycisków logowania przez Google i Facebook w języku żądania.
Covers: R7
Files: features/auth/components/oauth-buttons.tsx, +features/auth/components/oauth-buttons.test.tsx, i18n/pl/auth/login.json, i18n/en/auth/login.json
Blocked-by: none
TDD: required
Tests: unit
Seam: OAuthButtons (features/auth/components/oauth-buttons.tsx) | features/auth/components/oauth-buttons.test.tsx
UI: accessibility
Model: sonnet
DoD:

- Przycisk Google ma w „en” i w „pl” aria-label z R7.1, wzięty z plików tłumaczeń.
- Przycisk Facebook ma w „en” i w „pl” aria-label z R7.2, wzięty z plików tłumaczeń.
  Verify: npx vitest run --project=unit features/auth/components/oauth-buttons.test.tsx => wszystkie testy przechodzą w obu językach

### T10 - Opis strony w języku żądania

Delivers: Strony sklepu bez własnego opisu mają opis w języku żądania.
Covers: R8, R9, D4
Files: app/layout.tsx, +app/layout.test.tsx, i18n/pl/common/layout.json, i18n/en/common/layout.json
Blocked-by: none
TDD: required
Tests: unit
Seam: generateMetadata (app/layout.tsx) | app/layout.test.tsx
Model: sonnet
DoD:

- `generateMetadata` głównego layoutu, w miejsce statycznego `metadata`, zwraca przy „pl” opis z R8.1 z plików tłumaczeń; strony bez własnego opisu dziedziczą go z tego layoutu (R9).
- Przy „en” zwraca opis z R8.2 z plików tłumaczeń.
- W obu językach tytuł z głównego layoutu to dalej „DeskGear” (D4).
  Verify: npx vitest run --project=unit app/layout.test.tsx => wszystkie testy przechodzą

### T11 - Polski opis stron panelu admina

Delivers: Strony panelu admina mają polski opis także przy języku żądania „en”.
Covers: R10, D3
Files: app/admin/layout.tsx, +app/admin/layout.test.tsx
Blocked-by: T10
TDD: required
Tests: unit
Seam: generateMetadata (app/admin/layout.tsx) | app/admin/layout.test.tsx
Model: sonnet
DoD:

- `generateMetadata` layoutu panelu zwraca przy języku żądania „en” polski opis z klucza, który dodało T10, przez `createLocaleTranslator("pl")`; przy „pl” ten sam.
- Layout panelu nie ustawia tytułu, więc tytuły stron panelu są jak dziś (no test)
  Verify: npx vitest run --project=unit app/admin/layout.test.tsx => wszystkie testy przechodzą

### T12 - Nazwa obszaru powiadomień w języku żądania

Delivers: Czytnik ekranu czyta nazwę obszaru powiadomień w języku żądania, także pod `/admin`.
Covers: R11
Files: components/ui/sonner.tsx, +components/ui/sonner.test.tsx, i18n/pl/common/layout.json, i18n/en/common/layout.json
Blocked-by: none
TDD: required
Tests: unit
Seam: Toaster (components/ui/sonner.tsx) | components/ui/sonner.test.tsx
UI: accessibility, states
Model: sonnet
DoD:

- `Toaster` pod providerem „pl” renderuje obszar z nazwą z R11.1, wziętą z plików tłumaczeń i podaną przez `containerAriaLabel`.
- Pod providerem „en” renderuje obszar z nazwą z R11.2, wziętą tak samo.
- `Toaster` zostaje w głównym layoucie, poza providerem panelu, więc pod `/admin` nazwa jest w języku żądania (no test)
  Verify: npx vitest run --project=unit components/ui/sonner.test.tsx => wszystkie testy przechodzą w obu językach

### T13 - Atrybut lang w oknie potwierdzenia i liście rozwijanej

Delivers: Czytnik ekranu czyta okno potwierdzenia i listę rozwijaną w języku ich tekstu: w panelu admina po polsku, w sklepie w języku żądania.
Covers: R12, D5
Files: components/ui/alert-dialog.tsx, +components/ui/alert-dialog.test.tsx, components/ui/select.tsx, +components/ui/select.test.tsx
Blocked-by: none
TDD: required
Tests: unit
Seam: AlertDialogContent (components/ui/alert-dialog.tsx), SelectContent (components/ui/select.tsx) | components/ui/alert-dialog.test.tsx, components/ui/select.test.tsx
UI: accessibility, overlays
Model: sonnet
DoD:

- Zawartość otwartego okna potwierdzenia ma `lang` najbliższego providera: „en” pod „en”, „pl” pod providerem „pl” zagnieżdżonym w „en” (R12.1).
- Zawartość otwartej listy rozwijanej ma `lang` najbliższego providera w tych samych dwóch układach (R12.2).
  Verify: npx vitest run --project=unit components/ui/alert-dialog.test.tsx components/ui/select.test.tsx => wszystkie testy przechodzą

### T14 - Opisy i18n w repozytorium zgodne ze stanem

Delivers: Osoba czytająca architekturę, test konfiguracji żądania i kod walidacji dostaje opis obecnego i18n.
Covers: R13
Files: ARCHITECTURE.md, i18n/request.test.ts, lib/validation/resolve-error-message.ts
Blocked-by: none
TDD: none (no-runtime)
Tests: unit
Seam: konfiguracja żądania (i18n/request.ts) | i18n/request.test.ts
Model: haiku
DoD:

- ARCHITECTURE.md (okolice linii 440) nie wymienia `translate.ts`, tylko `i18n/translator.ts` (R13.1).
- Tytuł testu w `i18n/request.test.ts` (okolice linii 107) nie wskazuje panelu admina jako użytkownika `requestLocale`; treść testu bez zmian (R13.2).
- Komentarz w `lib/validation/resolve-error-message.ts` (okolice linii 8) opisuje obecne i18n i nie mówi, że jeszcze nie istnieje; kod bez zmian (R13.3).
  Verify: npx vitest run --project=unit i18n/request.test.ts => wszystkie testy przechodzą, w wyniku widać nowy tytuł
