Invoke the viber:spec-implementor skill to implement this plan.

# #76 Admin, obrazki produktów: kolejność i usuwanie w formularzu produktu

Spec: docs/\_specs/2026-12-17-10-46-58_admin-product-images/spec.md
Plan: C:/Users/Dell/.claude/plans/modular-doodling-blanket-of-e248428e-b2b5-4e8a-90fa-e0d1f7c088ab.md
Issue: #76

## Order

- Wave 1: T1
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4

## Tasks

### T1 - Siatka miniatur obrazków w formularzu produktu admina

Delivers: Admin widzi w formularzu edycji obrazki produktu jako siatkę miniatur w kolejności zapisu, z etykietą „Główne” na pierwszym, a formularz tworzenia pokazuje pustą siatkę.
Covers: R1, R2, R3, D1
Files: features/products/repositories/product.repository.ts, features/products/schemas.ts, features/admin/components/admin-product-form.tsx, +features/admin/components/admin-product-images-field.tsx, i18n/pl/admin/admin.json, features/admin/components/admin-product-form.test.tsx, app/admin/products/[id]/page.test.tsx, tests/integration/admin-save-product.integration.test.ts
Blocked-by: none
TDD: required
Tests: integration
Seam: AdminProductForm, getProductForAdmin | features/admin/components/admin-product-form.test.tsx, tests/integration/admin-save-product.integration.test.ts
UI: accessibility, forms, layout-spacing, states
Model: sonnet
DoD:

- `getProductForAdmin` zwraca obrazki produktu (id, `path`) w kolejności `position` rosnąco, a produkt bez obrazków ma pustą listę; dowodzi tego test integracyjny na obrazkach zapisanych w teście w innej kolejności niż wstawione.
- `productFormSchema` ma w kształcie wejścia listę `images` z samymi id obrazków, a wartości początkowe edycji niosą obrazki zapisanego produktu w kolejności z `getProductForAdmin`.
- Formularz edycji pokazuje sekcję obrazków z miniaturą każdego obrazka w kolejności zapisu (R1.2), a tylko pierwsza ma etykietę „Główne” (R2).
- Formularz tworzenia pokazuje sekcję obrazków z pustą siatką i bez miniatur (R1.1, R3.1).
- Teksty sekcji obrazków (tytuł, „Główne”, opisy miniatur) pochodzą z kluczy `admin.products.form` w `i18n/pl/admin/admin.json` (no test).
- Fixture `PRODUCT` w `app/admin/products/[id]/page.test.tsx` niesie obrazki zgodnie z nowym typem `AdminProductDetail`, a testy tej strony przechodzą.
  Verify: npx vitest run features/admin/components/admin-product-form.test.tsx tests/integration/admin-save-product.integration.test.ts "app/admin/products/[id]/page.test.tsx" => wszystkie testy zielone, w tym nowe przypadki siatki, „Główne”, pustej siatki przy tworzeniu i kolejności obrazków z `getProductForAdmin`

### T2 - Przesuwanie i usuwanie obrazków w siatce formularza

Delivers: Admin przesuwa obrazki w lewo i w prawo oraz usuwa je w siatce formularza, a etykieta „Główne” idzie za pierwszym obrazkiem; bez „Zapisz” nic nie trafia do bazy.
Covers: R4, R5, R6, D4
Files: features/admin/components/admin-product-images-field.tsx, i18n/pl/admin/admin.json, features/admin/components/admin-product-form.test.tsx
Blocked-by: T1
TDD: required
Tests: unit
Seam: AdminProductForm | features/admin/components/admin-product-form.test.tsx
UI: accessibility, forms, icons, states
Model: sonnet
DoD:

- Każda miniatura ma przyciski „Przesuń w lewo”, „Przesuń w prawo” i „Usuń” z dostępną nazwą wskazującą obrazek (R4).
- „Przesuń w lewo” zamienia obrazek z poprzednim, „Przesuń w prawo” z następnym, a „Główne” jest zawsze na pierwszej miniaturze po zmianie.
- „Usuń” zdejmuje obrazek z siatki; po usunięciu pierwszego „Główne” dostaje nowy pierwszy.
- „Przesuń w lewo” pierwszego obrazka jest wyłączony (R5.1), a „Przesuń w prawo” ostatniego jest wyłączony (R5.2).
- Przesunięcie ani usunięcie nie wywołuje `updateProductAction` ani `createProductAction` (R6.2).
  Verify: npx vitest run features/admin/components/admin-product-form.test.tsx => wszystkie testy zielone, w tym przesuwanie, wyłączone skrajne przyciski, usuwanie i brak wywołania akcji

### T3 - Zapis kolejności i usunięć obrazków z „Zapisz”

