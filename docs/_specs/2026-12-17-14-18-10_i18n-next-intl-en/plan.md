Invoke the viber:spec-implementor skill to implement this plan.

# #77 i18n P1: next-intl w sklepie, teksty EN, wykrywanie języka i przełącznik

Spec: docs/\_specs/2026-12-17-14-18-10_i18n-next-intl-en/spec.md
Plan: C:/Users/Dell/.claude/plans/modular-doodling-blanket-of-e248428e-b2b5-4e8a-90fa-e0d1f7c088ab.md
Issue: #77

## Order

- Wave 1: T1
- Wave 2: T2, T12
- Wave 3: T3, T4, T5, T6, T7, T8, T9, T10, T11, T13
- Wave 4: T14, T15

## Tasks

### T1 - Wire next-intl with request locale from cookie or header

Delivers: Każde żądanie sklepu dostaje język z ciasteczka `__dg_locale` albo z `Accept-Language`, a `<html lang>` go pokazuje; brakujący klucz EN daje tekst PL z ostrzeżeniem.
Covers: R2, R9, R10, R11, R14, D1, D4, D5, D9
Files: package.json, next.config.ts, +i18n/locale.ts, +i18n/locale.test.ts, +i18n/request.ts, i18n/translate.test.ts, i18n/messages.ts, app/layout.tsx, playwright.config.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: rozstrzyganie języka z `i18n/locale.ts`, konfiguracja żądania z `i18n/request.ts` | i18n/locale.test.ts, i18n/translate.test.ts
Model: sonnet
DoD:

- Ciasteczko `__dg_locale` o wartości „pl” albo „en” wyznacza ten język (R2.1).
- Bez ciasteczka wygrywa ten z „pl” i „en” (także z regionem, np. „en-US”, „pl-PL”), który ma wyższą wagę `q` w `Accept-Language` (R2.2).
- Bez ciasteczka i bez „pl” oraz „en” w `Accept-Language` język to „pl” (R2.3).
- Ciasteczko z wartością spoza „pl”/„en” daje ten sam wynik co brak ciasteczka (R2.4).
- Rozstrzygnięcie języka tylko czyta ciasteczka i nagłówki, nie zapisuje ciasteczka (D9).
- Konfiguracja żądania w języku „en” zwraca dla klucza nieobecnego w komunikatach EN jego tekst PL i zapisuje w konsoli ostrzeżenie z nazwą klucza (R9).
- Klucz nieobecny w PL i EN zwraca sam klucz (R10).
- `i18n/messages.ts` eksportuje kolektor komunikatów EN, który `i18n/request.ts` nakłada na komunikaty PL (no test).
- `next-intl` jest w zależnościach `package.json`, a `next.config.ts` owija konfigurację wtyczką next-intl ze ścieżką `i18n/request.ts` (no test).
- `app/layout.tsx` otacza drzewo `NextIntlClientProvider` i renderuje `<html lang>` z języka żądania (R11.1) (no test).
- `playwright.config.ts` ustawia wszystkim testom ciasteczko `__dg_locale=pl` (R14) (no test).
  Verify: npx vitest run i18n/locale.test.ts i18n/translate.test.ts => wszystkie testy przechodzą

### T2 - Move header and footer texts to next-intl

Delivers: Nagłówek, stopka, menu użytkownika, koszyk w nagłówku i przełącznik motywu pokazują teksty w języku żądania.
Covers: R1, D1, D10
Files: +tests/intl.tsx, components/layout/site-header.tsx, components/layout/site-footer.tsx, components/layout/header-auth.tsx, components/layout/header-cart.tsx, components/layout/user-menu.tsx, components/theme/theme-toggle.tsx, components/layout/site-header.test.tsx, components/layout/header-auth.test.tsx, components/layout/header-cart.test.tsx, components/layout/user-menu.test.tsx
Blocked-by: T1
TDD: none (refactor)
Tests: unit
Seam: `SiteHeader`, `HeaderAuth`, `HeaderCart`, `UserMenu`, `ThemeToggle` | components/layout/site-header.test.tsx, components/layout/header-auth.test.tsx, components/layout/header-cart.test.tsx, components/layout/user-menu.test.tsx
Model: sonnet
DoD:

- `tests/intl.tsx` renderuje komponent w providerze next-intl, domyślnie po polsku z komunikatami PL, z możliwością podania języka i komunikatów (D10).
- Nagłówek i stopka biorą teksty z next-intl: wyrenderowane w „en” z komunikatem EN pokazują tekst EN (R1.2).
- `HeaderAuth`, `HeaderCart`, `UserMenu` i `ThemeToggle` biorą teksty z `useTranslations`: wyrenderowane w „en” z komunikatem EN pokazują tekst EN (R1.3).
- Obecne testy tych komponentów przechodzą bez zmiany asercji, renderowane przez `tests/intl.tsx`.
  Verify: npx vitest run components/layout => wszystkie testy przechodzą

### T3 - Add PL/EN language switcher to the shop header

Delivers: Klient wybiera w nagłówku „Polski” albo „English”, a bieżąca strona odświeża się w tym języku i wybór zostaje na kolejne wizyty.
Covers: R4, R5, R6, D6
Files: +components/layout/locale-switcher.tsx, +components/layout/locale-switcher.test.tsx, +i18n/set-locale.action.ts, +i18n/set-locale.action.test.ts, components/layout/site-header.tsx, components/layout/site-header.test.tsx
Blocked-by: T1, T2
TDD: required
Tests: unit
Seam: `LocaleSwitcher`, `setLocale`, `SiteHeader` | components/layout/locale-switcher.test.tsx, i18n/set-locale.action.test.ts, components/layout/site-header.test.tsx
UI: accessibility, overlays, states
Model: sonnet
DoD:

- Przycisk pokazuje kod bieżącego języka „PL” albo „EN” i otwiera menu z pozycjami „Polski” i „English” (R4).
- `SiteHeader` renderuje przycisk w `div.ml-auto` przed `ThemeToggle` (R4).
- Wybór pozycji menu woła akcję, która zapisuje ciasteczko `__dg_locale` z wybraną wartością i ważnością 1 roku, po czym odświeża bieżącą stronę pod tym samym adresem (R5).
- Pod ścieżką `/admin` i jej podścieżkami przycisku nie ma (R6).
  Verify: npx vitest run components/layout/locale-switcher.test.tsx i18n/set-locale.action.test.ts components/layout/site-header.test.tsx => wszystkie testy przechodzą

### T4 - Move shared components and global error page to next-intl

Delivers: Karta produktu, paginacja i zgłoszenie błędu pokazują teksty w języku żądania, a strona błędu globalnego zostaje po polsku.
Covers: R1, R11, D12
Files: components/shared/\*.tsx, components/shared/pagination.test.tsx, components/shared/error-report.test.tsx, components/shared/product-card.test.tsx, app/global-error.tsx, app/global-error.test.tsx, app/admin/products/(list)/page.test.tsx
Blocked-by: T2
TDD: none (refactor)
Tests: unit
Seam: `ProductCard`, `Pagination`, `ErrorReport`, `GlobalError`, strona `app/admin/products/(list)/page.tsx` | components/shared/pagination.test.tsx, components/shared/error-report.test.tsx, components/shared/product-card.test.tsx, app/global-error.test.tsx, app/admin/products/(list)/page.test.tsx
Model: sonnet
DoD:

- Karta produktu i paginacja biorą teksty z next-intl: wyrenderowane w „en” z komunikatem EN pokazują tekst EN (R1.2).
- Zgłoszenie błędu bierze teksty z `useTranslations`: wyrenderowane w „en” z komunikatem EN pokazuje tekst EN (R1.3).
- Strona błędu globalnego renderuje `<html lang="pl">` i własny provider z językiem „pl” i komunikatami PL, więc jej teksty i zgłoszenie błędu są po polsku przy każdym ciasteczku (R11.2).
- Obecne testy tych komponentów przechodzą bez zmiany asercji, renderowane przez `tests/intl.tsx`.
- `app/admin/products/(list)/page.test.tsx` renderuje stronę z paginacją przez `tests/intl.tsx` i przechodzi bez zmiany asercji.
  Verify: npx vitest run components/shared app/global-error.test.tsx "app/admin/products/(list)/page.test.tsx" => wszystkie testy przechodzą

