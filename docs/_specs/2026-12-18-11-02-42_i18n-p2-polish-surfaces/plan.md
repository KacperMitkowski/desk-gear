Invoke the viber:spec-implementor skill to implement this plan.

# #77 i18n P2 - etykiety atrybutów w języku żądania; panel admina, maile, Stripe i PDF po polsku na next-intl

Spec: docs/\_specs/2026-12-18-11-02-42_i18n-p2-polish-surfaces/spec.md
Plan: C:/Users/Dell/.claude/plans/modular-doodling-blanket-of-e248428e-b2b5-4e8a-90fa-e0d1f7c088ab.md
Issue: #77
ADR: .temp/viber/2026-12-18-11-02-42_i18n-p2-polish-surfaces/adr/20261218110932-synchronous-explicit-locale-translator.md

## Order

- Wave 1: T1, T2, T3
- Wave 2: T4, T8, T11
- Wave 3: T5
- Wave 4: T6
- Wave 5: T7
- Wave 6: T9
- Wave 7: T10
- Wave 8: T12
- Wave 9: T13
- Wave 10: T14
- Wave 11: T15, T16

## Tasks

### T1 - Synchroniczny tłumacz z jawnie podanym językiem

Delivers: Funkcja w `i18n/` dla podanego języka („pl” albo „en”) zwraca tłumacza, który działa także poza żądaniem.
Covers: R7, D4
Files: +i18n/translator.ts, +i18n/translator.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: nowy tłumacz z i18n/translator.ts | i18n/translator.test.ts
Model: sonnet
DoD:

- Tłumacz z językiem „pl” zwraca synchronicznie polski tekst klucza z podstawionymi parametrami, bez kontekstu żądania i bez mocka `next-intl/server`.
- Tłumacz z językiem „en” zwraca angielski tekst tego samego klucza.
- Dla brakującego klucza oraz dla klucza wskazującego na obiekt zwraca sam klucz, bez wyjątku i bez błędu w konsoli (R7).
  Verify: npx vitest run i18n/translator.test.ts => wszystkie testy zielone

### T2 - Etykiety atrybutów w pozycjach zamówienia w języku żądania

Delivers: Klient z językiem „en” widzi w pozycjach zamówienia angielskie etykiety atrybutów i „Yes”/„No”, a panel admina nadal pokazuje polskie.
Covers: R1, R2, R3, D8
Files: features/orders/components/order-items.tsx, features/orders/components/order-items.test.tsx, features/orders/components/order-status-history.tsx
Blocked-by: none
TDD: required
Tests: unit
Seam: OrderItems | features/orders/components/order-items.test.tsx
UI: data-display
Model: sonnet
DoD:

- `OrderItems` w providerze „en” pokazuje angielskie etykiety atrybutów i angielskie wartości logiczne, a wartości z bazy bez zmian; ten sam komponent, nadal bez dyrektywy, renderują strona szczegółów zamówienia (R1.1), strona płatności (R1.2) i strona podziękowania (R1.3). Test „atrybuty wariantu zostają po polsku” opisuje teraz to zachowanie.
- `OrderItems` w providerze „pl”, jak w panelu admina, pokazuje polskie etykiety i „Tak”/„Nie” (R3.3).
- Atrybut bez etykiety w tłumaczeniach pokazuje się pod własną nazwą klucza, bez błędu w konsoli (R2).
- Komentarz w `order-status-history.tsx` mówi, że nazwa statusu idzie w języku żądania (no test)
  Verify: npx vitest run features/orders/components/order-items.test.tsx => wszystkie testy zielone

### T3 - Nawigacja panelu na next-intl i kontener z lang="pl"

Delivers: Czytnik ekranu czyta panel admina po polsku także przy języku „en”, a nawigacja panelu ma polskie teksty jak dziś.
Covers: R3, R5, D1, D3
Files: app/admin/layout.tsx, features/admin/components/admin-nav.tsx, features/admin/components/admin-nav.test.tsx
Blocked-by: none
TDD: none (shape)
Tests: unit
Seam: AdminNav | features/admin/components/admin-nav.test.tsx
UI: accessibility
Model: sonnet
DoD:

- Kontener panelu w `app/admin/layout.tsx`, obejmujący nawigację i treść strony, ma `lang="pl"` (R5); `<html lang>` zostaje bez zmian.
- `AdminNav` bierze teksty z `useTranslations()` i nie importuje `@/i18n/translate` (R3.1).
- Testy `AdminNav` renderują go w polskim providerze, a ich oczekiwane teksty są bez zmian.
  Verify: npx vitest run features/admin/components/admin-nav.test.tsx => wszystkie testy zielone

