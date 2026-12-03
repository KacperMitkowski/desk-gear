Invoke the viber:spec-implementor skill to implement this plan.

# Koszyk P3: scalanie koszyka gościa po logowaniu

Spec: docs/\_specs/2026-12-03-12-06-20_cart-merge-login/spec.md
Plan: C:/Users/Dell/.claude/plans/floating-roaming-gray-of-80d5d184-6a90-45b8-9d78-1b80165d4c71.md
Issue: #29

## Order

- Wave 1: T1, T5
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4

## Tasks

### T1 - Przejmij koszyk gościa przy logowaniu użytkownika bez koszyka

Delivers: Gość z pozycjami w koszyku loguje się na konto bez koszyka i widzi swoje pozycje w koszyku użytkownika (badge i /cart), a cookie gościa znika.
Covers: R1, R2, R3, R4, R8, R9, R11, R12, D1, D2, D3, D6, D7, D11
Files: features/auth/actions.ts, +features/auth/services/get-user-id-by-email.service.ts, features/cart/services/cart.service.ts, features/cart/repositories/cart.repository.ts, lib/cart/guest-cookie.ts, features/cart/CLAUDE.md, tests/integration/auth-login.integration.test.ts, +tests/integration/cart-merge.integration.test.ts
Blocked-by: none
TDD: required
Tests: integration
Seam: loginAction (features/auth/actions.ts) | tests/integration/cart-merge.integration.test.ts, tests/integration/auth-login.integration.test.ts
Hard: przejęcie koszyka gościa w jednej transakcji z blokadą, wyścig z równoległym utworzeniem koszyka użytkownika (użytkownik ma dokładnie jeden koszyk)
Model: opus
DoD:

- Gość z cookie `__dg_guest_cart` i 2 pozycjami, użytkownik bez koszyka: `loginAction` z poprawnymi danymi zwraca sukces z tym samym `redirectTo` co dziś, a po jego powrocie koszyk gościa należy do użytkownika z tymi samymi pozycjami, bez tokenu gościa i z `expiresAt` = null (R1, R4, D1, D3).
- Przy przejęciu ilość pozycji dostępnej większa niż stan jest przycięta do stanu, a pozycja niedostępna zostaje z ilością gościa (R4).
- E-mail w formularzu w innej wielkości liter niż konto: koszyk gościa trafia do tego konta (R3, D2).
- Koszyk gościa z `expiresAt` w przeszłości jest przejmowany tak samo jak ważny (R8, D6).
- Po udanym scaleniu cookie `__dg_guest_cart` jest skasowane nowym `clearGuestCartCookie()` z `lib/cart/guest-cookie.ts` (R9, D7).
- `cartService.getCart` w kontekście użytkownika po logowaniu zwraca scalone pozycje i ich `itemCount`, a wynik logowania nie niesie komunikatu o scaleniu (R11).
- Logowanie bez cookie gościa nie zmienia żadnego koszyka ani cookie i zwraca wynik jak dziś; `tests/integration/auth-login.integration.test.ts` przechodzi (z mockiem `next/headers` bez cookie, jeśli akcja go potrzebuje) (R2).
- Błędne dane logowania dają `INVALID_CREDENTIALS`, a błąd walidacji formularza błąd walidacji jak dziś; w obu przypadkach koszyk gościa i cookie zostają bez zmian (R12).
- `features/cart/CLAUDE.md` mówi, że scalanie woła `loginAction` i tam kasowane jest cookie gościa.
  Verify: npx vitest run --project=integration tests/integration/cart-merge.integration.test.ts tests/integration/auth-login.integration.test.ts => oba pliki zielone

### T2 - Scalaj koszyk gościa z istniejącym koszykiem użytkownika

