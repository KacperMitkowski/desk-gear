Invoke the viber:spec-implementor skill to implement this plan.

# Strona listy życzeń `/account/wishlist` z usuwaniem pozycji i linkiem w menu użytkownika

Spec: docs/\_specs/2026-12-16-14-50-58_wishlist-page/spec.md
Plan: C:/Users/Dell/.claude/plans/modular-doodling-blanket-of-e248428e-b2b5-4e8a-90fa-e0d1f7c088ab.md
Issue: #78

## Order

- Wave 1: T1, T5, T7
- Wave 2: T2, T3, T4
- Wave 3: T6

## Tasks

### T1 - Strona /account/wishlist z pozycjami listy życzeń

Delivers: Zalogowany klient otwiera `/account/wishlist` i widzi swoje pozycje listy życzeń (albo pusty stan), a niezalogowany trafia na logowanie.
Covers: R1, R2, R3, R4, R5, R6, R7, D1, D2, D5
Files: features/products/repositories/product.repository.ts, features/wishlist/repositories/wishlist.repository.ts, features/wishlist/services/wishlist.service.ts, +features/wishlist/components/wishlist-list.tsx, +features/wishlist/components/wishlist-empty-state.tsx, +app/account/wishlist/page.tsx, lib/routes.ts, i18n/pl/wishlist/wishlist.json, +tests/integration/account-wishlist.integration.test.ts
Blocked-by: none
TDD: required
Tests: integration
Seam: app/account/wishlist/page.tsx default export | tests/integration/account-wishlist.integration.test.ts
UI: accessibility, app-shell, layout-spacing, states, typography
Model: sonnet
DoD:

- Strona renderuje tylko pozycje zalogowanego użytkownika, bez pozycji innych użytkowników, w kolejności od ostatnio dodanej (R1); odczyt w `getWishlistItems(userId)` przez repozytorium listy życzeń, z warunkiem produktu wyłączonego i ceną „od” wziętymi z `product.repository.ts` zamiast kopii.
- Pozycja produktu dostępnego ma zdjęcie główne, nazwę, cenę „od {cena}” tym samym kluczem i formatem co karta listy produktów, link do strony produktu i przycisk „Usuń” (R2, D1).
- Strona pokazuje wszystkie pozycje naraz, bez stronicowania i limitu, i nie ma przycisku dodania do koszyka (R3).
- Użytkownik bez pozycji widzi „Twoja lista życzeń jest pusta” i link do `/products` (R4).
- R5.1: pozycja produktu wyłączonego (`isActive = false` albo bez wariantów) ma zdjęcie, nazwę, etykietę „Niedostępny” i przycisk „Usuń”, bez ceny i bez linku do strony produktu (D2).
- R5.2: pozycja produktu aktywnego z wariantami bez stanu magazynowego wygląda jak pozycja produktu dostępnego z R2, bez etykiety „Niedostępny” ani innego oznaczenia stanu magazynowego.
- Niezalogowany użytkownik jest przekierowany na `/login?callbackUrl=/account/wishlist`, tak jak na `/account/orders` (R6); `ROUTES.ACCOUNT_WISHLIST` to `/account/wishlist`.
- Strona ma `h1` „Lista życzeń” bez liczby pozycji i tytuł karty „Lista życzeń | DeskGear”, w układzie strony `/account/orders` (R7, D5).
  Verify: npx vitest run tests/integration/account-wishlist.integration.test.ts => wszystkie testy przechodzą

### T2 - Natychmiastowe usuwanie pozycji z widoku listy życzeń

Delivers: Klik „Usuń” na stronie listy życzeń od razu usuwa pozycję z widoku, a błąd ją przywraca z toastem.
Covers: R8, D4
Files: features/wishlist/components/wishlist-list.tsx, +features/wishlist/components/wishlist-list.test.tsx
Blocked-by: T1
TDD: required
Tests: unit
Seam: WishlistList (features/wishlist/components/wishlist-list.tsx) | features/wishlist/components/wishlist-list.test.tsx
UI: accessibility, states
Model: sonnet
DoD:

- R8.1: klik „Usuń” zdejmuje pozycję z widoku przed wynikiem `removeFromWishlistAction`, a przy sukcesie pozycja nie wraca i nie pojawia się toast (D4).
- R8.2: gdy akcja zwróci błąd, pozycja wraca na swoje miejsce i pojawia się toast z komunikatem błędu.
- R8.3: po zniknięciu ostatniej pozycji widok pokazuje pusty stan z R4.
  Verify: npx vitest run features/wishlist/components/wishlist-list.test.tsx => wszystkie testy przechodzą

### T3 - Odświeżanie /account/wishlist po usunięciu z listy życzeń

