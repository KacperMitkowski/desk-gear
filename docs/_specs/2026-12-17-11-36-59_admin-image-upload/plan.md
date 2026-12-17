Invoke the viber:spec-implementor skill to implement this plan.

# #76 Admin, obrazki produktów P2: upload przez UploadThing

Spec: docs/\_specs/2026-12-17-11-36-59_admin-image-upload/spec.md
Plan: C:/Users/Dell/.claude/plans/modular-doodling-blanket-of-e248428e-b2b5-4e8a-90fa-e0d1f7c088ab.md
Issue: #76

## Order

- Wave 1: T1, T2, T9
- Wave 2: T3
- Wave 3: T4
- Wave 4: T5
- Wave 5: T6, T7
- Wave 6: T8

## Tasks

### T1 - Kolumna uploadKey w ProductImage

Delivers: Obrazek produktu w bazie może nieść klucz pliku UploadThing (`uploadKey`), a obrazki z seeda mają go pustego.
Covers: R7, R12, D9
Files: prisma/schema.prisma
Blocked-by: none
TDD: none (shape)
Tests: none
Seam: none
Model: haiku
DoD:

- Model `ProductImage` ma pole `uploadKey` jak w Contracts (model `ProductImage`), a nowa migracja w `prisma/migrations/` (katalog ze znacznikiem czasu, nazwę coder podaje w `FILES:`) dodaje tę kolumnę jako nullable bez zmiany istniejących wierszy.
  Verify: npx prisma validate => The schema at prisma/schema.prisma is valid

### T2 - Pole images wymagane i najwyżej 10 w zapisie produktu

Delivers: Zapis produktu bez pola `images` albo z listą dłuższą niż 10 kończy się błędem walidacji przy obrazkach i niczego nie zmienia w bazie.
Covers: R10, R8, D4, D5
Files: features/products/schemas.ts, features/products/schemas.test.ts, tests/integration/admin-save-product.integration.test.ts
Blocked-by: none
TDD: required
Tests: integration
Seam: productFormSchema, updateProductAction | features/products/schemas.test.ts, tests/integration/admin-save-product.integration.test.ts
Model: sonnet
DoD:

- `productFormSchema` bez `images` daje błąd walidacji przy `images` zamiast pustej listy (R10).
- `productFormSchema` z listą `images` dłuższą niż 10 daje błąd przy `images` z kodem `PRODUCT_IMAGES_INVALID` (R8.4).
- `updateProductAction` wywołane bez `images` dla produktu z zapisanymi obrazkami zwraca błąd walidacji, a produkt i jego obrazki zostają bez zmian (R10); helper `form()` testu integracyjnego podaje `images`, a dotychczasowe testy zapisu przechodzą.
  Verify: npx vitest run features/products/schemas.test.ts tests/integration/admin-save-product.integration.test.ts => wszystkie testy przechodzą

### T3 - Zapis edycji przyjmuje nowy obrazek UploadThing {url, key}

Delivers: Edycja produktu zapisuje nowy obrazek podany jako `{url, key}` z hosta naszej aplikacji UploadThing, a obcy host, niezgodny klucz albo brak tokena odrzuca błędem `PRODUCT_IMAGES_INVALID` bez zmian w bazie.
Covers: R7, R8, D3, D9
Files: features/products/schemas.ts, features/products/schemas.test.ts, +lib/uploadthing/ufs-url.ts, +lib/uploadthing/ufs-url.test.ts, env.ts, env.test.ts, features/products/services/product.service.ts, features/products/repositories/product.repository.ts, features/admin/actions/update-product.action.ts, features/admin/components/admin-product-images-field.tsx, i18n/pl/common/errors.json, features/admin/CLAUDE.md, tests/integration/admin-save-product.integration.test.ts
Blocked-by: T1, T2
TDD: required
Tests: integration
Seam: productFormSchema, updateProductAction | features/products/schemas.test.ts, lib/uploadthing/ufs-url.test.ts, env.test.ts, tests/integration/admin-save-product.integration.test.ts
Model: sonnet
DoD:

- `productFormSchema` przyjmuje element `images` jako uuid albo `{url, key}` wg Contracts (pole `images`); inny kształt to błąd walidacji przy `images.{n}`.
- `env.ts` ma `UPLOADTHING_TOKEN` jak w Contracts (Konfiguracja); walidacja env przechodzi bez niego.
- Sprawdzenie z `lib/uploadthing/ufs-url.ts` przyjmuje url `https://<appId>.ufs.sh/f/<key>` z `appId` z `UPLOADTHING_TOKEN` i kluczem równym `key` (R7), a odrzuca inny host (R8.1), klucz w adresie różny od `key` (R8.2) i brak tokena (R8.3).
- `updateProductAction` z nowym obrazkiem `{url, key}` zapisuje wiersz z `path` = url i `uploadKey` = key na pozycji z listy, z `isPrimary` i `alt` jak w P1 (R7).
- `updateProductAction` z obrazkiem z obcego hosta, z niezgodnym kluczem albo bez `UPLOADTHING_TOKEN` zwraca błąd biznesowy `PRODUCT_IMAGES_INVALID` przy `images`, a produkt, warianty i obrazki zostają bez zmian (R8.1, R8.2, R8.3); id obrazka spoza produktu jest odrzucany jak dotąd.
- Tekst `PRODUCT_IMAGES_INVALID` w `i18n/pl/common/errors.json` obejmuje obcy obrazek, niepoprawny adres, brak konfiguracji i ponad 10 obrazków (no test).
- `AdminProductImagesField` kompiluje się z nowym typem elementu `images` i pokazuje zapisane obrazki jak dotąd (no test).
- `features/admin/CLAUDE.md` i komentarz w `update-product.action.ts` opisują nowy kształt `images` przy edycji (no test).
  Verify: npx vitest run features/products/schemas.test.ts lib/uploadthing/ufs-url.test.ts env.test.ts tests/integration/admin-save-product.integration.test.ts => wszystkie testy przechodzą