### T4 - Pulpit panelu na nowym tłumaczu

Delivers: Pulpit panelu ma polski tytuł, teksty, nazwy statusów i etykiety atrybutów bez względu na język żądania.
Covers: R3, R4, D2
Files: app/admin/(dashboard)/page.tsx, features/admin/dashboard.data.ts, features/admin/components/dashboard-low-stock.tsx, features/admin/components/dashboard-order-tiles.tsx, features/admin/components/dashboard-status-tiles.tsx
Blocked-by: T1
TDD: none (refactor)
Tests: integration
Seam: strona pulpitu, getDashboardData, DashboardLowStock | tests/integration/admin-dashboard.integration.test.ts, features/admin/components/dashboard-low-stock.test.tsx
Model: sonnet
DoD:

- Tytuł strony pulpitu pochodzi z tłumacza z T1 z językiem „pl” i jest identyczny jak dziś (R4.1).
- Teksty strony i trzech komponentów pulpitu (R3.1) oraz nazwy statusów zamówień (R3.2) pochodzą z tego samego tłumacza; żaden z tych plików nie importuje `@/i18n/translate`.
- `getDashboardData` podaje polskiego tłumacza do `formatVariantAttributes` jawnie, a etykiety atrybutów na liście niskich stanów są identyczne jak dziś (R3.3).
  Verify: npx vitest run tests/integration/admin-dashboard.integration.test.ts features/admin/components/dashboard-low-stock.test.tsx => wszystkie testy zielone, polskie asercje bez zmian

### T5 - Lista zamówień w panelu na next-intl

Delivers: Lista zamówień w panelu, jej filtry i pusty stan mają polski tytuł, teksty i nazwy statusów bez względu na język żądania.
Covers: R3, R4, D1, D2
Files: app/admin/orders/(list)/page.tsx, features/admin/components/admin-orders-table.tsx, features/admin/components/admin-orders-filters.tsx, features/admin/components/admin-orders-filters.test.tsx, features/admin/components/admin-orders-empty-state.tsx, features/admin/components/admin-orders-empty-state.test.tsx
Blocked-by: T1
TDD: none (refactor)
Tests: integration
Seam: strona listy zamówień panelu, AdminOrdersFilters, AdminOrdersEmptyState | tests/integration/admin-orders-list.integration.test.ts, features/admin/components/admin-orders-filters.test.tsx, features/admin/components/admin-orders-empty-state.test.tsx
Model: sonnet
DoD:

- Tytuł strony listy zamówień pochodzi z tłumacza z T1 z językiem „pl” i jest identyczny jak dziś (R4.2).
- Strona i tabela biorą teksty (R3.1) i nazwy statusów (R3.2) z tego samego tłumacza, a filtry i pusty stan z `useTranslations()`; żaden z tych plików nie importuje `@/i18n/translate`.
- Testy filtrów i pustego stanu renderują je w polskim providerze, a ich oczekiwane teksty są bez zmian.
  Verify: npx vitest run tests/integration/admin-orders-list.integration.test.ts features/admin/components/admin-orders-filters.test.tsx features/admin/components/admin-orders-empty-state.test.tsx => wszystkie testy zielone

### T6 - Szczegóły zamówienia w panelu na next-intl

Delivers: Szczegóły zamówienia w panelu, historia i zmiana statusu razem z błędami mają polski tytuł i teksty bez względu na język żądania.
Covers: R3, R4, D1, D2
Files: app/admin/orders/[number]/page.tsx, features/admin/components/admin-order-status-history.tsx, features/admin/components/admin-order-status-actions.tsx, features/admin/components/admin-order-status-actions.test.tsx
Blocked-by: T1
TDD: none (refactor)
Tests: integration
Seam: strona szczegółów zamówienia panelu, AdminOrderStatusHistory, AdminOrderStatusActions | tests/integration/admin-order-details.integration.test.ts, features/admin/components/admin-order-status-history.test.tsx, features/admin/components/admin-order-status-actions.test.tsx
Model: sonnet
DoD:

- `generateMetadata` strony szczegółów bierze tytuł z tłumacza z T1 z językiem „pl”, identyczny jak dziś (R4.3).
- Strona i historia statusów biorą z tego samego tłumacza teksty panelu (R3.1), nazwy statusów (R3.2) i teksty `orders.details.*` (R3.5).
- Zmiana statusu bierze teksty, nazwy statusów i błędy `errors.*` (R3.4) z `useTranslations()`; żaden z trzech plików produkcyjnych nie importuje `@/i18n/translate`.
- Testy zmiany statusu renderują ją w polskim providerze, a ich oczekiwane teksty są bez zmian.
  Verify: npx vitest run tests/integration/admin-order-details.integration.test.ts features/admin/components/admin-order-status-history.test.tsx features/admin/components/admin-order-status-actions.test.tsx => wszystkie testy zielone