Delivers: Gość loguje się na konto, które ma już koszyk, i widzi w nim pozycje z obu koszyków z ilościami wg reguły sumy, a koszyk gościa znika.
Covers: R5, R6, R7, D4, D5
Files: features/cart/services/cart.service.ts, features/cart/repositories/cart.repository.ts, tests/integration/cart-merge.integration.test.ts
Blocked-by: T1
TDD: required
Tests: integration
Seam: loginAction (features/auth/actions.ts) | tests/integration/cart-merge.integration.test.ts
Hard: scalanie dwóch koszyków w jednej transakcji z blokadą wiersza koszyka użytkownika, wyścig z równoległymi mutacjami koszyka
Model: opus
DoD:

- Ten sam wariant w obu koszykach: po `loginAction` ilość w koszyku użytkownika = suma obu przycięta do stanu (R5, D4).
- Wariant tylko w koszyku gościa: wstawiony do koszyka użytkownika z ilością gościa przyciętą do stanu (R5).
- Po scaleniu koszyk gościa i jego pozycje nie istnieją w bazie (R5).
- Wariant niedostępny (stan 0 albo produkt nieaktywny): ilości zsumowane bez przycinania, a `getCart` użytkownika zwraca pozycję jako niedostępną (R6, D5).
- Błąd rzucony w trakcie scalania (po zapisie pierwszej pozycji) zostawia koszyk gościa i koszyk użytkownika bez zmian (R7).
  Verify: npx vitest run --project=integration tests/integration/cart-merge.integration.test.ts => plik zielony

### T3 - Kasuj cookie gościa wskazujące nieistniejący koszyk

Delivers: Logowanie z cookie gościa, za którym nie stoi żaden koszyk, kasuje to cookie i nie zmienia koszyka użytkownika.
Covers: R9, D7
Files: features/cart/services/cart.service.ts, features/cart/types.ts, features/auth/actions.ts, tests/integration/cart-merge.integration.test.ts
Blocked-by: T1
TDD: required
Tests: integration
Seam: loginAction (features/auth/actions.ts) | tests/integration/cart-merge.integration.test.ts
Model: sonnet
DoD:

- Cookie `__dg_guest_cart` z tokenem bez koszyka w bazie: po `loginAction` cookie jest skasowane, koszyk użytkownika (istniejący albo jego brak) bez zmian, a logowanie zwraca sukces z tym samym `redirectTo` (R9, D7).
  Verify: npx vitest run --project=integration tests/integration/cart-merge.integration.test.ts => plik zielony

### T4 - Nie blokuj logowania przy błędzie scalania koszyka

Delivers: Gdy scalanie koszyka się nie uda, użytkownik i tak zostaje zalogowany i przekierowany, a cookie gościa zostaje na kolejną próbę.
Covers: R10, R3, D8, D12
Files: features/auth/actions.ts, features/auth/services/get-user-id-by-email.service.ts, tests/integration/cart-merge.integration.test.ts
Blocked-by: T1
TDD: required
Tests: integration
Seam: loginAction (features/auth/actions.ts) | tests/integration/cart-merge.integration.test.ts
Model: sonnet
DoD:

- Błąd rzucony przez `cartService.mergeGuestIntoUser`: `loginAction` zwraca sukces z tym samym `redirectTo` co bez błędu, `console.error` dostaje `[cart-merge] Nie udało się scalić koszyka gościa` wraz z błędem, a cookie gościa i oba koszyki zostają (R10, D8).
- Błąd pobrania id użytkownika po e-mailu: ten sam wynik, log i zachowane cookie (R10).
- Udane logowanie, a brak konta o e-mailu z formularza: ten sam wynik, log i zachowane cookie (R3, R10, D12).
  Verify: npx vitest run --project=integration tests/integration/cart-merge.integration.test.ts => plik zielony

### T5 - Opisz scalanie koszyka w dokumencie architektury

Delivers: Dokument architektury opisuje scalanie koszyka gościa przy logowaniu tak, jak działa po tej zmianie.
Covers: R13, D10
Files: ARCHITECTURE.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:

- `ARCHITECTURE.md` §7.7, §8.4, E8.9 i konsekwencja ADR-001 opisują scalanie wg R13, bez reguły max i bez scalania w callbacku `signIn`.
  Verify: rg -n "signIn callback|max" ARCHITECTURE.md => żadne trafienie nie opisuje scalania koszyka