### T4 - Tworzenie produktu zapisuje wgrane obrazki

Delivers: Nowy produkt zapisuje się razem z wgranymi obrazkami `{url, key}`, a lista z id istniejącego obrazka jest odrzucana.
Covers: R9, D1
Files: features/products/services/product.service.ts, features/products/repositories/product.repository.ts, features/admin/actions/create-product.action.ts, features/admin/CLAUDE.md, tests/integration/admin-save-product.integration.test.ts
Blocked-by: T3
TDD: required
Tests: integration
Seam: createProductAction | tests/integration/admin-save-product.integration.test.ts
Model: sonnet
DoD:

- `createProductAction` z listą obrazków `{url, key}` tworzy produkt i jego obrazki (`path` = url, `uploadKey` = key, `position`, `isPrimary`, `alt` jak przy edycji) w jednej transakcji (R9.1).
- `createProductAction` z listą zawierającą id istniejącego obrazka zwraca błąd biznesowy `PRODUCT_IMAGES_INVALID` przy `images` i nic nie zapisuje (R9.2); obcy host, niezgodny klucz i brak tokena są odrzucane jak w R8.
- Test „niepusta lista obrazków daje PRODUCT_IMAGES_INVALID” przy tworzeniu opisuje zmienione zachowanie R9.
- `features/admin/CLAUDE.md` i komentarz w `create-product.action.ts` opisują zapis obrazków przy tworzeniu (no test).
  Verify: npx vitest run --project=integration tests/integration/admin-save-product.integration.test.ts => wszystkie testy przechodzą

### T5 - Endpoint /api/uploadthing tylko dla admina

Delivers: Endpoint `/api/uploadthing` przyjmuje plik tylko od zalogowanego admina, a gościa i klienta odrzuca przed wgraniem.
Covers: R3, D6
Files: package.json, package-lock.json, +app/api/uploadthing/route.ts, +lib/uploadthing/file-router.ts, +tests/integration/admin-uploadthing-route.integration.test.ts
Blocked-by: none
TDD: required
Tests: integration
Seam: /api/uploadthing (POST z app/api/uploadthing/route.ts) | tests/integration/admin-uploadthing-route.integration.test.ts
Model: sonnet
DoD:

- Żądanie wgrania bez sesji i z rolą inną niż ADMIN jest odrzucane w middleware routera przed wgraniem, bez opierania się na proxy (R3).
- Żądanie wgrania od admina przechodzi middleware routera (R3).
- Router przyjmuje wiele plików naraz, tylko JPEG, PNG, WebP, do 4 MB na plik, wg Contracts (endpoint) (no test).
- `package.json` i `package-lock.json` mają `uploadthing` i `@uploadthing/react` (no test).
  Verify: npx vitest run --project=integration tests/integration/admin-uploadthing-route.integration.test.ts => wszystkie testy przechodzą

### T6 - Usuwanie z UploadThing plików zdjętych obrazków po zapisie

Delivers: Po udanym zapisie edycji plik w UploadThing obrazka zdjętego z produktu jest usuwany, błąd usunięcia trafia do logu i Sentry bez psucia zapisu, a obrazek z seeda tylko znika z bazy.
Covers: R12, D10
Files: +lib/uploadthing/delete-files.ts, features/products/repositories/product.repository.ts, features/products/services/product.service.ts, features/admin/actions/update-product.action.ts, features/admin/CLAUDE.md, tests/integration/admin-save-product.integration.test.ts
Blocked-by: T1, T5
TDD: required
Tests: integration
Seam: updateProductAction | tests/integration/admin-save-product.integration.test.ts
Model: sonnet
DoD:

- `updateProductAction`, które zdejmuje z produktu obrazek z `uploadKey`, po zapisie woła usunięcie jego pliku przez zamockowane UTApi (R12.1).
- Błąd usunięcia pliku w UTApi trafia do logu i `reportError`, a akcja zwraca sukces i zapis zostaje w bazie (R12.2).
- Obrazek bez `uploadKey` zdjęty z produktu znika z bazy bez wołania UTApi (R12.3); odrzucony zapis nie woła UTApi.
- `features/admin/CLAUDE.md` i komentarz w `update-product.action.ts` opisują sprzątanie plików po zapisie (no test).
  Verify: npx vitest run --project=integration tests/integration/admin-save-product.integration.test.ts => wszystkie testy przechodzą

