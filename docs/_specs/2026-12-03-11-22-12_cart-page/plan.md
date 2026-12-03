Invoke the viber:spec-implementor skill to implement this plan.

# Koszyk P2: strona /cart z edycją ilości i usuwaniem, naprawa FormNumberInput

Spec: docs/\_specs/2026-12-03-11-22-12_cart-page/spec.md
Plan: C:/Users/Dell/.claude/plans/floating-roaming-gray-of-80d5d184-6a90-45b8-9d78-1b80165d4c71.md
Issue: #29

## Order

- Wave 1: T1, T2, T3
- Wave 2: T4, T6
- Wave 3: T5, T7
- Wave 4: T8

## Tasks

### T1 - Napraw wpisywanie w FormNumberInput po wyczyszczeniu pola

Delivers: Po wyczyszczeniu pola ilości i wpisaniu 5 pole pokazuje "5", także w formularzu z wartością domyślną, a test formularza PDP wpisuje ilość bez obejścia.
Covers: R27, R28, D4
Files: components/form/form-number-input.tsx, components/form/form-number-input.test.tsx, features/cart/components/add-to-cart-form.test.tsx
Blocked-by: none
TDD: required
Tests: unit
Seam: FormNumberInput | components/form/form-number-input.test.tsx, features/cart/components/add-to-cart-form.test.tsx
UI: forms
Model: sonnet
DoD:

- W formularzu z wartością domyślną { value: 1 } wyczyszczenie pola zostawia je puste podczas pisania, a wpisanie 5 po wyczyszczeniu daje w polu "5" i wartość 5 w formularzu (R27, przyczyna z Root cause).
- Istniejące testy FormNumberInput z wartością domyślną undefined nadal przechodzą.
- Test formularza PDP nie ma helpera replaceQuantity ani wpisywania na zaznaczeniu; ilość wpisuje przez user.clear i user.type, a jego dotychczasowe przypadki przechodzą (R28).
  Verify: npx vitest run components/form/form-number-input.test.tsx features/cart/components/add-to-cart-form.test.tsx => wszystkie testy zielone

### T2 - Usuń nieużywane klucze tłumaczeń koszyka z headera i PDP

Delivers: Pliki tłumaczeń nie zawierają już nieużywanych kluczy layout.header.cart i products.detail.addToCart.
Covers: R29, D5
Files: i18n/pl/common/layout.json, i18n/pl/products/detail.json
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:

- Klucz header.cart nie istnieje w i18n/pl/common/layout.json, a klucz addToCart w i18n/pl/products/detail.json, pozostałe klucze obu plików bez zmian, a projekt się typuje (R29).
  Verify: npx tsc --noEmit => kod wyjścia 0

### T3 - Rozszerz odczyt koszyka o dane strony /cart i sumę

Delivers: getCart zwraca dla każdej pozycji slug produktu, główne zdjęcie, atrybuty wariantu i wartość pozycji, a dla koszyka sumę według R6, bez zapisu do bazy.
Covers: R1, R2, R5, R6, D2
Files: features/cart/repositories/cart.repository.ts, features/cart/services/cart.service.ts, features/cart/types.ts, features/products/schemas.ts, tests/integration/cart-add.integration.test.ts, +tests/integration/cart-read.integration.test.ts
Blocked-by: none
TDD: required
Tests: integration
Seam: getCart | tests/integration/cart-read.integration.test.ts, tests/integration/cart-add.integration.test.ts
Model: sonnet
DoD:

- getCart zwraca pozycje w kolejności dodania, każda ze slugiem produktu, głównym zdjęciem produktu (path i alt, null gdy produkt go nie ma) i atrybutami wariantu odczytanymi przez variantAttributesSchema z features/products/schemas.ts (typ wyniku schematu eksportowany stamtąd, jeśli go brak), bez zmiany samego schematu; dotychczasowe pola i itemCount bez zmian (R1, R2, Contracts, Must not change).
- Każda pozycja ma wartość pozycji = cena jednostkowa × ilość jako Money, liczoną na Prisma.Decimal w serwisie, także dla pozycji niedostępnej (R5, Constraints).
- Suma koszyka (Money) obejmuje tylko pozycje dostępne, każdą pełną ilością z koszyka, także gdy ilość przekracza stan; pusty koszyk ma sumę zerową (R6, D2).
- Odczyt koszyka z nowymi polami nie zmienia updatedAt, expiresAt ani pozycji w bazie (R1).
- Testy tests/integration/cart-add.integration.test.ts przechodzą z nowymi polami (porównania pustego koszyka uwzględniają sumę).
  Verify: npx vitest run --project=integration tests/integration/cart-read.integration.test.ts tests/integration/cart-add.integration.test.ts => wszystkie testy zielone

### T4 - Dodaj updateCartItemAction ustawiającą ilość pozycji

Delivers: Wywołanie updateCartItemAction ustawia ilość pozycji w koszyku bieżącego gościa lub zalogowanego albo zwraca przetłumaczony błąd, bez zmiany pozycji.
Covers: R16, R17, R18, R21, R22, R23, R24, R30, D6, D7, D10
Files: features/cart/schemas.ts, +features/cart/actions/update-cart-item.action.ts, features/cart/actions/add-to-cart.action.ts, features/cart/repositories/cart.repository.ts, features/cart/services/cart.service.ts, features/cart/types.ts, lib/errors/app-error.ts, lib/errors/app-error.test.ts, lib/actions/to-action-result.test.ts, i18n/pl/common/errors.json, +tests/integration/cart-update.integration.test.ts
Blocked-by: none
TDD: required
Tests: integration
Seam: updateCartItemAction | tests/integration/cart-update.integration.test.ts, lib/errors/app-error.test.ts, lib/actions/to-action-result.test.ts
Model: sonnet
DoD:

- updateCartItemAction({ itemId, quantity }) dla pozycji koszyka bieżącego gościa ustawia jej ilość wprost na quantity (nie dodaje) i zwraca sukces (R16).
- Ilość większa niż stan wariantu zwraca błąd "business" z tekstem "Dostępnych jest tylko X szt." (X = stan) pod nowym kodem w i18n/pl/common/errors.json; pozycja bez zmian (R17, D6, R30).
- Pozycja niedostępna (stan 0 albo produkt nieaktywny) zwraca błąd "business" PRODUCT_UNAVAILABLE; pozycja bez zmian (R18, D7).
- itemId niebędący UUID oraz quantity 0, -1 i 1.5 zwracają wynik "validation" bez zapisu, bez cookie i bez odświeżenia (R21).
- itemId nieistniejący, z cudzego koszyka i przy braku koszyka w bieżącym kontekście zwraca ten sam błąd "business" "Pozycja nie istnieje w koszyku" z nowym kodem, którego fabryka i tekst mają testy w lib/errors/app-error.test.ts, a mapowanie na typ "business" test w lib/actions/to-action-result.test.ts (R22, R30).
- Udana zmiana gościa przesuwa Cart.expiresAt i ponownie ustawia cookie \_\_dg_guest_cart na 30 dni od chwili mutacji; zalogowany zmienia pozycję swojego koszyka, ignorując cookie gościa, bez ustawiania cookie (R24).
- Udana zmiana wywołuje revalidatePath("/", "layout"), błąd go nie wywołuje (R23, D10).
- Ustawianie cookie \_\_dg_guest_cart jest wspólnym helperem używanym przez updateCartItemAction i addToCartAction; addToCartAction działa jak w P1, a testy tests/integration/cart-add.integration.test.ts przechodzą bez zmian (R24, Must not change).
  Verify: npx vitest run lib/errors/app-error.test.ts lib/actions/to-action-result.test.ts tests/integration/cart-update.integration.test.ts tests/integration/cart-add.integration.test.ts => wszystkie testy zielone

### T5 - Dodaj removeFromCartAction usuwającą pozycję

