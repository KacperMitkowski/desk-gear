Invoke the viber:spec-implementor skill to implement this plan.

# #77 i18n P1 - dokończenie: recenzja kodu T4-T9, aria-label placeholdera i przełącznika, zielone typy i testy

Spec: docs/\_specs/2026-12-17-15-31-13_i18n-p1-finish/spec.md
Plan: C:/Users/Dell/.claude/plans/modular-doodling-blanket-of-e248428e-b2b5-4e8a-90fa-e0d1f7c088ab.md
Issue: #77

## Order

- Wave 1: T1, T2, T3, T4, T5, T6, T7, T8, T9
- Wave 2: T10
- Wave 3: T11

## Tasks

### T1 - Wspólne komponenty sklepu i placeholder zdjęcia na next-intl

Delivers: Raport błędu, paginacja i karta produktu, razem z aria-label placeholdera zdjęcia, pokazują w „en” teksty angielskie, a w „pl” te same co dziś.
Covers: R1, R2, R4, D1
Files: components/shared/error-report.tsx, components/shared/pagination.tsx, components/shared/product-card.tsx, components/shared/product-image-placeholder.tsx, components/shared/error-report.test.tsx, components/shared/pagination.test.tsx, components/shared/product-card.test.tsx
Blocked-by: none
TDD: required
Tests: unit
Seam: ErrorReport, Pagination, ProductCard | components/shared/error-report.test.tsx, components/shared/pagination.test.tsx, components/shared/product-card.test.tsx
UI: accessibility
Model: sonnet
DoD:

- Karta produktu bez zdjęcia wyrenderowana w „en” z komunikatem EN ma placeholder z angielskim aria-label z klucza `products.list.imagePlaceholder`, a w „pl” z polskim jak dziś (R4).
- Raport błędu, paginacja i karta produktu wyrenderowane w „en” z komunikatami EN pokazują tekst EN; obecne polskie asercje ich testów przechodzą bez zmiany (R2.1).
- Kod T4 w tych plikach jest zrecenzowany względem R2.1, a znalezione błędy i braki naprawione (R1, D1).
  Verify: npx vitest run --project=unit components/shared => wszystkie testy przechodzą

### T2 - Komponenty formularzy i tłumacz błędów na next-intl

Delivers: Pola formularzy pokazują etykiety i komunikaty błędów walidacji w „en” po angielsku, a w „pl” jak dziś.
Covers: R1, R2, D1
Files: components/form/use-error-translator.tsx, components/form/form-checkbox.tsx, components/form/form-field-array.tsx, components/form/form-multi-select.tsx, components/form/form-number-input.tsx, components/form/form-password-input.tsx, components/form/form-radio-group.tsx, components/form/form-select.tsx, components/form/form-submit-button.tsx, components/form/form-text-input.tsx, components/form/form-textarea.tsx, components/form/form-checkbox.test.tsx, components/form/form-field-array.test.tsx, components/form/form-multi-select.test.tsx, components/form/form-number-input.test.tsx, components/form/form-password-input.test.tsx, components/form/form-radio-group.test.tsx, components/form/form-select.test.tsx, components/form/form-textarea.test.tsx, components/form/form-text-input.test.tsx
Blocked-by: none
TDD: required
Tests: unit
Seam: useErrorTranslator, FormCheckbox, FormFieldArray, FormMultiSelect, FormNumberInput, FormPasswordInput, FormRadioGroup, FormSelect, FormTextarea, FormTextInput | components/form/form-checkbox.test.tsx, components/form/form-field-array.test.tsx, components/form/form-multi-select.test.tsx, components/form/form-number-input.test.tsx, components/form/form-password-input.test.tsx, components/form/form-radio-group.test.tsx, components/form/form-select.test.tsx, components/form/form-textarea.test.tsx, components/form/form-text-input.test.tsx
UI: forms, states
Model: sonnet
DoD:

- Pole formularza z błędem walidacji wyrenderowane w „en” z komunikatami EN pokazuje komunikat EN wybrany przez `useErrorTranslator` z tego samego klucza co w „pl”, także gdy klucza EN brak i tekst pochodzi z PL (R2.2).
- Komponenty formularzy wyrenderowane w „en” z komunikatami EN pokazują swoje teksty EN; obecne polskie asercje ich testów przechodzą bez zmiany (R2.2).
- Kod T5 w tych plikach jest zrecenzowany względem R2.2, a znalezione błędy i braki naprawione (R1, D1).
  Verify: npx vitest run --project=unit components/form => wszystkie testy przechodzą

### T3 - Komponenty logowania i rejestracji na next-intl

Delivers: Formularze logowania, rejestracji, przypomnienia i resetu hasła oraz widoczny tekst separatora przy przyciskach OAuth pokazują w „en” teksty angielskie, a w „pl” jak dziś.
Covers: R1, R2, D1
Files: features/auth/components/auth-card-tabs.tsx, features/auth/components/auth-footer.tsx, features/auth/components/auth-header.tsx, features/auth/components/auth-switch-link.tsx, features/auth/components/forgot-password-form.tsx, features/auth/components/login-form.tsx, features/auth/components/oauth-buttons.tsx, features/auth/components/register-form.tsx, features/auth/components/reset-password-form.tsx, features/auth/components/auth-card-tabs.test.tsx, features/auth/components/auth-header.test.tsx, features/auth/components/auth-switch-link.test.tsx, +features/auth/components/login-form.test.tsx, +features/auth/components/register-form.test.tsx
Blocked-by: none
TDD: required
Tests: unit
Seam: LoginForm, RegisterForm, AuthCardTabs, AuthHeader, AuthSwitchLink | features/auth/components/login-form.test.tsx, features/auth/components/register-form.test.tsx, features/auth/components/auth-card-tabs.test.tsx, features/auth/components/auth-header.test.tsx, features/auth/components/auth-switch-link.test.tsx
UI: forms
Model: sonnet
DoD:

- Formularz logowania wyrenderowany w „en” z komunikatami EN pokazuje etykiety pól i przycisk po angielsku, a w „pl” teksty jak dziś (R2.3).
- Formularz rejestracji wyrenderowany w „en” z komunikatami EN pokazuje etykiety pól i przycisk po angielsku, a w „pl” teksty jak dziś (R2.3).
- Obecne polskie asercje testów zakładek, nagłówka i linku przełączenia przechodzą bez zmiany (R2.3).
- Kod T6 w tych plikach jest zrecenzowany względem R2.3, a znalezione błędy i braki naprawione; w `OAuthButtons` dotyczy to tylko widocznego tekstu separatora, a aria-labele „Zaloguj się przez Google” i „Zaloguj się przez Facebook” zostają bez zmian, bo należą do P3 poza zakresem (R1, D1).
  Verify: npx vitest run --project=unit features/auth/components => wszystkie testy przechodzą

### T4 - Koszyk i checkout na next-intl

Delivers: Koszyk, formularz dodania do koszyka i kroki checkoutu pokazują w „en” teksty angielskie, a w „pl” jak dziś; atrybuty wariantu poza sklepem zostają po polsku.
Covers: R1, R2, R3, D1
Files: features/cart/components/add-to-cart-form.tsx, features/cart/components/cart-item-quantity.tsx, features/cart/components/cart-item-row.tsx, features/cart/format-variant-attributes.ts, features/checkout/components/checkout-form.tsx, features/checkout/components/checkout-step-bar.tsx, features/checkout/components/checkout-summary.tsx, features/cart/components/add-to-cart-form.test.tsx, features/cart/components/cart-item-row.test.tsx, features/cart/format-variant-attributes.test.ts, features/checkout/components/checkout-form.test.tsx, features/checkout/components/checkout-step-bar.test.tsx, features/checkout/components/checkout-summary.test.tsx
Blocked-by: none
TDD: required
Tests: unit
Seam: AddToCartForm, CartItemRow, CheckoutForm, CheckoutStepBar, CheckoutSummary, formatVariantAttributes | features/cart/components/add-to-cart-form.test.tsx, features/cart/components/cart-item-row.test.tsx, features/cart/format-variant-attributes.test.ts, features/checkout/components/checkout-form.test.tsx, features/checkout/components/checkout-step-bar.test.tsx, features/checkout/components/checkout-summary.test.tsx
UI: forms
Model: sonnet
DoD:

- Komponenty koszyka i checkoutu wyrenderowane w „en” z komunikatami EN pokazują tekst EN; obecne polskie asercje ich testów przechodzą bez zmiany (R2.4).
- `formatVariantAttributes` wołane bez funkcji tłumaczącej zwraca polskie etykiety jak dziś, a z podaną funkcją etykiety z niej (R3).
- Kod T7 w tych plikach jest zrecenzowany względem R2.4 i R3, a znalezione błędy i braki naprawione (R1, D1).
  Verify: npx vitest run --project=unit features/cart features/checkout => wszystkie testy przechodzą

### T5 - Komponenty zamówień na next-intl

Delivers: Lista zamówień, szczegóły zamówienia, historia statusów, faktura i ponowna płatność pokazują w „en” teksty angielskie, a w „pl” jak dziś; atrybuty wariantu w pozycjach zamówienia zostają po polsku.
Covers: R1, R2, R3, D1
Files: features/orders/components/order-invoice-entry.tsx, features/orders/components/order-items.tsx, features/orders/components/order-payment-pending.tsx, features/orders/components/order-shipping-address.tsx, features/orders/components/order-status-history.tsx, features/orders/components/order-summary.tsx, features/orders/components/orders-empty-state.tsx, features/orders/components/orders-list.tsx, features/orders/components/retry-payment-button.tsx, features/orders/components/order-invoice-entry.test.tsx, +features/orders/components/order-items.test.tsx, features/orders/components/order-payment-pending.test.tsx, +features/orders/components/order-shipping-address.test.tsx, features/orders/components/order-status-history.test.tsx, +features/orders/components/order-summary.test.tsx, features/orders/components/orders-empty-state.test.tsx, features/orders/components/orders-list.test.tsx, features/orders/components/retry-payment-button.test.tsx
Blocked-by: none
TDD: required
Tests: unit
Seam: OrderInvoiceEntry, OrderItems, OrderPaymentPending, OrderShippingAddress, OrderStatusHistory, OrderSummary, OrdersEmptyState, OrdersList, RetryPaymentButton | features/orders/components/order-invoice-entry.test.tsx, features/orders/components/order-items.test.tsx, features/orders/components/order-payment-pending.test.tsx, features/orders/components/order-shipping-address.test.tsx, features/orders/components/order-status-history.test.tsx, features/orders/components/order-summary.test.tsx, features/orders/components/orders-empty-state.test.tsx, features/orders/components/orders-list.test.tsx, features/orders/components/retry-payment-button.test.tsx
UI: states
Model: sonnet
DoD:

- Komponenty zamówień wyrenderowane w „en” z komunikatami EN pokazują tekst EN, z wyjątkiem atrybutów wariantu w `OrderItems`, które zostają po polsku, bo `formatVariantAttributes` jest tam wołane bez funkcji tłumaczącej (R2.5, R3).
- `OrderItems`, `OrderSummary` i `OrderShippingAddress` wyrenderowane w „pl” pokazują teksty jak dziś, a obecne polskie asercje testów pozostałych komponentów zamówień przechodzą bez zmiany (R2.5).
- Kod T8 w tych plikach jest zrecenzowany względem R2.5 i R3, a znalezione błędy i braki naprawione (R1, D1).
  Verify: npx vitest run --project=unit features/orders/components => wszystkie testy przechodzą

### T6 - Lista życzeń i komponenty listy produktów na next-intl