### T5 - Move form components to next-intl

Delivers: Pola formularzy i ich komunikaty błędów pokazują się w języku żądania.
Covers: R1, D5
Files: components/form/_.tsx, components/form/form-checkbox.test.tsx, components/form/form-multi-select.test.tsx, components/form/form-number-input.test.tsx, components/form/form-password-input.test.tsx, components/form/form-radio-group.test.tsx, components/form/form-select.test.tsx, components/form/form-text-input.test.tsx, components/form/form-textarea.test.tsx, components/form/form-field-array.test.tsx, features/admin/components/admin-product-form.test.tsx, app/admin/products/[id]/page.test.tsx
Blocked-by: T2
TDD: none (refactor)
Tests: unit
Seam: komponenty `components/form/_`, `AdminProductForm`, strona `app/admin/products/[id]/page.tsx` | components/form/form-checkbox.test.tsx, components/form/form-multi-select.test.tsx, components/form/form-number-input.test.tsx, components/form/form-password-input.test.tsx, components/form/form-radio-group.test.tsx, components/form/form-select.test.tsx, components/form/form-text-input.test.tsx, components/form/form-textarea.test.tsx, components/form/form-field-array.test.tsx, features/admin/components/admin-product-form.test.tsx, app/admin/products/[id]/page.test.tsx
Model: sonnet
DoD:

- 8 komponentów formularzy bierze teksty z `useTranslations`: wyrenderowane w „en” z komunikatem EN pokazują tekst EN (R1.3).
- Komponenty przekazują do `resolveErrorMessage` tłumacza, którego sprawdzenie istnienia klucza używa `t.has`, więc w „en” wybierają ten sam klucz co w „pl” (D5).
- Obecne testy tych komponentów przechodzą bez zmiany asercji, renderowane przez `tests/intl.tsx`.
- `features/admin/components/admin-product-form.test.tsx` i `app/admin/products/[id]/page.test.tsx` renderują przez `tests/intl.tsx` i przechodzą bez zmiany asercji.
  Verify: npx vitest run components/form features/admin/components/admin-product-form.test.tsx "app/admin/products/[id]/page.test.tsx" => wszystkie testy przechodzą

### T6 - Move auth components to next-intl

Delivers: Logowanie, rejestracja i reset hasła pokazują teksty w języku żądania.
Covers: R1
Files: features/auth/components/_.tsx, features/auth/components/auth-card-tabs.test.tsx, features/auth/components/auth-header.test.tsx, features/auth/components/auth-switch-link.test.tsx
Blocked-by: T2
TDD: none (refactor)
Tests: unit
Seam: komponenty `features/auth/components/_` | features/auth/components/auth-card-tabs.test.tsx, features/auth/components/auth-header.test.tsx, features/auth/components/auth-switch-link.test.tsx
Model: sonnet
DoD:

- Komponenty logowania i rejestracji (karty, nagłówek, link przełączający, 4 formularze) biorą teksty z `useTranslations`: wyrenderowane w „en” z komunikatem EN pokazują tekst EN (R1.3).
- Obecne testy tych komponentów przechodzą bez zmiany asercji, renderowane przez `tests/intl.tsx`.
  Verify: npx vitest run features/auth/components => wszystkie testy przechodzą

### T7 - Move cart and checkout components to next-intl