### T7 - Lista produktów w panelu na next-intl

Delivers: Lista produktów w panelu, jej filtry i pusty stan mają polski tytuł i teksty bez względu na język żądania.
Covers: R3, R4, D1, D2
Files: app/admin/products/(list)/page.tsx, features/admin/components/admin-products-table.tsx, features/admin/components/admin-products-filters.tsx, features/admin/components/admin-products-filters.test.tsx, features/admin/components/admin-products-empty-state.tsx, features/admin/components/admin-products-empty-state.test.tsx
Blocked-by: T1
TDD: none (refactor)
Tests: integration
Seam: strona listy produktów panelu, AdminProductsTable, AdminProductsFilters, AdminProductsEmptyState | tests/integration/admin-products-list.integration.test.ts, app/admin/products/(list)/page.test.tsx, features/admin/components/admin-products-table.test.tsx, features/admin/components/admin-products-filters.test.tsx, features/admin/components/admin-products-empty-state.test.tsx
Model: sonnet
DoD:

- Tytuł strony listy produktów pochodzi z tłumacza z T1 z językiem „pl” i jest identyczny jak dziś (R4.4).
- Strona i tabela biorą teksty z tego samego tłumacza, a filtry i pusty stan z `useTranslations()` (R3.1); żaden z tych plików nie importuje `@/i18n/translate`.
- Testy filtrów i pustego stanu renderują je w polskim providerze, a ich oczekiwane teksty są bez zmian.
  Verify: npx vitest run tests/integration/admin-products-list.integration.test.ts "app/admin/products/(list)/page.test.tsx" features/admin/components/admin-products-table.test.tsx features/admin/components/admin-products-filters.test.tsx features/admin/components/admin-products-empty-state.test.tsx => wszystkie testy zielone

### T8 - Formularz produktu w panelu na next-intl

Delivers: Tworzenie i edycja produktu mają polski tytuł, etykiety i błędy bez względu na język żądania, a formularz działa jak dziś.
Covers: R3, R4, R7, D1, D2
Files: app/admin/products/new/page.tsx, app/admin/products/[id]/page.tsx, features/admin/components/admin-product-form.tsx, features/admin/components/admin-product-images-field.tsx
Blocked-by: T1
TDD: none (refactor)
Tests: unit
Seam: AdminProductForm, strona edycji produktu | features/admin/components/admin-product-form.test.tsx, app/admin/products/[id]/page.test.tsx
Model: sonnet
DoD:

- Tytuły i teksty strony nowego produktu (R4.5) i strony edycji (R4.6) pochodzą z tłumacza z T1 z językiem „pl” i są identyczne jak dziś.
- Formularz i pole zdjęć biorą teksty z `useTranslations()` (R3.1), a formularz także etykiety atrybutów (R3.3) i błędy `errors.*` (R3.4); żaden z czterech plików nie importuje `@/i18n/translate`.
- Atrybut bez etykiety ma w formularzu tę samą etykietę co dziś, a komunikat błędu w polu kategorii powstaje tą samą kaskadą `resolveErrorMessage`: tłumacz w obu miejscach zwraca sam klucz, gdy tekstu brak, bez błędu w konsoli (R7).
  Verify: npx vitest run features/admin/components/admin-product-form.test.tsx "app/admin/products/[id]/page.test.tsx" => wszystkie testy zielone, asercje bez zmian

### T9 - Mail z potwierdzeniem zamówienia na nowym tłumaczu

Delivers: Mail z potwierdzeniem zamówienia ma polski temat i treść, identyczne jak dziś, bez względu na język żądania.
Covers: R6
Files: features/orders/services/order-confirmation.service.ts, lib/email/templates/order-confirmation.tsx
Blocked-by: T1
TDD: none (refactor)
Tests: integration
Seam: serwis maila z potwierdzeniem zamówienia | features/orders/services/order-confirmation.service.test.ts, tests/integration/order-confirmation.integration.test.ts
Model: sonnet
DoD:

- Temat maila pochodzi z tłumacza z T1 z językiem „pl” i jest identyczny jak dziś (R6.1).
- Treść maila i eksportowany `Address` biorą teksty z tego samego tłumacza, a `formatVariantAttributes` dostaje go jawnie (R6.4); szablon zostaje synchroniczny i zachowuje `<Html lang="pl">`.
- Żaden z obu plików nie importuje `@/i18n/translate`.
  Verify: npx vitest run features/orders/services/order-confirmation.service.test.ts tests/integration/order-confirmation.integration.test.ts => wszystkie testy zielone, asercje bez zmian