### T7 - Przycisk „Dodaj zdjęcia” wgrywa obrazki do siatki

Delivers: Admin przy tworzeniu i edycji produktu wybiera wiele plików przyciskiem „Dodaj zdjęcia”, widzi „Wgrywanie…” z wyłączonym „Zapisz”, wgrane obrazki trafiają na koniec siatki, a błąd wgrywania pokazuje komunikat przy polu obrazków.
Covers: R1, R2, R5, R6, R13, D2, D8
Files: +lib/uploadthing/client.ts, features/admin/components/admin-product-images-field.tsx, features/admin/components/admin-product-form.tsx, features/admin/components/admin-product-form.test.tsx, i18n/pl/admin/admin.json, next.config.ts
Blocked-by: T3, T5
TDD: required
Tests: unit
Seam: AdminProductForm | features/admin/components/admin-product-form.test.tsx
UI: accessibility, forms, states
Model: sonnet
DoD:

- Formularz tworzenia i edycji ma przycisk „Dodaj zdjęcia” (`Button` z ukrytym polem pliku z `multiple`), a wybrane pliki idą do zamockowanego `useUploadThing` z `lib/uploadthing/client.ts` (R1.1, R1.2).
- Wgrane obrazki dochodzą na koniec siatki jako `{url, key}` z miniaturą z url, a „Zapisz” wysyła je w tej kolejności; można je przesuwać i usuwać jak zapisane (R2).
- W trakcie wgrywania pole obrazków pokazuje „Wgrywanie…”, a „Zapisz” jest wyłączony do końca wgrywania (R5).
- Błąd sieci, brak `UPLOADTHING_TOKEN` i odrzucenie przez serwer pokazują komunikat przy polu obrazków, a pozostałe pola formularza i siatka zostają bez zmian (R6.1, R6.2, R6.3).
- Teksty pola są po polsku w `i18n/pl/admin/admin.json` (R1).
- `next.config.ts` ma `images.remotePatterns` wg Contracts (Konfiguracja), a obrazki z `public/products/` działają jak dotąd (R13) (no test).
  Verify: npx vitest run --project=unit features/admin/components/admin-product-form.test.tsx => wszystkie testy przechodzą

### T8 - Odrzucenie pliku i błąd zapisu obrazków przy polu obrazków

Delivers: Plik o złym typie, większy niż 4 MB albo ponad limit 10 obrazków jest odrzucany z komunikatem przy polu obrazków bez dodania do siatki, a błąd zapisu `PRODUCT_IMAGES_INVALID` pokazuje komunikat przy sekcji obrazków.
Covers: R4, R11, D4, D5, D6
Files: features/admin/components/admin-product-images-field.tsx, features/admin/components/admin-product-form.tsx, features/admin/components/admin-product-form.test.tsx, i18n/pl/admin/admin.json
Blocked-by: T7
TDD: required
Tests: unit
Seam: AdminProductForm | features/admin/components/admin-product-form.test.tsx
UI: accessibility, forms, states
Model: sonnet
DoD:

- Plik typu innego niż JPEG, PNG, WebP nie trafia do uploadera ani do siatki, a pole obrazków pokazuje komunikat po polsku (R4.1).
- Plik większy niż 4 MB nie trafia do uploadera ani do siatki, a pole pokazuje komunikat po polsku (R4.2).
- Plik, przez który liczba zapisanych i wgranych obrazków w siatce przekroczyłaby 10, nie trafia do uploadera ani do siatki, a pole pokazuje komunikat po polsku (R4.3).
- Wynik zapisu z błędem biznesowym `PRODUCT_IMAGES_INVALID` przy `images` pokazuje tekst tego błędu z `role="alert"` w sekcji obrazków formularza (R11).
  Verify: npx vitest run --project=unit features/admin/components/admin-product-form.test.tsx => wszystkie testy przechodzą

### T9 - Dokumentacja uploadu przez UploadThing

Delivers: Dokumentacja opisuje upload obrazków przez UploadThing: nowy ADR zastępuje ADR-011, Faza 3 oznaczona jako zrobiona, a `.env.example` ma `UPLOADTHING_TOKEN`.
Covers: R14, D7, D11, D12
Files: +docs/adr/20261217113659-uploadthing-product-images.md, ARCHITECTURE.md, .env.example
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:

- `docs/adr/20261217113659-uploadthing-product-images.md` po angielsku w formacie istniejących ADR zastępuje ADR-011 i zapisuje ograniczenie z D7 (R14.1).
- ADR-011 w `ARCHITECTURE.md` ma status „Superseded” z odnośnikiem do nowego ADR (R14.2).
- Upload obrazków przez UI (UploadThing) z Fazy 3 w `ARCHITECTURE.md` (wiersz §16 i lista Fazy 3) jest oznaczony jako zrobiony (R14.3).
- `.env.example` zawiera `UPLOADTHING_TOKEN=` z komentarzem (R14.4).
  Verify: git diff --stat -- ARCHITECTURE.md .env.example => oba pliki na liście zmian