Delivers: Usunięcie produktu z listy życzeń odświeża stronę `/account/wishlist`.
Covers: R9
Files: features/wishlist/actions/remove-from-wishlist.action.ts, tests/integration/wishlist-remove.integration.test.ts
Blocked-by: none
TDD: required
Tests: integration
Seam: removeFromWishlistAction (features/wishlist/actions/remove-from-wishlist.action.ts) | tests/integration/wishlist-remove.integration.test.ts
Model: sonnet
DoD:

- Udane usunięcie wywołuje odświeżenie ścieżki `/account/wishlist` (R9); akcja dodania zostaje bez zmian.
  Verify: npx vitest run tests/integration/wishlist-remove.integration.test.ts => wszystkie testy przechodzą

### T4 - Link Lista życzeń w menu użytkownika

Delivers: Każdy zalogowany, także admin, widzi w menu użytkownika link „Lista życzeń” do `/account/wishlist` pod „Zamówienia”.
Covers: R10, D3
Files: components/layout/user-menu.tsx, components/layout/user-menu.test.tsx, i18n/pl/common/nav.json
Blocked-by: T1
TDD: none (shape)
Tests: unit
Seam: UserMenu (components/layout/user-menu.tsx) | components/layout/user-menu.test.tsx
UI: app-shell, icons
Model: sonnet
DoD:

- R10.1: menu klienta i admina ma pozycję „Lista życzeń” z `href` `/account/wishlist` bezpośrednio pod „Zamówienia”, a menu admina dalej ma link admina (D3).
  Verify: npx vitest run components/layout/user-menu.test.tsx => wszystkie testy przechodzą

### T5 - Usuń zbędny test przycisku Dodaj do koszyka na PDP

Delivers: Test strony produktu „nie zmienia przycisku „Dodaj do koszyka”: ten sam wariant i stan co bez serca” znika z zestawu testów.
Covers: R11
Files: app/products/[slug]/page.test.tsx
Blocked-by: none
TDD: none (no-runtime)
Tests: unit
Seam: app/products/[slug]/page.tsx default export | app/products/[slug]/page.test.tsx
Model: haiku
DoD:

- Plik testów strony produktu nie zawiera już testu nazwanego w R11, a pozostałe testy przycisku „Dodaj do koszyka” zostają bez zmian.
  Verify: npx vitest run app/products/[slug]/page.test.tsx => wszystkie testy przechodzą, wśród nich nie ma testu z R11

### T6 - Testy E2E przebiegów listy życzeń

Delivers: Przebiegi listy życzeń z R12 są sprawdzane w przeglądarce.
Covers: R12
Files: +tests/e2e/wishlist.spec.ts
Blocked-by: T1, T2
TDD: none (no-runtime)
Tests: integration
Seam: przebiegi w przeglądarce (karta listy produktów, /account/wishlist, /login) | tests/e2e/wishlist.spec.ts
Model: haiku
DoD:

- R12.1: zalogowany klient klika serce na karcie listy produktów, widzi produkt na `/account/wishlist`, klika „Usuń”, produkt znika, a serce na stronie tego produktu jest puste; spec loguje się własnym kodem.
- R12.2: niezalogowany klika serce na karcie listy produktów i ląduje na `/login` z parametrem `callbackUrl`.
  Verify: npx playwright test tests/e2e/wishlist.spec.ts => oba przebiegi przechodzą

### T7 - Dokumentacja listy życzeń w ARCHITECTURE.md i zasady modułu

Delivers: Dokumentacja architektury opisuje `WishlistItem` i listę życzeń jako zrobioną, a moduł listy życzeń ma własny dokument zasad.
Covers: R13, R14
Files: ARCHITECTURE.md, +features/wishlist/CLAUDE.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:

- R13.1: listing modeli danych w ARCHITECTURE.md zawiera model `WishlistItem`.
- R13.2: diagram ER w ARCHITECTURE.md zawiera model `WishlistItem`.
- R13.3: w §16 Faza 3 pozycja Wishlist jest oznaczona jako zrobiona.
- R13.4: na liście zadań w dalszej części dokumentu pozycja Wishlist jest oznaczona jako zrobiona.
- R14.1: features/wishlist/CLAUDE.md opisuje, że powtórne dodanie i usunięcie nieobecnego produktu kończą się sukcesem.
- R14.2: dokument opisuje błąd „Ten produkt jest niedostępny” przy dodaniu produktu wyłączonego lub nieistniejącego.
- R14.3: dokument opisuje, że usunięcie działa zawsze.
- R14.4: dokument opisuje, że serce gościa prowadzi na logowanie bez automatycznego dodania.
  Verify: npx prettier --check ARCHITECTURE.md features/wishlist/CLAUDE.md => brak błędów formatowania
