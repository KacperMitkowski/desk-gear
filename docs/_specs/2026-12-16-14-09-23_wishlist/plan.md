Invoke the viber:spec-implementor skill to implement this plan.

# Lista życzeń klienta: serce na PLP i PDP

Spec: docs/\_specs/2026-12-16-14-09-23_wishlist/spec.md
Plan: C:/Users/Dell/.claude/plans/modular-doodling-blanket-of-e248428e-b2b5-4e8a-90fa-e0d1f7c088ab.md
Issue: #78

## Order

- Wave 1: T1
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4
- Wave 5: T5, T6

## Tasks

### T1 - Model WishlistItem z migracją add_wishlist i kaskadą

Delivers: Baza przechowuje wpisy listy życzeń, które znikają razem z użytkownikiem albo produktem.
Covers: D1, R11
Files: prisma/schema.prisma, +tests/integration/wishlist-cascade.integration.test.ts
Blocked-by: none
TDD: none (shape)
Tests: integration
Seam: prisma.user.delete, prisma.product.delete | tests/integration/wishlist-cascade.integration.test.ts
Model: haiku
DoD:

- `prisma/schema.prisma` ma model `WishlistItem` zgodny z Contracts oraz relacje zwrotne w `User` i `Product` (D1) (no test).
- Migracja `add_wishlist` wygenerowana przez Prisma leży w nowym katalogu pod `prisma/migrations/`; coder podaje jej ścieżkę w `FILES:` (no test).
- R11.1: usunięcie użytkownika usuwa jego wpisy `WishlistItem`, a wpisy innych użytkowników zostają.
- R11.2: usunięcie produktu usuwa wpisy `WishlistItem` tego produktu, a wpisy innych produktów zostają.
  Verify: npx vitest run tests/integration/wishlist-cascade.integration.test.ts => wszystkie testy przechodzą

### T2 - Akcja dodania produktu do listy życzeń

Delivers: Zalogowany klient lub admin dodaje dostępny produkt do listy życzeń, a niedostępnego nie może dodać.
Covers: R2, R5, R7, R10, D2
Files: +features/wishlist/schemas.ts, +features/wishlist/repositories/wishlist.repository.ts, +features/wishlist/services/wishlist.service.ts, +features/wishlist/actions/add-to-wishlist.action.ts, features/products/repositories/product.repository.ts, lib/errors/app-error.ts, i18n/pl/common/errors.json, +tests/integration/wishlist-add.integration.test.ts
Blocked-by: T1
TDD: required
Tests: integration
Seam: add-to-wishlist action, wishlist service read of wishlisted product ids | tests/integration/wishlist-add.integration.test.ts
Model: sonnet
DoD:

- Akcja dodania wywołana z sesją klienta dla dostępnego produktu kończy się sukcesem bez komunikatu i zostawia w bazie jeden wpis tego klienta i produktu (R2).
- Powtórzone dodanie tego samego produktu kończy się sukcesem, a w bazie nadal jest dokładnie jeden wpis (R5, D2).
- Dodanie niedostępnego produktu kończy się błędem z komunikatem „Ten produkt jest niedostępny” i nie tworzy wpisu: R7.1 produkt z `isActive = false`, R7.2 produkt bez wariantów, R7.3 nieistniejący `productId` (R7).
- Kod błędu koszyka `PRODUCT_UNAVAILABLE` i jego tekst zostają bez zmian; nowy kod błędu listy życzeń ma tekst z R7 w `i18n/pl/common/errors.json` (no test).
- Akcja dodania wywołana z sesją użytkownika z rolą ADMIN kończy się sukcesem i tworzy wpis (R10).
- Odczyt serwisu dla użytkownika i listy id produktów zwraca dokładnie te id, które są na jego liście życzeń w bazie, bez wpisów innych użytkowników (R5).
  Verify: npx vitest run tests/integration/wishlist-add.integration.test.ts => wszystkie testy przechodzą

### T3 - Akcja usunięcia produktu z listy życzeń

Delivers: Zalogowany klient usuwa produkt ze swojej listy życzeń, także produkt nieobecny, wyłączony lub nieistniejący.
Covers: R2, R6, R8, D2
Files: features/wishlist/schemas.ts, features/wishlist/repositories/wishlist.repository.ts, features/wishlist/services/wishlist.service.ts, +features/wishlist/actions/remove-from-wishlist.action.ts, +tests/integration/wishlist-remove.integration.test.ts
Blocked-by: T2
TDD: required
Tests: integration
Seam: remove-from-wishlist action | tests/integration/wishlist-remove.integration.test.ts
Model: sonnet
DoD:

- Akcja usunięcia wywołana z sesją klienta dla produktu z jego listy kończy się sukcesem i usuwa tylko jego wpis tego produktu (R2).
- Usunięcie produktu, którego nie ma na liście klienta, kończy się sukcesem (R6, D2).
- R8.1: usunięcie z listy produktu z `isActive = false` kończy się sukcesem i usuwa wpis.
- R8.2: usunięcie nieistniejącego `productId` kończy się sukcesem.
  Verify: npx vitest run tests/integration/wishlist-remove.integration.test.ts => wszystkie testy przechodzą