Delivers: Koszyk i checkout pokazują teksty w języku żądania.
Covers: R1
Files: features/cart/components/_.tsx, features/checkout/components/_.tsx, features/cart/components/add-to-cart-form.test.tsx, features/cart/components/cart-item-row.test.tsx, features/checkout/components/checkout-step-bar.test.tsx, features/checkout/components/checkout-summary.test.tsx, features/checkout/components/checkout-form.test.tsx
Blocked-by: T2
TDD: none (refactor)
Tests: unit
Seam: komponenty `features/cart/components/*`, `features/checkout/components/*` | features/cart/components/add-to-cart-form.test.tsx, features/cart/components/cart-item-row.test.tsx, features/checkout/components/checkout-step-bar.test.tsx, features/checkout/components/checkout-summary.test.tsx, features/checkout/components/checkout-form.test.tsx
Model: sonnet
DoD:

- Serwerowe komponenty koszyka i checkoutu (w tym `checkout-summary`) biorą teksty z next-intl: wyrenderowane w „en” z komunikatem EN pokazują tekst EN (R1.2).
- Klienckie komponenty koszyka i checkoutu (`add-to-cart-form`, `cart-item-quantity`, `cart-item-row`, `checkout-form`) biorą teksty z `useTranslations`: wyrenderowane w „en” z komunikatem EN pokazują tekst EN (R1.3).
- Obecne testy tych komponentów przechodzą bez zmiany asercji, renderowane przez `tests/intl.tsx`.
  Verify: npx vitest run features/cart/components features/checkout/components => wszystkie testy przechodzą

### T8 - Move order components to next-intl

Delivers: Zamówienia klienta pokazują teksty w języku żądania.
Covers: R1
Files: features/orders/components/_.tsx, features/orders/components/order-status-history.test.tsx, features/orders/components/orders-empty-state.test.tsx, features/orders/components/orders-list.test.tsx, features/orders/components/retry-payment-button.test.tsx, features/orders/components/order-payment-pending.test.tsx, features/orders/components/order-invoice-entry.test.tsx
Blocked-by: T2
TDD: none (refactor)
Tests: unit
Seam: komponenty `features/orders/components/_` | features/orders/components/order-status-history.test.tsx, features/orders/components/orders-empty-state.test.tsx, features/orders/components/orders-list.test.tsx, features/orders/components/retry-payment-button.test.tsx, features/orders/components/order-payment-pending.test.tsx, features/orders/components/order-invoice-entry.test.tsx
Model: sonnet
DoD:

- Serwerowe komponenty zamówień biorą teksty z next-intl: wyrenderowane w „en” z komunikatem EN pokazują tekst EN (R1.2).
- `order-payment-pending` i `retry-payment-button` biorą teksty z `useTranslations`: wyrenderowane w „en” z komunikatem EN pokazują tekst EN (R1.3).
- `invoice-pdf-document` pokazuje teksty PL identyczne jak dziś, bez względu na język żądania.
- Obecne testy tych komponentów przechodzą bez zmiany asercji, renderowane przez `tests/intl.tsx`.
  Verify: npx vitest run features/orders/components => wszystkie testy przechodzą

### T9 - Move product and wishlist components to next-intl

Delivers: Filtry, galeria, sortowanie produktów i lista życzeń pokazują teksty w języku żądania.
Covers: R1
Files: features/products/components/_.tsx, features/wishlist/components/_.tsx, features/products/components/filter-sidebar.test.tsx, features/products/components/product-gallery.test.tsx, features/wishlist/components/wishlist-heart.test.tsx, features/wishlist/components/wishlist-list.test.tsx
Blocked-by: T2
TDD: none (refactor)
Tests: unit
Seam: komponenty `features/products/components/*`, `features/wishlist/components/*` | features/products/components/filter-sidebar.test.tsx, features/products/components/product-gallery.test.tsx, features/wishlist/components/wishlist-heart.test.tsx, features/wishlist/components/wishlist-list.test.tsx
Model: sonnet
DoD:

- Komponenty produktów i listy życzeń biorą teksty z `useTranslations`: wyrenderowane w „en” z komunikatem EN pokazują tekst EN (R1.3).
- Obecne testy tych komponentów przechodzą bez zmiany asercji, renderowane przez `tests/intl.tsx`.
  Verify: npx vitest run features/products/components features/wishlist/components => wszystkie testy przechodzą

### T10 - Move shop pages to next-intl