Delivers: Wywołanie removeFromCartAction usuwa pozycję z koszyka bieżącego gościa lub zalogowanego, także pozycję niedostępną.
Covers: R19, R21, R22, R23, R24, D14
Files: features/cart/schemas.ts, +features/cart/actions/remove-from-cart.action.ts, features/cart/repositories/cart.repository.ts, features/cart/services/cart.service.ts, +tests/integration/cart-remove.integration.test.ts
Blocked-by: T4
TDD: required
Tests: integration
Seam: removeFromCartAction | tests/integration/cart-remove.integration.test.ts
Model: sonnet
DoD:

- removeFromCartAction({ itemId }) usuwa pozycję koszyka bieżącego gościa w jednej transakcji z blokadą wiersza koszyka i zwraca sukces; pozostałe pozycje zostają (R19, D14).
- Pozycja niedostępna (stan 0 albo produkt nieaktywny) też zostaje usunięta (R19).
- itemId niebędący UUID zwraca wynik "validation" bez zapisu (R21).
- itemId nieistniejący, z cudzego koszyka i przy braku koszyka w bieżącym kontekście zwraca błąd "business" "Pozycja nie istnieje w koszyku" z kodem z T4 (R22).
- Udane usunięcie gościa przesuwa Cart.expiresAt i ponownie ustawia cookie \_\_dg_guest_cart na 30 dni od chwili mutacji; zalogowany usuwa ze swojego koszyka, ignorując cookie gościa (R24).
- Udane usunięcie wywołuje revalidatePath("/", "layout"), błąd go nie wywołuje (R23).
  Verify: npx vitest run --project=integration tests/integration/cart-remove.integration.test.ts => wszystkie testy zielone

### T6 - Pokaż koszyk na stronie /cart

Delivers: Gość i zalogowany widzą na /cart swoje pozycje z miniaturą, nazwą z atrybutami, ceną, ilością, wartością, oznaczeniami dostępności i sumą albo komunikat pustego koszyka.
Covers: R1, R2, R3, R4, R5, R6, R7, R8, R11, R12, R25, R26, R30, D1, D3, D11, D12
Files: +app/cart/page.tsx, +app/cart/error.tsx, +features/cart/components/cart-item-row.tsx, +features/cart/components/cart-item-row.test.tsx, +features/cart/format-variant-attributes.ts, +features/cart/format-variant-attributes.test.ts, i18n/pl/cart/cart.json
Blocked-by: T3
TDD: required
Tests: unit
Seam: CartItemRow | features/cart/components/cart-item-row.test.tsx, features/cart/format-variant-attributes.test.ts
UI: layout-spacing, typography, components-states, accessibility, mobile
Model: sonnet
DoD:

- Atrybuty wariantu formatują się jako "Etykieta: wartość" rozdzielone " · " z polskimi etykietami, wartości logiczne jako "Tak"/"Nie", klucze nieobecne w wariancie pominięte (R4, D1).
- Pozycja pokazuje miniaturę głównego zdjęcia albo istniejący placeholder zdjęcia produktu, nazwę jako link do /products/<slug>, atrybuty pod nazwą, cenę jednostkową, ilość, wartość pozycji i przycisk "Usuń" (R3, D11).
- Pozycja niedostępna ma oznaczenie "Niedostępny" i wyszarzoną wartość pozycji; pozycja z ilością ponad stan (stan > 0) pokazuje "Dostępne tylko X szt." (R5, R11, R12).
- /cart renderuje pozycje z getCart w kolejności koszyka, pod listą "Razem: X zł" w formacie kwot sklepu, bez przycisku "Do kasy", z tytułem "Koszyk | DeskGear", dostępna bez logowania (R1, R2, R6, R7, R25, D3).
- Pusty koszyk pokazuje "Twój koszyk jest pusty" z linkiem do /products (R8).
- Nieoczekiwany błąd /cart pokazuje komunikat błędu nieoczekiwanego z przyciskiem "Spróbuj ponownie" wywołującym reset, jak na liście produktów; brak widoku ładowania (R26, D12).
- Teksty strony są po polsku w namespace cart (R30).
  Verify: npx vitest run features/cart/format-variant-attributes.test.ts features/cart/components/cart-item-row.test.tsx => wszystkie testy zielone

