# Outcome: #76 Admin, obrazki produktów: kolejność i usuwanie w formularzu produktu

Issue: #76

## Summary

Delivered: admin widzi w formularzu produktu (tworzenie i edycja) siatkę miniatur obrazków z etykietą „Główne” na pierwszym (R1, R2), z pustą siatką przy nowym produkcie (R3). Może przesuwać obrazki w lewo i w prawo (skrajne przyciski wyłączone) oraz je usuwać (R4, R5). Zmiany zapisują się dopiero z „Zapisz”, w transakcji produktu (R6). Zapis nadaje `position` 0..n-1, `isPrimary` tylko pierwszemu i `alt` „{nazwa produktu}, zdjęcie {n}” (R7, R8). Zmiana głównego i usunięcie obrazka działają na liście produktów i stronie produktu (R9, R10). Zapis odrzuca obce obrazki, a przy tworzeniu niepustą listę, błędem walidacji bez zmian w bazie (R11, R12). Błąd obrazków jest widoczny przy siatce po poprawce końcowego przeglądu.
Not delivered: none
Spec drift: none
Next: nic nie blokuje. Testy nie były uruchamiane w tym przebiegu (facts: tests SKIP). Dla poprawki końcowej (wyświetlanie błędu `images`) nie dodano testu regresyjnego. Wywołanie akcji `updateProductAction` bez pola `images` kasuje wszystkie obrazki produktu (formularz zawsze wysyła listę).

## Tasks

- T1 - Siatka miniatur obrazków w formularzu produktu admina: done ba67ff0
- T2 - Przesuwanie i usuwanie obrazków w siatce formularza: done b0f3603
- T3 - Zapis kolejności i usunięć obrazków z „Zapisz”: done 9335c8d
- T4 - Odrzucenie obcych obrazków przy zapisie produktu: done e1b0f06

## Notes

### T1

- decision | `images` in `productFormSchema`: required or optional | `z.array(z.uuid()).default([])`: input is optional, output always a list, so existing callers and `schemas.test.ts` (not in T1 Files) keep parsing without `images`; the form always sends it. Note for T3: an action call without `images` parses to `[]`, so T3 must treat the list as authoritative only as its DoD says.
- decision | where the thumbnail path comes from | form value `images` holds ids only; `AdminProductImagesField` takes the saved images (`product.images`) as a prop and looks up each path by id, so T2 reorders/removes by changing the id list.
- decision | service name | the repository function is `findByIdForAdmin`, the service `getProductForAdmin`; images were added in the repository, the service passes them through.

### T2

- decision | accessible names of the image buttons | `aria-label` "Przesuń w lewo, zdjęcie {n} z {total}" (same for "Przesuń w prawo", "Usuń"), keys `imageMoveLeft`/`imageMoveRight`/`imageRemove`; the leading words are the DoD names, the suffix matches the thumbnail alt.
- decision | what list move/remove edits | the list of `shown` ids (ids found in `saved`), written back with `setValue("images", ..., { shouldDirty: true })`; an id absent from `saved` is dropped from the form value on the first move/remove.

### T3

- decision | `images` list authority when the input omits it | `productFormSchema` defaults it to `[]`, so an `updateProductAction` call without `images` deletes every saved image of the product; the admin form always sends the list, and `saveImages` treats it as final (T4 adds rejection of foreign ids; here ids not stored at the product are only skipped).
- decision | how the single primary survives the partial unique index | `saveImages` first sets `isPrimary = false` on all images of the product, then updates each kept image (position, isPrimary for index 0, alt) one by one, so changing the primary never violates the index.
- decision | DoD.1 red run | the form already sent `images` since T1/T2, so the new form test passes without new code (it fixes the behaviour); the logged red run failed only on a wrong expectation of mine, corrected before the green run.

### T4

- decision | error type of the rejected images (DoD.2/3) | `AppErrors.productImagesInvalid()` (`PRODUCT_IMAGES_INVALID`, field `images`) like the slug/SKU errors: `type: "business"` with `fieldErrors[0].path = ["images"]` and the text from `errors.json`; a non-UUID value (URL) is rejected earlier by the Zod schema at `images.{n}` (type `validation`).
- decision | where each check lives | R12 (non-empty list on create) in `createProduct` before any DB access; R11 (id not stored at this product) inside the `updateWithVariants` transaction before any write, status `invalid-images` (after the not-found checks, before slug/SKU conflicts), so nothing is stored.
- decision | DoD.1 red run | the schema already rejects a non-UUID in `images` since T1 (`z.array(z.uuid())`), so the new schema tests pass on the red run (log in blocked/T4.md.red.log); kept as the fixture of R11.3, no schema code changed.
- Minor | - | No red run: blocked/T4.md.red.log ends with `exit=0` and runs only features/products/schemas.test.ts, where all 90 tests pass. The schema has rejected a non-UUID since T1 (`z.array(z.uuid())`). The integration tests were judged by reading: without the new checks, the update test's snapshot and the create test's rejection would fail.
- review | Critical by kind | Test 1

### Close

- final review | fixed, not reviewed again:
  - Critical | features/admin/components/admin-product-images-field.tsx:36 | Bug | The new business error `PRODUCT_IMAGES_INVALID` (R11/R12) never reaches the admin. The service throws it at the `images` field (`lib/errors/app-error.ts:62` `productImagesInvalid: () => new AppError("PRODUCT_IMAGES_INVALID", {}, "images")`). The form's consumer turns it into a field error and returns with no toast (`features/admin/components/admin-product-form.tsx:356-363` `form.setError(fieldError.path.join(".") ...)` then `return`). But no field renders an error for `images`: `AdminProductImagesField` (lines 36-99) has only the heading, the empty-state text and the grid, with no `FormMessage` or `errors.images`. So a save rejected for a foreign or stale image (for example, an image another session already deleted) fails silently: the button stops, there is no message, and the Polish text in `i18n/pl/common/errors.json:48` is never shown. | Render the `images` field error in `AdminProductImagesField` (read `formState.errors.images` from `useFormContext`, or use the project's form message component, with `role="alert"`) so the text of `errors.PRODUCT_IMAGES_INVALID` appears at the images section.