Delivers: Strony sklepu, także regulamin, polityka prywatności i strony „nie znaleziono”, pokazują teksty w języku żądania.
Covers: R1, D1
Files: app/page.tsx, app/(auth)/reset-password/page.tsx, app/cart/page.tsx, app/checkout/page.tsx, app/products/(list)/page.tsx, app/products/[slug]/page.tsx, app/privacy/page.tsx, app/terms/page.tsx, app/account/orders/page.tsx, app/account/orders/[orderNumber]/page.tsx, app/account/wishlist/page.tsx, app/checkout/[orderNumber]/payment/page.tsx, app/checkout/[orderNumber]/thank-you/page.tsx, app/not-found.tsx, app/products/[slug]/not-found.tsx, app/cart/page.test.tsx, app/checkout/page.test.tsx, app/products/(list)/page.test.tsx, app/products/[slug]/page.test.tsx
Blocked-by: T2
TDD: none (refactor)
Tests: unit
Seam: strony `app/cart/page.tsx`, `app/checkout/page.tsx`, `app/products/(list)/page.tsx`, `app/products/[slug]/page.tsx` | app/cart/page.test.tsx, app/checkout/page.test.tsx, app/products/(list)/page.test.tsx, app/products/[slug]/page.test.tsx
Model: sonnet
DoD:

- Strony i strony „nie znaleziono” sklepu biorą teksty z `getTranslations`; regulamin i polityka prywatności składają klucze sekcji tym samym tłumaczem: wyrenderowane w „en” z komunikatem EN pokazują tekst EN (R1.1).
- Obecne testy stron przechodzą bez zmiany asercji, renderowane po polsku przez `tests/intl.tsx`.
  Verify: npx vitest run app/cart/page.test.tsx app/checkout/page.test.tsx "app/products/(list)/page.test.tsx" "app/products/[slug]/page.test.tsx" => wszystkie testy przechodzą

### T11 - Move error pages to next-intl, admin panel locked to Polish

Delivers: Strony błędów sklepu pokazują teksty w języku żądania, a panel admina i jego strony błędów zostają po polsku.
Covers: R1, D2
Files: app/**/error.tsx, app/account/orders/[orderNumber]/error.test.tsx, app/account/orders/error.test.tsx, app/admin/error.test.tsx, app/admin/orders/[number]/error.test.tsx, app/admin/orders/error.test.tsx, app/admin/products/(list)/error.test.tsx, app/cart/error.test.tsx, app/products/error.test.tsx, app/admin/layout.tsx, i18n/request.ts, i18n/translate.test.ts
Blocked-by: T1, T2
TDD: required
Tests: unit
Seam: komponenty `app/**/error.tsx`, konfiguracja żądania z `i18n/request.ts` | app/account/orders/[orderNumber]/error.test.tsx, app/account/orders/error.test.tsx, app/admin/error.test.tsx, app/admin/orders/[number]/error.test.tsx, app/admin/orders/error.test.tsx, app/admin/products/(list)/error.test.tsx, app/cart/error.test.tsx, app/products/error.test.tsx, i18n/translate.test.ts
Model: sonnet
DoD:

- Strony błędów sklepu (`app/account/orders/error.tsx`, `app/account/orders/[orderNumber]/error.tsx`, `app/cart/error.tsx`, `app/products/error.tsx`) biorą teksty z `useTranslations`: wyrenderowane w „en” z komunikatem EN pokazują tekst EN (R1.4).
- `app/admin/layout.tsx` otacza panel providerem z językiem „pl” i komunikatami PL z `i18n/messages.ts`, więc strony błędów pod `app/admin/` są po polsku przy ciasteczku „en” (D2).
- Konfiguracja żądania z `i18n/request.ts` stawia `requestLocale` przed ciasteczkiem: przy `requestLocale` „pl” i ciasteczku `__dg_locale=en` język żądania to „pl” (D2).
- Obecne testy stron błędów przechodzą bez zmiany asercji, renderowane przez `tests/intl.tsx`.
  Verify: npx vitest run "app/account/orders/[orderNumber]/error.test.tsx" app/account/orders/error.test.tsx app/admin/error.test.tsx "app/admin/orders/[number]/error.test.tsx" app/admin/orders/error.test.tsx "app/admin/products/(list)/error.test.tsx" app/cart/error.test.tsx app/products/error.test.tsx i18n/translate.test.ts => wszystkie testy przechodzą