### T7 - Zmieniaj ilość pozycji na /cart przyciskami i polem

Delivers: Na /cart klient zmienia ilość pozycji przez "−", "+" i wpisanie wartości, z blokadami według stanu i dostępności oraz toastem błędu.
Covers: R9, R10, R11, R12, R13, R14, R15, R23, D9
Files: +features/cart/components/cart-item-quantity.tsx, features/cart/components/cart-item-row.tsx, features/cart/components/cart-item-row.test.tsx, features/cart/components/add-to-cart-form.tsx, i18n/pl/cart/cart.json
Blocked-by: T1, T4, T6
TDD: required
Tests: unit
Seam: CartItemRow | features/cart/components/cart-item-row.test.tsx
UI: forms, components-states, accessibility
Model: sonnet
DoD:

- "−" i "+" od razu wywołują updateCartItemAction z ilością −1/+1; wartość wpisana w FormNumberInput jest wysyłana na blur i na Enter (R9).
- "−" jest zablokowany przy ilości 1, "+" gdy ilość >= stan; przy ilości ponad stan "+" jest zablokowany, a "−" i wpisanie wartości od 1 do stanu działają (R10, R12).
- Pozycja niedostępna ma zablokowane "−", pole i "+" (R11).
- Pole puste po blur albo Enter wraca do poprzedniej ilości bez wywołania akcji (R13).
- W trakcie akcji "−", pole, "+" i "Usuń" pozycji są zablokowane; udana zmiana nie pokazuje toastu i nie robi aktualizacji optymistycznej (R14, D9).
- Błąd akcji przywraca w polu poprzednią ilość i pokazuje toast z przetłumaczonym komunikatem, obsłużonym według typu błędu jak w formularzu dodawania do koszyka na PDP (R15).
- Obsługa toastu według typu błędu jest wspólna dla pozycji koszyka i features/cart/components/add-to-cart-form.tsx; formularz PDP działa jak w P1, a jego testy features/cart/components/add-to-cart-form.test.tsx przechodzą (R15, Must not change).
  Verify: npx vitest run features/cart/components/cart-item-row.test.tsx features/cart/components/add-to-cart-form.test.tsx => wszystkie testy zielone

### T8 - Usuwaj pozycje z /cart i sprawdź flow PDP do koszyka e2e

Delivers: Klient usuwa pozycję z /cart jednym kliknięciem "Usuń" i widzi toast "Usunięto z koszyka", a gość przechodzi flow PDP -> dodaj do koszyka -> /cart end-to-end.
Covers: R11, R14, R15, R20, R23, R31, D8, D13
Files: features/cart/components/cart-item-row.tsx, features/cart/components/cart-item-quantity.tsx, features/cart/components/cart-item-row.test.tsx, i18n/pl/cart/cart.json, +tests/e2e/cart.spec.ts
Blocked-by: T5, T7
TDD: required
Tests: integration
Seam: CartItemRow | features/cart/components/cart-item-row.test.tsx, tests/e2e/cart.spec.ts
UI: components-states, accessibility
Model: sonnet
DoD:

- "Usuń" od razu wywołuje removeFromCartAction bez potwierdzenia, w trakcie pokazuje stan ładowania, a po sukcesie pojawia się toast "Usunięto z koszyka" (R20, D8).
- W trakcie usuwania "−", pole ilości, "+" i "Usuń" pozycji są zablokowane; błąd usunięcia pokazuje toast z przetłumaczonym komunikatem (R14, R15).
- "Usuń" jest dostępny także przy pozycji niedostępnej (R11).
- Spec Playwright gościa (chromium) przechodzi po kartach /products do PDP z aktywnym "Dodaj do koszyka" i max pola ilości >= 2, dodaje 1 szt., na /cart widzi pozycję, "+" daje ilość 2, "−" ilość 1, "Usuń" kończy na "Twój koszyk jest pusty"; seed bez zmian (R31, D13, R23).
  Verify: npx vitest run features/cart/components/cart-item-row.test.tsx && npx playwright test tests/e2e/cart.spec.ts --project=chromium => wszystkie testy zielone