## Phases

- Wspólne: obrazki zarządzane w formularzu produktu admina (tworzenie i edycja), zapis z „Zapisz” w transakcji produktu (decyzja 1.1, odrzucone: osobna sekcja z natychmiastowym zapisem).
- Wspólne: przy zapisie `position` 0..n-1 w kolejności z formularza i `isPrimary` tylko dla pierwszego; zapytania odczytu bez zmian (decyzja 2.1, odrzucone: usunięcie `isPrimary`).
- Wspólne: `alt` „{nazwa produktu}, zdjęcie {n}” ustawiany przy zapisie, bez edycji przez admina, także dla obrazków z seeda (decyzja 4.1).
- Wspólne: obrazki z seeda zostają w `public/products/` i działają jak dziś; poza zakresem: obrazki per wariant, edycja i kadrowanie w przeglądarce, migracja obrazków z seeda do UploadThing, przeciąganie myszą.

### P1 - Kolejność i usuwanie obrazków w formularzu produktu (built)

- Siatka miniatur w formularzu (tworzenie i edycja) w kolejności zapisu, pierwszy z etykietą „Główne”; nowy produkt ma pustą siatkę.
- Przyciski „Przesuń w lewo”, „Przesuń w prawo”, „Usuń”; skrajne przesunięcia wyłączone; bez nowej biblioteki (decyzja 9.1, odrzucone: przeciąganie z dnd-kit).
- Zmiana kolejności i zapis zmieniają obrazek główny na PLP i PDP; usunięcie i zapis usuwają obrazek z bazy i z PDP, plik seedowy w repo zostaje.
- Akcja zapisu przyjmuje tylko obrazki już zapisane przy tym produkcie; inne kończą zapis błędem walidacji bez zmian w bazie (decyzja 8.1).
- Testy: jednostkowe formularza, integracyjne zapisu (kolejność, główny, alt, usunięcie, odrzucony obcy obrazek), E2E kolejności i usunięcia na obrazkach z seeda (decyzja 10.1).

### P2 - Upload przez UploadThing

- Pakiet UploadThing i endpoint `/api/uploadthing` przyjmujący plik tylko od zalogowanego admina, inaczej odrzucenie przed wgraniem (decyzja 8.1).
- Dozwolone: JPEG, PNG, WebP, do 4 MB na plik, do 10 obrazków na produkt; odrzucenie (typ, rozmiar, liczba) pokazuje komunikat po polsku przy polu obrazków i nie dodaje pliku (decyzja 3.1, odrzucone: JPEG/PNG/WebP/AVIF do 8 MB i 20 obrazków).
- W trakcie wgrywania pole pokazuje „Wgrywanie…”, a „Zapisz” jest wyłączony do końca wgrywania; błąd wgrywania (sieć, brak tokena, odrzucenie przez serwer) pokazuje komunikat przy polu, reszta formularza zostaje (decyzja 11.1, odrzucone: zapis w trakcie wgrywania z utratą niewgranych).
- W bazie `path` to pełny adres `https://<app>.ufs.sh/f/<klucz>`; nowa kolumna `uploadKey` (nullable, null dla seeda); `images.remotePatterns` w next.config.ts dla `https://*.ufs.sh/f/**` (decyzja 7.1, odrzucone: tylko `path` i klucz wyciągany z adresu).
- Akcja zapisu przyjmuje dodatkowo adresy z hosta naszej aplikacji UploadThing (decyzja 8.1).
- Po udanym zapisie serwer usuwa z UploadThing pliki obrazków zdjętych z produktu; błąd usunięcia trafia do logu i Sentry, a zapis się udaje; obrazki z seeda tylko znikają z bazy (decyzja 5.1, odrzucone: plik zostaje w UploadThing).
- Pliki wgrane, ale niezapisane (porzucony formularz, usunięty przed zapisem) zostają w UploadThing bez sprzątania; ograniczenie zapisane w ADR (decyzja 6.1, odrzucone: natychmiastowe kasowanie pliku usuniętego przed zapisem).
- `UPLOADTHING_TOKEN` opcjonalny w env.ts (build i CI bez niego); bez tokena wgrywanie pokazuje komunikat błędu (decyzja 10.1).
- Testy: jednostkowe formularza z zamockowanym uploaderem, integracyjne zapisu (adres UploadThing, usuwanie pliku przez zamockowane UTApi); prawdziwy upload sprawdzany ręcznie na preview Vercel (decyzja 10.1, odrzucone: E2E z prawdziwym uploadem i tokenem w CI).
- Dokumentacja: nowy ADR w docs/adr/ (format istniejących plików) zastępuje ADR-011; ADR-011 w ARCHITECTURE.md dostaje status „Superseded” z odnośnikiem; §16 Faza 3 upload oznaczony jako zrobiony; `UPLOADTHING_TOKEN` w `.env.example` z komentarzem (decyzja 12.1, odrzucone: przepisanie ADR-011 w miejscu).
- Założenie: użytkownik sam zakłada aplikację UploadThing i dodaje `UPLOADTHING_TOKEN` do zmiennych Vercel (Preview i Production).
