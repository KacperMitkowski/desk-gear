Invoke the viber:spec-implementor skill to implement this plan.

# Koszyk P1 - dodawanie do koszyka z PDP i licznik w headerze

Spec: docs/\_specs/2026-12-03-10-30-23_guest-cart/spec.md
Plan: C:/Users/Dell/.claude/plans/floating-roaming-gray-of-80d5d184-6a90-45b8-9d78-1b80165d4c71.md
Issue: #29

## Order

- Wave 1: T1, T2
- Wave 2: T3, T4
- Wave 3: T5

## Tasks

### T1 - Błędy koszyka z polskim tekstem i parametrami w wyniku akcji

Delivers: Błąd biznesowy akcji bez pola niesie parametry, a kody błędów koszyka (brak stocku, produkt niedostępny) mają polskie teksty z R12 i R14.
Covers: R15, D7
Files: lib/actions/action-result.ts, lib/actions/to-action-result.ts, lib/actions/to-action-result.test.ts, lib/errors/app-error.ts, lib/errors/app-error.test.ts, i18n/pl/common/errors.json
Blocked-by: none
TDD: required
Tests: unit
Seam: toActionResult, AppErrors | lib/actions/to-action-result.test.ts, lib/errors/app-error.test.ts
Model: sonnet
DoD:

- toActionResult dla AppError bez field (np. AppErrors.insufficientStock(5, 3)) zwraca błąd typu "business" z message `errors.INSUFFICIENT_STOCK` i parametrami błędu w nowym opcjonalnym polu params ApiErrorResponse; fieldErrors zostaje undefined.
- Nowy kod AppErrorCode dla niedostępnego produktu i fabryka w AppErrors dają AppError tego kodu; toActionResult mapuje go na typ "business".
- Tłumaczenie `errors.INSUFFICIENT_STOCK` z parametrami AppErrors.insufficientStock(5, 3) daje "Dostępnych jest tylko 5 szt., w koszyku masz już 3", a tłumaczenie klucza nowego kodu daje "Produkt jest niedostępny" (oba klucze w i18n/pl/common/errors.json).
  Verify: npx vitest run --project=unit lib/actions/to-action-result.test.ts lib/errors/app-error.test.ts => wszystkie testy zielone

### T2 - Odczyt koszyka gościa i zalogowanego z itemCount

Delivers: Komponent serwerowy odczytuje koszyk bieżącego użytkownika (po userId albo cookie gościa) z itemCount równym sumie sztuk dostępnych pozycji, bez zapisu do bazy.
Covers: R1, R2, R5, R7, R8, R9, D1, D2, D4, D5
Files: +features/cart/types.ts, +features/cart/context.ts, +lib/cart/guest-cookie.ts, +features/cart/repositories/cart.repository.ts, +features/cart/services/cart.service.ts, +tests/integration/cart-add.integration.test.ts
Blocked-by: none
TDD: required
Tests: integration
Seam: getCart(ctx) z kontekstem z features/cart/context.ts | tests/integration/cart-add.integration.test.ts
Model: sonnet
DoD:

- Gość z cookie `__dg_guest_cart` wskazującym koszyk z pozycjami 2x A i 1x B dostaje z getCart itemCount 3 (R8); kontekst powstaje z auth() i cookies() (R1), oba mockowane w teście jak w tests/integration/password-reset-request.integration.test.ts.
- Pozycja z wariantem o stanie 0 i pozycja z wariantem produktu nieaktywnego nie wliczają się do itemCount (R9).
- Cookie wskazujące nieistniejący koszyk i brak cookie dają pusty koszyk z itemCount 0, a żaden wiersz Cart nie powstaje (R5, R7).
- Zalogowany użytkownik z koszykiem po userId i jednocześnie cookie gościa wskazującym inny koszyk dostaje swój koszyk po userId (R2).
- getCart nie zmienia żadnego wiersza Cart ani CartItem (updatedAt, expiresAt bez zmian) (R7); repozytorium mapuje ceny przez toMoney.
  Verify: npx vitest run --project=integration tests/integration/cart-add.integration.test.ts => wszystkie testy zielone

### T3 - Ikona koszyka w headerze z linkiem /cart i badge

Delivers: Ikona koszyka w headerze prowadzi do /cart, pokazuje liczbę sztuk w koszyku (ukrytą przy 0, "99+" powyżej 99) i ma aria-label z liczbą.
Covers: R7, R15, R21, R22, R23, D12
Files: lib/routes.ts, i18n/pl/common/layout.json, components/layout/header-cart.tsx, +components/layout/header-cart.test.tsx, components/layout/site-header.tsx
Blocked-by: T2
TDD: required
Tests: unit
Seam: HeaderCart | components/layout/header-cart.test.tsx
UI: accessibility, components-states
Model: sonnet
DoD:

- Link koszyka ma href "/cart" z nowej stałej ROUTES.CART (R21).
- Badge przy itemCount 0 nie jest renderowany, przy 3 pokazuje "3", przy 100 pokazuje "99+" (R22).
- Link ma aria-label "Koszyk, liczba produktów: N" z liczbą z itemCount, przez tłumaczenie z parametrem z i18n/pl/common/layout.json (R23, R15).
- Na /login i /register ikona koszyka nadal nie jest renderowana (Must not change).
- SiteHeader buduje kontekst koszyka i przekazuje itemCount z getCart do HeaderCart w komponencie serwerowym (R7, R22).
  Verify: npx vitest run --project=unit components/layout/header-cart.test.tsx => wszystkie testy zielone

### T4 - Akcja addToCartAction z cookie gościa i regułą stocku