Delivers: Serce i lista życzeń, jej pusty stan oraz filtry, galeria, pusty stan i sortowanie produktów pokazują w „en” teksty angielskie, a w „pl” jak dziś.
Covers: R1, R2, D1
Files: features/wishlist/components/wishlist-empty-state.tsx, features/wishlist/components/wishlist-heart.tsx, features/wishlist/components/wishlist-list.tsx, features/wishlist/components/wishlist-heart.test.tsx, features/wishlist/components/wishlist-list.test.tsx, features/products/components/filter-sidebar.tsx, features/products/components/product-gallery.tsx, features/products/components/products-empty-state.tsx, features/products/components/products-sort.tsx, features/products/components/filter-sidebar.test.tsx, features/products/components/product-gallery.test.tsx
Blocked-by: none
TDD: required
Tests: unit
Seam: WishlistHeart, WishlistList, FilterSidebar, ProductGallery | features/wishlist/components/wishlist-heart.test.tsx, features/wishlist/components/wishlist-list.test.tsx, features/products/components/filter-sidebar.test.tsx, features/products/components/product-gallery.test.tsx
UI: states, accessibility
Model: sonnet
DoD:

- Serce i lista życzeń wyrenderowane w „en” z komunikatami EN pokazują tekst EN; obecne polskie asercje ich testów przechodzą bez zmiany (R2.6).
- Filtry i galeria produktu wyrenderowane w „en” z komunikatami EN pokazują tekst EN; obecne polskie asercje ich testów przechodzą bez zmiany (R2.6).
- Kod T9 w tych plikach jest zrecenzowany względem R2.6, a znalezione błędy i braki naprawione (R1, D1).
  Verify: npx vitest run --project=unit features/wishlist features/products/components => wszystkie testy przechodzą

### T7 - Opisowy aria-label przycisku przełącznika języka

Delivers: Przycisk przełącznika języka ogłasza czytnikowi ekranu, że zmienia język i jaki jest obecny.
Covers: R5, R6, D2
Files: components/layout/locale-switcher.tsx, components/layout/locale-switcher.test.tsx, components/layout/site-header.test.tsx, i18n/pl/common/layout.json, i18n/en/common/layout.json
Blocked-by: none
TDD: required
Tests: unit
Seam: LocaleSwitcher, SiteHeader | components/layout/locale-switcher.test.tsx, components/layout/site-header.test.tsx, i18n/keys.test.ts
UI: accessibility
Model: sonnet
DoD:

- Przełącznik wyrenderowany w „pl” ma przycisk o nazwie dostępnej „Zmień język (obecnie: polski)” z klucza `layout.header.localeSwitcher` (R5.1).
- Przełącznik wyrenderowany w „en” z komunikatami EN ma przycisk o nazwie dostępnej „Change language (current: English)” (R5.2).
- Testy przełącznika i nagłówka znajdują przycisk języka po nowej nazwie dostępnej (R5).
- `i18n/keys.test.ts` przechodzi z nowym kluczem w obu plikach `layout.json` (R6).
  Verify: npx vitest run --project=unit components/layout/locale-switcher.test.tsx components/layout/site-header.test.tsx i18n/keys.test.ts => wszystkie testy przechodzą

### T8 - Testy nagłówka z koszykiem znowu zielone

Delivers: Oba testy nagłówka z koszykiem przechodzą przy przełączniku języka w nagłówku.
Covers: R9
Files: components/layout/header-cart.test.tsx
Blocked-by: none
TDD: none (repro)
Tests: unit
Seam: SiteHeader | components/layout/header-cart.test.tsx
Model: sonnet
DoD:

- Mock `next/navigation` w teście nagłówka dostarcza `useRouter`, a testy R9.1 i R9.2 przechodzą bez zmiany asercji (R9).
  Verify: npx vitest run --project=unit components/layout/header-cart.test.tsx => wszystkie testy przechodzą

### T9 - Tytuł listy życzeń sprawdzany przez generateMetadata