### T10 - Mail o zmianie statusu na nowym tłumaczu

Delivers: Mail o zmianie statusu zamówienia ma polski temat i treść, identyczne jak dziś, bez względu na język żądania.
Covers: R6
Files: features/orders/services/order-status-email.service.ts, lib/email/templates/order-status.tsx
Blocked-by: T1
TDD: none (refactor)
Tests: integration
Seam: sendOrderStatusEmail | features/orders/services/order-status-email.service.test.ts, tests/integration/order-status-email.integration.test.ts
Model: sonnet
DoD:

- Temat maila dla każdego wysyłanego statusu pochodzi z tłumacza z T1 z językiem „pl” i jest identyczny jak dziś (R6.2).
- Treść maila bierze teksty z tego samego tłumacza, a `formatVariantAttributes` dostaje go jawnie; adres pokazuje się jak dziś (R6.5). Szablon zostaje synchroniczny i zachowuje `<Html lang="pl">`.
- Żaden z obu plików nie importuje `@/i18n/translate`.
  Verify: npx vitest run features/orders/services/order-status-email.service.test.ts tests/integration/order-status-email.integration.test.ts => wszystkie testy zielone, asercje bez zmian

### T11 - Mail z resetem hasła na nowym tłumaczu

Delivers: Mail z resetem hasła ma polski temat i treść, identyczne jak dziś, bez względu na język żądania.
Covers: R6
Files: features/auth/services/request-password-reset.service.ts, features/auth/services/request-password-reset.service.test.ts, lib/email/templates/reset-password.tsx
Blocked-by: T1
TDD: none (refactor)
Tests: unit
Seam: requestPasswordReset | features/auth/services/request-password-reset.service.test.ts
Model: sonnet
DoD:

- Temat maila pochodzi z tłumacza z T1 z językiem „pl” i jest identyczny jak dziś (R6.3).
- Treść maila bierze teksty z tego samego tłumacza (R6.6); szablon zostaje synchroniczny i zachowuje `<Html lang="pl">`.
- Test serwisu nie mockuje `@/i18n/translate` i sprawdza temat z prawdziwego tłumacza; żaden z trzech plików nie odwołuje się do starego modułu.
  Verify: npx vitest run features/auth/services/request-password-reset.service.test.ts => wszystkie testy zielone

### T12 - Etykiety atrybutów w pozycjach Stripe z nowego tłumacza

Delivers: Pozycje płatności Stripe mają polskie etykiety atrybutów, identyczne jak dziś, bez względu na język żądania.
Covers: R6
Files: features/orders/services/checkout-session.service.ts
Blocked-by: T1
TDD: none (refactor)
Tests: integration
Seam: createCheckoutSession | tests/integration/checkout-session.integration.test.ts
Model: sonnet
DoD:

- Serwis podaje do `formatVariantAttributes` jawnie tłumacza z T1 z językiem „pl”, a nazwy pozycji wysyłane do Stripe są identyczne jak dziś (R6.7).
  Verify: npx vitest run tests/integration/checkout-session.integration.test.ts => wszystkie testy zielone, asercje bez zmian

### T13 - Faktura PDF na nowym tłumaczu

Delivers: Faktura PDF ma polskie teksty, identyczne jak dziś, bez względu na język żądania.
Covers: R6
Files: features/orders/components/invoice-pdf-document.tsx
Blocked-by: T1
TDD: none (refactor)
Tests: integration
Seam: pobieranie faktury, załącznik maila z potwierdzeniem | tests/integration/order-invoice-download.integration.test.ts, tests/integration/order-confirmation.integration.test.ts
Model: sonnet
DoD:

- Wszystkie teksty faktury, także nazwa dostawy, pochodzą z tłumacza z T1 z językiem „pl”, a `formatVariantAttributes` dostaje go jawnie; treść jest identyczna jak dziś (R6.8), a plik nie importuje `@/i18n/translate`.
- Dokument zostaje synchroniczny, a ta sama faktura daje te same bajty przy każdym renderowaniu, równe załącznikowi maila.
  Verify: npx vitest run tests/integration/order-invoice-download.integration.test.ts tests/integration/order-confirmation.integration.test.ts => wszystkie testy zielone, asercje bez zmian

### T14 - Testy importujące stare t() na nowym tłumaczu