Delivers: Wywołanie addToCartAction dodaje wariant do koszyka gościa albo zalogowanego, tworząc koszyk i cookie gościa leniwie, albo zwraca błąd walidacji, stocku lub niedostępnego produktu bez zmiany koszyka.
Covers: R2, R3, R4, R5, R6, R10, R11, R12, R13, R14, R19, D2, D3, D6, D7, D9, D13, D14, D16
Files: +features/cart/schemas.ts, features/cart/types.ts, features/cart/context.ts, lib/cart/guest-cookie.ts, features/cart/repositories/cart.repository.ts, features/cart/services/cart.service.ts, +features/cart/actions/add-to-cart.action.ts, tests/integration/cart-add.integration.test.ts, ARCHITECTURE.md
Blocked-by: T1, T2
TDD: required
Tests: integration
Seam: addToCartAction | tests/integration/cart-add.integration.test.ts
Model: sonnet
DoD:

- Gość bez cookie dodaje wariant 2 szt.: wynik success, w bazie powstaje koszyk gościa z guestToken równym UUID ustawionego cookie `__dg_guest_cart` o atrybutach z Contracts (secure tylko przy NODE_ENV "production"), a getCart dla tego cookie daje itemCount 2 (R3, D13); next/headers cookies() i revalidatePath mockowane w teście.
- Kolejne dodanie tego samego wariantu przez gościa zwiększa ilość istniejącej pozycji (jedna pozycja na wariant) i ustawia ponownie cookie z maxAge 30 dni oraz Cart.expiresAt na 30 dni od mutacji (R13, R4).
- Gość z cookie wskazującym nieistniejący koszyk po dodaniu ma nowy koszyk gościa z pozycją (R5).
- Zalogowany użytkownik bez koszyka po pierwszym dodaniu ma koszyk po userId z pozycją; cookie gościa obecne w żądaniu nie zostaje użyte ani zmienione, a koszyk gościa bez zmian (R6, R2).
- Dodanie, przy którym ilość w koszyku + dodawana > stan wariantu, zwraca błąd "business" `errors.INSUFFICIENT_STOCK` z parametrami X = stan i Y = ilość w koszyku, a koszyk zostaje bez zmian; wariant ze stanem 0 nie zostaje dodany (R12, D6).
- Nieistniejący wariant i wariant produktu nieaktywnego dają ten sam błąd "business" z kodem niedostępnego produktu z T1, koszyk bez zmian (R14).
- variantId niebędący UUID oraz quantity 0, -1 i 1.5 dają wynik typu "validation" bez zapisu do bazy (R11).
- Akcja w features/cart/actions/add-to-cart.action.ts wykonuje kolejno kontekst, walidację Zod, serwis (mutacja w transakcji Prisma), revalidatePath, w toActionResult (R10, D14, D16).
- Po udanym dodaniu akcja wywołuje revalidatePath("/", "layout"), więc badge w headerze bieżącej strony renderuje się na nowo (sprawdzane na mockowanym revalidatePath) (R19).
- ARCHITECTURE.md §8.3 lista cookie podaje flagę secure tylko na produkcji dla `__dg_guest_cart`.
  Verify: npx vitest run --project=integration tests/integration/cart-add.integration.test.ts => wszystkie testy zielone

### T5 - PDP: dodawanie do koszyka z polem ilości i toastami

Delivers: Na stronie produktu klient wybiera ilość, klika "Dodaj do koszyka" i widzi toast sukcesu z linkiem do /cart albo toast z treścią błędu.
Covers: R15, R16, R17, R18, R19, R20, D8, D10, D11, D15
Files: +features/cart/components/add-to-cart-form.tsx, +features/cart/components/add-to-cart-form.test.tsx, +i18n/pl/cart/cart.json, i18n/messages.ts, app/products/[slug]/page.tsx, app/products/[slug]/page.test.tsx
Blocked-by: T1, T3, T4
TDD: required
Tests: unit
Seam: AddToCartForm, ProductPage | features/cart/components/add-to-cart-form.test.tsx, app/products/[slug]/page.test.tsx
UI: forms, components-states, accessibility
Model: sonnet
DoD:

- Kliknięcie "Dodaj do koszyka" wywołuje addToCartAction z variantId wariantu startowego i ilością z pola (R16); strona produktu przekazuje formularzowi id i stan wariantu startowego.
- Pole ilości FormNumberInput w FormProvider ma domyślnie 1 i przyjmuje liczbę całkowitą od 1 do stanu wariantu; wartość spoza zakresu nie wywołuje akcji (R17).
- Przy stanie 0 pole ilości i przycisk są zablokowane; istniejący test "Dodaj do koszyka wyłączony przy stanie 0" w app/products/[slug]/page.test.tsx przechodzi (R18, Must not change).
- Po wyniku success pojawia się toast "Dodano do koszyka" z linkiem "Przejdź do koszyka" do ROUTES.CART, a strona się nie zmienia (R19).
- Po wyniku error toast błędu pokazuje komunikat przetłumaczony z parametrami błędu, z rozróżnieniem po typie błędu jak w formularzu logowania (np. "Dostępnych jest tylko 5 szt., w koszyku masz już 3", "Produkt jest niedostępny") (R20, R15).
- Teksty formularza pochodzą z nowego namespace `cart` (i18n/pl/cart/cart.json) zarejestrowanego w i18n/messages.ts (D15, R15).
  Verify: npx vitest run --project=unit features/cart/components/add-to-cart-form.test.tsx app/products/[slug]/page.test.tsx => wszystkie testy zielone