Delivers: Test integracyjny listy życzeń sprawdza tytuł strony przez `generateMetadata`.
Covers: R7, R8
Files: tests/integration/account-wishlist.integration.test.ts
Blocked-by: none
TDD: none (repro)
Tests: integration
Seam: AccountWishlistPage, generateMetadata | tests/integration/account-wishlist.integration.test.ts
Model: sonnet
DoD:

- Test nie importuje już `metadata`, woła `generateMetadata` strony z mockiem `next-intl/server` opartym na `createTranslator` i oczekuje tytułu „Lista życzeń | DeskGear” (R8).
  Verify: npx vitest run --project=integration tests/integration/account-wishlist.integration.test.ts => wszystkie testy przechodzą

### T10 - Testy integracyjne stron renderowane z next-intl

Delivers: Testy integracyjne stron zamówień klienta, płatności, podziękowania oraz zamówień i produktów w panelu admina znowu przechodzą.
Covers: R7, R10
Files: tests/integration/account-orders.integration.test.ts, tests/integration/account-order-details.integration.test.ts, tests/integration/checkout-thank-you.integration.test.ts, tests/integration/checkout-payment-page.integration.test.ts, tests/integration/admin-order-details.integration.test.ts, tests/integration/admin-orders-list.integration.test.ts, tests/integration/admin-products-list.integration.test.ts
Blocked-by: T1, T4, T5
TDD: none (repro)
Tests: integration
Seam: app/account/orders/page.tsx, app/account/orders/[orderNumber]/page.tsx, app/checkout/[orderNumber]/thank-you/page.tsx, app/checkout/[orderNumber]/payment/page.tsx, app/admin/orders/[number]/page.tsx, app/admin/orders/(list)/page.tsx, app/admin/products/(list)/page.tsx | tests/integration/account-orders.integration.test.ts, tests/integration/account-order-details.integration.test.ts, tests/integration/checkout-thank-you.integration.test.ts, tests/integration/checkout-payment-page.integration.test.ts, tests/integration/admin-order-details.integration.test.ts, tests/integration/admin-orders-list.integration.test.ts, tests/integration/admin-products-list.integration.test.ts
Model: sonnet
DoD:

- Cztery testy stron sklepu (lista i szczegóły zamówień, podziękowanie, płatność) renderują stronę w polskim providerze next-intl, z mockiem `next-intl/server` opartym na `createTranslator` i typowanym bez TS2322, i przechodzą bez zmiany asercji (R7, R10).
- Trzy testy stron panelu admina (szczegóły i lista zamówień, lista produktów) renderują stronę w polskim providerze next-intl i przechodzą bez zmiany asercji (R10).
  Verify: npx vitest run --project=integration tests/integration/account-orders.integration.test.ts tests/integration/account-order-details.integration.test.ts tests/integration/checkout-thank-you.integration.test.ts tests/integration/checkout-payment-page.integration.test.ts tests/integration/admin-order-details.integration.test.ts tests/integration/admin-orders-list.integration.test.ts tests/integration/admin-products-list.integration.test.ts => wszystkie testy przechodzą

### T11 - Typy mocków next-intl/server w testach stron poprawione

Delivers: `npx tsc --noEmit` przechodzi bez błędów, a test e2e wykrywania języka przechodzi.
Covers: R7, R10, R11
Files: app/cart/page.test.tsx, app/checkout/page.test.tsx, app/products/(list)/page.test.tsx, app/products/[slug]/page.test.tsx
Blocked-by: T7, T9, T10
TDD: none (no-runtime)
Tests: unit
Seam: CartPage, CheckoutPage, ProductsPage, ProductPage | app/cart/page.test.tsx, app/checkout/page.test.tsx, app/products/(list)/page.test.tsx, app/products/[slug]/page.test.tsx
Model: haiku
DoD:

- Mock `next-intl/server` w czterech testach stron jest typowany bez TS2322, a te testy przechodzą bez zmiany asercji (R7).
- `npx tsc --noEmit` kończy się bez błędów (R7).
- `npx playwright test tests/e2e/locale.spec.ts` przechodzi (R11).
  Verify: npx tsc --noEmit => brak błędów