Delivers: Testy logowania, błędów i walidacji sprawdzają te same teksty bez starego `t()`.
Covers: R8
Files: features/auth/components/auth-card-tabs.test.tsx, features/auth/components/auth-header.test.tsx, features/auth/components/auth-switch-link.test.tsx, lib/errors/app-error.test.ts, lib/validation/resolve-error-message.test.ts, tests/integration/password-reset-new-password.integration.test.ts
Blocked-by: T1
TDD: none (refactor)
Tests: integration
Seam: komponenty nagłówka i zakładek logowania, AppError, resolveErrorMessage, ustawienie nowego hasła | features/auth/components/auth-card-tabs.test.tsx, features/auth/components/auth-header.test.tsx, features/auth/components/auth-switch-link.test.tsx, lib/errors/app-error.test.ts, lib/validation/resolve-error-message.test.ts, tests/integration/password-reset-new-password.integration.test.ts
Model: sonnet
DoD:

- Żaden z sześciu plików testów nie importuje `@/i18n/translate`: teksty biorą z tłumacza z T1 z językiem „pl”, a oczekiwane teksty są bez zmian.
  Verify: npx vitest run features/auth/components/auth-card-tabs.test.tsx features/auth/components/auth-header.test.tsx features/auth/components/auth-switch-link.test.tsx lib/errors/app-error.test.ts lib/validation/resolve-error-message.test.ts tests/integration/password-reset-new-password.integration.test.ts => wszystkie testy zielone

### T15 - Test Playwright polskiego panelu przy języku en

Delivers: Test w przeglądarce pokazuje, że admin z ciasteczkiem `__dg_locale=en` widzi polskie tytuły kart i teksty panelu.
Covers: R10, D6
Files: +tests/e2e/admin-locale.spec.ts
Blocked-by: T2, T3, T4, T5, T6, T7, T8
TDD: none (no-runtime)
Tests: integration
Seam: strony panelu admina w przeglądarce | tests/e2e/admin-locale.spec.ts
Model: haiku
DoD:

- Test loguje konto admina z seeda, ustawia ciasteczko `__dg_locale=en` i każdą stronę wczytuje od zera; nie składa zamówienia i nie wymaga Stripe.
- Na pulpicie sprawdza polski tytuł karty, polskie teksty i nazwy statusów zamówień (R10.1).
- Na liście zamówień sprawdza polski tytuł karty, polskie teksty i nazwy statusów zamówień (R10.2).
- Na szczegółach zamówienia z seeda sprawdza polski tytuł karty, polskie teksty i nazwę statusu (R10.3).
- Na liście produktów sprawdza polski tytuł karty i polskie teksty (R10.4).
- Na formularzu nowego produktu sprawdza polski tytuł karty i polskie teksty (R10.5).
  Verify: npx playwright test tests/e2e/admin-locale.spec.ts => wszystkie testy zielone

### T16 - Usunięcie starego t() i opis nowego tłumacza

Delivers: Stary moduł z `t()` nie istnieje, a ARCHITECTURE.md §11.2 opisuje nowego tłumacza.
Covers: R8, R9, D5, D7, D8
Files: -i18n/translate.ts, -i18n/translate.test.ts, +i18n/request.test.ts, i18n/request.ts, features/cart/format-variant-attributes.ts, features/cart/format-variant-attributes.test.ts, ARCHITECTURE.md
Blocked-by: T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14
TDD: none (refactor)
Tests: unit
Seam: formatVariantAttributes, konfiguracja żądania next-intl | features/cart/format-variant-attributes.test.ts, i18n/request.test.ts
Model: sonnet
DoD:

- `formatVariantAttributes` wymaga tłumacza w parametrze i nie importuje `@/i18n/translate`, a komentarz nad nim nie mówi o domyślnym `t`; jego testy podają tłumacza jawnie, z oczekiwanymi tekstami bez zmian.
- 6 testów konfiguracji żądania stoi w `i18n/request.test.ts` z asercjami bez zmian, a 7 testów samego `t()` znika.
- `i18n/translate.ts` i `i18n/translate.test.ts` nie istnieją, a wyszukanie `i18n/translate` i `./translate` w kodzie i testach nie znajduje żadnego importu ani mocka (R8).
- Komentarz przy `requestLocale` w `i18n/request.ts` nie podaje panelu admina jako przykładu.
- ARCHITECTURE.md §11.2 wskazuje nowego tłumacza z jawnie podanym językiem dla maili (R9.1), serwisów (R9.2), PDF (R9.3) i serwerowej części panelu admina (R9.4) zamiast `getTranslations()`.
  Verify: npx vitest run i18n/request.test.ts features/cart/format-variant-attributes.test.ts => wszystkie testy zielone, w tym 6 testów konfiguracji żądania