### T12 - Translate terms and privacy policy to English

Delivers: Regulamin i polityka prywatności są w pełni po angielsku dla klienta z językiem „en”.
Covers: R8, R13, D3, D7, D11
Files: +i18n/en/common/terms.json, +i18n/en/common/privacy.json, i18n/messages.ts
Blocked-by: T1
TDD: none (shape)
Tests: none
Seam: none
Model: haiku
DoD:

- `i18n/en/common/terms.json` i `i18n/en/common/privacy.json` mają te same klucze co polskie odpowiedniki i pełne tłumaczenie na brytyjski angielski (R8, D11).
- Kolektor EN w `i18n/messages.ts` rejestruje oba pliki z typem wywnioskowanym z polskich, więc klucz usunięty z jednego z nich wywraca `tsc` (R13).
  Verify: npx tsc --noEmit => brak błędów

### T13 - Translate shop UI texts to English with key parity test

Delivers: Każdy tekst interfejsu sklepu ma angielski odpowiednik, a brak klucza w jednym z języków wywraca test i `tsc`.
Covers: R8, R12, R13, D2, D3, D11
Files: +i18n/en/auth/login.json, +i18n/en/auth/password-reset.json, +i18n/en/auth/register.json, +i18n/en/cart/cart.json, +i18n/en/checkout/checkout.json, +i18n/en/common/errors.json, +i18n/en/common/forms.json, +i18n/en/common/layout.json, +i18n/en/common/nav.json, +i18n/en/common/pages.json, +i18n/en/common/pagination.json, +i18n/en/orders/orders.json, +i18n/en/products/detail.json, +i18n/en/products/list.json, +i18n/en/wishlist/wishlist.json, i18n/messages.ts, +i18n/keys.test.ts, ARCHITECTURE.md
Blocked-by: T12
TDD: required
Tests: unit
Seam: pary plików `i18n/pl/**` i `i18n/en/**` | i18n/keys.test.ts
Model: sonnet
DoD:

- `i18n/keys.test.ts` porównuje zbiory kluczy każdej pary polskiego i angielskiego pliku tłumaczeń poza `admin/admin.json` i pada przy kluczu, którego brakuje w jednym z nich albo przy polskim pliku bez angielskiego odpowiednika (R12).
- Każdy polski plik tłumaczeń poza `admin/admin.json` ma angielski odpowiednik z pełnym tłumaczeniem na brytyjski angielski i tymi samymi kluczami, także etykiety atrybutów w `cart.json` (R8, D11).
- Kolektor EN w `i18n/messages.ts` rejestruje wszystkie pliki EN z typem wywnioskowanym z polskich, bez przestrzeni `admin`, więc brakujący klucz wywraca `tsc` (R13, D2) (no test).
- `.husky/pre-push` i CI uruchamiają nowy test przez `npm test` bez zmian w ich plikach (R12).
- `ARCHITECTURE.md` (ADR-016, §11.1, §11.2) opisuje next-intl, kolektory PL i EN oraz ciasteczko `__dg_locale` (no test).
  Verify: npx vitest run i18n/keys.test.ts => test przechodzi

### T14 - Serve shop in English on first visit by Accept-Language

Delivers: Przeglądarka z `Accept-Language: en` bez ciasteczka dostaje sklep po angielsku pod tym samym adresem, bez zapisu ciasteczka języka.
Covers: R3, R7, R11, R15
Files: +tests/e2e/locale.spec.ts
Blocked-by: T1, T2, T10, T13
TDD: required
Tests: integration
Seam: GET / | tests/e2e/locale.spec.ts
Model: sonnet
DoD:

- Pierwsza wizyta na `/` bez ciasteczka i z `Accept-Language: en` pokazuje teksty nagłówka i strony głównej po angielsku (R15).
- Ta strona ma `<html lang="en">` (R11.1).
- Po tej wizycie przeglądarka nie ma ciasteczka `__dg_locale` (R3).
- Adres strony to `/`, bez prefiksu języka (R7).
  Verify: npx playwright test tests/e2e/locale.spec.ts => test przechodzi

### T15 - Move admin panel pages and components to Polish next-intl

Delivers: Strony i komponenty panelu admina pokazują te same polskie teksty co dziś, także przy ciasteczku `__dg_locale=en`.
Covers: R1, D1, D2, D5
Files: app/admin/(dashboard)/page.tsx, app/admin/orders/(list)/page.tsx, app/admin/orders/[number]/page.tsx, app/admin/products/(list)/page.tsx, app/admin/products/new/page.tsx, app/admin/products/[id]/page.tsx, app/admin/products/(list)/page.test.tsx, app/admin/products/[id]/page.test.tsx, features/admin/components/_.tsx, features/admin/components/admin-nav.test.tsx, features/admin/components/dashboard-low-stock.test.tsx, features/admin/components/admin-orders-empty-state.test.tsx, features/admin/components/admin-orders-filters.test.tsx, features/admin/components/admin-order-status-actions.test.tsx, features/admin/components/admin-order-status-history.test.tsx, features/admin/components/admin-products-empty-state.test.tsx, features/admin/components/admin-products-filters.test.tsx, features/admin/components/admin-products-table.test.tsx, features/admin/components/admin-product-form.test.tsx
Blocked-by: T2, T4, T5, T11
TDD: none (refactor)
Tests: unit
Seam: strony `app/admin/products/(list)/page.tsx`, `app/admin/products/[id]/page.tsx`, komponenty `features/admin/components/_` | app/admin/products/(list)/page.test.tsx, app/admin/products/[id]/page.test.tsx, features/admin/components/admin-nav.test.tsx, features/admin/components/dashboard-low-stock.test.tsx, features/admin/components/admin-orders-empty-state.test.tsx, features/admin/components/admin-orders-filters.test.tsx, features/admin/components/admin-order-status-actions.test.tsx, features/admin/components/admin-order-status-history.test.tsx, features/admin/components/admin-products-empty-state.test.tsx, features/admin/components/admin-products-filters.test.tsx, features/admin/components/admin-products-table.test.tsx, features/admin/components/admin-product-form.test.tsx
Model: sonnet
DoD:

- Sześć stron panelu pod `app/admin/` woła `setRequestLocale("pl")` i bierze teksty, także wspólne klucze `orders.details.*` i `orders.statuses.*`, z `getTranslations` w języku „pl”, a statyczne `metadata` zastępuje `generateMetadata` na tym samym tłumaczu, więc przy ciasteczku „en” teksty stron i osadzonych w nich `Pagination`, `OrderItems`, `OrderSummary`, `OrderShippingAddress` i `OrderInvoiceEntry` są po polsku (D2).
- Serwerowe komponenty panelu (`admin-orders-table`, `admin-order-status-history`, `admin-products-table`, `dashboard-low-stock`, `dashboard-order-tiles`, `dashboard-status-tiles`) biorą teksty z `getTranslations` w języku „pl” (D2).
- Klienckie komponenty panelu (`admin-nav`, `admin-order-status-actions`, `admin-orders-empty-state`, `admin-orders-filters`, `admin-product-form`, `admin-product-images-field`, `admin-products-empty-state`, `admin-products-filters`) biorą teksty z `useTranslations` pod polskim providerem panelu (D2).
- `admin-product-form` przekazuje do `resolveErrorMessage` tłumacza, którego sprawdzenie istnienia klucza używa `t.has` (D5).
- Obecne testy stron i komponentów panelu przechodzą bez zmiany asercji, renderowane po polsku przez `tests/intl.tsx`.
  Verify: npx vitest run features/admin/components "app/admin/products/(list)/page.test.tsx" "app/admin/products/[id]/page.test.tsx" => wszystkie testy przechodzą