### T4 - Komponent serca listy życzeń

Delivers: Serce pokazuje stan produktu na liście życzeń, przełącza go od razu, cofa przy błędzie z toastem, a gościa wysyła na logowanie.
Covers: R1, R2, R3, R4, R7, R9, D3, D4
Files: +features/wishlist/components/wishlist-heart.tsx, +features/wishlist/components/wishlist-heart.test.tsx, +i18n/pl/wishlist/wishlist.json, i18n/messages.ts
Blocked-by: T2, T3
TDD: required
Tests: unit
Seam: WishlistHeart | features/wishlist/components/wishlist-heart.test.tsx
UI: accessibility, icons, states
Model: sonnet
DoD:

- Serce (ikona `Heart`) jest puste z `aria-label` „Dodaj do listy życzeń”, gdy produktu nie ma na liście, i wypełnione z `aria-label` „Usuń z listy życzeń”, gdy jest (R1, R4).
- Kliknięcie przez zalogowanego zmienia stan i `aria-label` serca, zanim akcja się zakończy, wywołuje akcję dodania dla pustego i usunięcia dla wypełnionego serca, a przy sukcesie nie pokazuje toastu (R2, D3).
- Gdy akcja zwraca błąd, serce wraca do poprzedniego stanu i pojawia się toast z komunikatem błędu (R3).
- Gdy akcja dodania zwraca błąd „Ten produkt jest niedostępny”, toast pokazuje ten komunikat, a serce wraca do pustego (R7).
- Kliknięcie przez niezalogowanego przenosi na `/login?callbackUrl=` z bieżącą ścieżką i parametrami i nie wywołuje żadnej akcji (R9, D4).
  Verify: npx vitest run features/wishlist/components/wishlist-heart.test.tsx => wszystkie testy przechodzą

### T5 - Serce na karcie produktu na liście produktów

Delivers: Na liście produktów każda karta ma serce w prawym górnym rogu obrazka, a karta dalej prowadzi do strony produktu.
Covers: R1, R4, R9
Files: components/shared/product-card.tsx, components/shared/product-card.test.tsx, app/products/(list)/page.tsx, +app/products/(list)/page.test.tsx
Blocked-by: T2, T4
TDD: required
Tests: unit
Seam: ProductCard, ProductsPage | components/shared/product-card.test.tsx, app/products/(list)/page.test.tsx
UI: cards, icons, accessibility
Model: sonnet
DoD:

- R1.1: karta renderuje serce w prawym górnym rogu obrazka jako element obok linku karty, nie w nim, z `aria-label` według stanu (R4), więc kliknięcie serca nie otwiera strony produktu.
- Link karty nadal obejmuje całą kartę i prowadzi do `/products/<slug>` (Must not change).
- Serce na karcie jest wypełnione dla produktu z listy życzeń, a puste dla pozostałych (R1.1).
- R9.1: serce karty niezalogowanego dostaje stan gościa, więc jego kliknięcie przenosi na logowanie z `callbackUrl`.
- Strona listy produktów z mockowaną sesją klienta i mockowanym serwisem listy życzeń renderuje wypełnione serce tylko na kartach produktów z jego listy, a puste na pozostałych (R1.1).
- Strona listy produktów bez sesji renderuje serce w stanie gościa na każdej karcie i nie czyta listy życzeń (R9.1).
  Verify: npx vitest run components/shared/product-card.test.tsx app/products/(list)/page.test.tsx => wszystkie testy przechodzą

### T6 - Serce na stronie produktu obok Dodaj do koszyka

Delivers: Na stronie produktu obok przycisku „Dodaj do koszyka” jest serce ze stanem produktu na liście życzeń.
Covers: R1, R9
Files: features/products/repositories/product.repository.ts, features/products/repositories/product.repository.find-by-slug.test.ts, features/products/services/product.service.get-by-slug.test.ts, app/products/[slug]/page.tsx, app/products/[slug]/page.test.tsx
Blocked-by: T2, T4
TDD: none (shape)
Tests: unit
Seam: findBySlug, ProductPage | features/products/repositories/product.repository.find-by-slug.test.ts, features/products/services/product.service.get-by-slug.test.ts, app/products/[slug]/page.test.tsx
UI: layout-spacing, icons
Model: sonnet
DoD:

- `findBySlug` zwraca w `ProductDetail` także `id` produktu (R1.2).
- R1.2: strona produktu zalogowanego klienta renderuje serce obok przycisku „Dodaj do koszyka”, wypełnione, gdy produkt jest na jego liście życzeń, a puste, gdy nie jest.
- R9.2: strona produktu niezalogowanego renderuje serce w stanie gościa, więc jego kliknięcie przenosi na logowanie z `callbackUrl`.
- Przycisk „Dodaj do koszyka” renderuje się z tym samym wariantem i stanem co dotąd (Must not change).
  Verify: npx vitest run features/products/repositories/product.repository.find-by-slug.test.ts features/products/services/product.service.get-by-slug.test.ts app/products/[slug]/page.test.tsx => wszystkie testy przechodzą