Delivers: Po „Zapisz” na edycji produktu obrazki mają w bazie kolejność z formularza, główny jest pierwszy, `alt` według wzoru, a usunięte znikają z bazy, z kart listy i ze strony produktu.
Covers: R6, R7, R8, R9, R10, D1, D2, D3
Files: features/products/repositories/product.repository.ts, features/products/services/product.service.ts, features/admin/actions/update-product.action.ts, features/admin/components/admin-product-form.tsx, features/admin/CLAUDE.md, features/admin/components/admin-product-form.test.tsx, tests/integration/admin-save-product.integration.test.ts, tests/e2e/admin-products.spec.ts
Blocked-by: T2
TDD: required
Tests: integration
Seam: AdminProductForm, updateProductAction, admin product form in browser (/admin/products/[id], seed images) | features/admin/components/admin-product-form.test.tsx, tests/integration/admin-save-product.integration.test.ts, tests/e2e/admin-products.spec.ts
Model: sonnet
DoD:

- „Zapisz” na edycji wysyła do `updateProductAction` listę `images` z id obrazków w kolejności z siatki, bez usuniętych (R6.1).
- `updateProductAction` z listą obrazków w innej kolejności zapisuje `position` 0..n-1 w tej kolejności i `isPrimary = true` tylko pierwszemu, w tej samej transakcji co produkt i warianty (R6.1, R7); test integracyjny zmienia głównego na obrazek, który nie był główny, a ograniczenie jednego głównego na produkt nie przerywa zapisu.
- Po zapisie `alt` każdego obrazka to „{nazwa produktu}, zdjęcie {n}” z n od 1 według nowej pozycji (R8.1), także dla obrazka zapisanego wcześniej z innym `alt`, jak obrazki z seeda (R8.2).
- Obrazek zdjęty z listy znika z tabeli `ProductImage` po zapisie (R10.1), a `getBySlug` go nie zwraca (R10.2).
- Po zapisie nowy pierwszy obrazek jest obrazkiem głównym karty w `findMany` (R9.1) i pierwszym w galerii `getBySlug` (R9.2).
- Zapis edycji z listą obrazków bez zmian zostawia produkt i warianty zapisane jak dotąd, a istniejące testy `updateProductAction` przechodzą.
- E2E w `tests/e2e/admin-products.spec.ts`: admin na produkcie z seeda przesuwa obrazek na pierwsze miejsce, usuwa inny i zapisuje; karta produktu na liście pokazuje nowy obrazek główny, a strona produktu nowy pierwszy obrazek i bez usuniętego.
- `features/admin/CLAUDE.md` w opisie `updateProductAction` podaje zapis obrazków z listy `images` (kolejność, główny, `alt`, usunięcie) (no test).
  Verify: npx vitest run tests/integration/admin-save-product.integration.test.ts features/admin/components/admin-product-form.test.tsx => wszystkie testy zielone, w tym kolejność, `isPrimary` pierwszego, `alt`, usunięcie obrazka i lista obrazków wysłana z formularza

### T4 - Odrzucenie obcych obrazków przy zapisie produktu

Delivers: Zapis produktu z obrazkiem, który nie jest zapisany przy tym produkcie, albo tworzenie z niepustą listą obrazków kończy się błędem walidacji przy polu obrazków i niczym w bazie; nowy produkt zapisuje się bez obrazków.
Covers: R3, R11, R12, D5
Files: features/products/schemas.ts, features/products/repositories/product.repository.ts, features/products/services/product.service.ts, features/admin/actions/create-product.action.ts, features/admin/actions/update-product.action.ts, lib/errors/app-error.ts, i18n/pl/common/errors.json, features/admin/CLAUDE.md, features/products/schemas.test.ts, tests/integration/admin-save-product.integration.test.ts
Blocked-by: T3
TDD: required
Tests: integration
Seam: productFormSchema, updateProductAction, createProductAction | features/products/schemas.test.ts, tests/integration/admin-save-product.integration.test.ts
Model: sonnet
DoD:

- `productFormSchema` odrzuca w liście `images` wartość, która nie jest id obrazka, np. adres URL, błędem przy polu obrazków (R11.3).
- `updateProductAction` z id, którego nie ma w bazie (R11.1), albo z id obrazka innego produktu (R11.2) zwraca błąd walidacji przy polu obrazków z polskim komunikatem z `i18n/pl/common/errors.json`, a produkt, jego warianty i obrazki obu produktów zostają w bazie bez zmian.
- `createProductAction` z niepustą listą obrazków zwraca ten sam błąd walidacji i nie zapisuje produktu (R12).
- `createProductAction` z pustą listą obrazków zapisuje produkt bez wierszy `ProductImage` (R3.2), a jego karta w `findMany` nie ma obrazka głównego i galeria `getBySlug` jest pusta, więc sklep pokazuje zaślepkę (R3.3).
- Zapis przez akcje dalej sprawdza rolę ADMIN: istniejące testy odrzucenia klienta przechodzą.
- `features/admin/CLAUDE.md` w opisach `createProductAction` i `updateProductAction` podaje odrzucenie obrazków spoza produktu i niepustej listy przy tworzeniu (no test).
  Verify: npx vitest run features/products/schemas.test.ts tests/integration/admin-save-product.integration.test.ts => wszystkie testy zielone, w tym odrzucony obcy id, obrazek innego produktu, adres URL i niepusta lista przy tworzeniu, bez zmian w bazie
