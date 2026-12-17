# Outcome: #76 Admin, obrazki produktów P2: upload przez UploadThing

Issue: #76

## Summary

Delivered: admin wgrywa zdjęcia przez „Dodaj zdjęcia” (wiele plików, UploadThing) przy tworzeniu i edycji produktu (R1, R2, R9.1); endpoint `/api/uploadthing` tylko dla admina, JPEG/PNG/WebP do 4 MB (R3); odrzucenie pliku (typ, rozmiar, liczba) i błąd wgrywania z komunikatem przy polu obrazków (R4, R6); „Wgrywanie…” i zablokowane zapisywanie w trakcie wgrywania (R5); zapis `{url, key}` z walidacją hosta i klucza względem tokena, kolumna `uploadKey`, limit 10, `images` wymagane (R7, R8, R9.2, R10, R11); usuwanie z UploadThing plików zdjętych obrazków po zapisie, błąd tylko do logu i Sentry (R12); wyświetlanie `*.ufs.sh` (R13); ADR, status ADR-011, §16 i `.env.example` (R14).
Not delivered: none
Spec drift: R6.1-R6.3 „Błąd wgrywania pokazuje komunikat…” (sieć, brak tokena, odrzucenie): build pokazuje jeden wspólny komunikat `imagesUploadError` dla wszystkich trzech przypadków. R5 „„Zapisz” jest wyłączony”: przycisk jest wyłączony, ale zachowuje etykietę „Zapisz produkt”.
Next: testy nie były uruchamiane w tym przebiegu (verdict SKIP), uruchomić pełny zestaw; recenzje T3 i T6 zwróciły FAIL z uwagami do testów integracyjnych (T3: drugi obcy host `otherApp` w `tests/integration/admin-save-product.integration.test.ts:471`; T6: przypadek `success: false` w tym samym pliku od linii 564, do przeniesienia do testu jednostkowego `deleteUploadThingFiles`); T7/T8: limit 10 przy wgrywaniu sprawdzany tylko po stronie klienta w formularzu; uwagi końcowe (Minor): `UPLOADTHING_TOKEN` brak na liście zmiennych §15 w ARCHITECTURE.md:2660, diagram ER `ProductImage` w ARCHITECTURE.md:563 bez `uploadKey`; prawdziwy upload do sprawdzenia ręcznie na preview Vercel po dodaniu `UPLOADTHING_TOKEN` (D12).

## Tasks

- T1 - Kolumna uploadKey w ProductImage: done 2c3b8b6
- T2 - Pole images wymagane i najwyżej 10 w zapisie produktu: done 47bab95
- T3 - Zapis edycji przyjmuje nowy obrazek UploadThing {url, key}: done 3024fae
- T4 - Tworzenie produktu zapisuje wgrane obrazki: done ff62d2a
- T5 - Endpoint /api/uploadthing tylko dla admina: done 10e674b
- T6 - Usuwanie z UploadThing plików zdjętych obrazków po zapisie: done bcdd24a
- T7 - Przycisk „Dodaj zdjęcia” wgrywa obrazki do siatki: done 4214cd1
- T8 - Odrzucenie pliku i błąd zapisu obrazków przy polu obrazków: done 543c0ab
- T9 - Dokumentacja uploadu przez UploadThing: done 0b717ca

## Notes

### T1

- decision | Nazwa kolumny w bazie dla uploadKey | @map("upload_key") zgodnie z konwencja snake_case innych kolumn (np. is_primary); pole w Prisma to uploadKey jak w Contracts. Migracja: 20261217120000_add_product_image_upload_key (ADD COLUMN nullable, bez zmiany wierszy).

### T2

- decision | DoD.3 asks for a test without `images` on a product with saved images | extended the existing foreign-images integration test (it already has the saved image and snapshot) instead of adding a new one; the missing-field call is cast to ProductFormInput.

### T3

- decision | How the server reads appId | `lib/uploadthing/ufs-url.ts` decodes `UPLOADTHING_TOKEN` itself (base64 JSON `{apiKey, appId, regions}`); the `uploadthing` package is not installed and this task does not need it. A malformed token counts as no token (R8.3).
- decision | Where the host/key check lives | In `updateProduct` (service), before any write, via `env.UPLOADTHING_TOKEN`; the schema only checks shape because it also runs in the browser, where the token does not exist.
- decision | Schema error path for a bad new-image shape | `newProductImageSchema` is `z.custom` + transform (not `z.object`), so every bad shape gives one error at `images.{n}` (a plain object schema would report `images.{n}.key`); extra properties are stripped.
- decision | Duplicates in the images list | `saveImages` drops repeats (saved id once, new image once by key); saved ids outside the product were already rejected earlier.
- malformed | Critical | tests/integration/admin-save-product.integration.test.ts:471 | Test | The integration test sends a second foreign-host image for the same decision (hostname is not `<appId>.ufs.sh`) that `foreignHost` at line 470 already covers. `lib/uploadthing/ufs-url.test.ts:22` proves this case at the unit layer, and DoD.5 names only "obcy host", not a second host. It repeats a lower-layer case in an integration test (testing-strategy Layer choice; integration-tests "Never for a decision in the logic"):
  const otherApp = await save([
  own.id,
  { url: "https://otherapp.ufs.sh/f/aspkey", key: "aspkey" },
  ])
  | Drop the `otherApp` call and its entry in the `for (const result of [...])` list. Keep one foreign-host case, then the wrong-key and no-token cases that DoD.5 names.
- review | returned FAIL with no finding a coder can act on

### T4

- Minor | - | No red run: the red log docs/\_specs/2026-12-17-11-36-59_admin-image-upload/work/blocked/T4.md.red.log does not exist; the tests of the diff are integration tests and were judged by reading against the code

### T5

- decision | Limit 10 plików w routerze | `maxFileCount: 10` na każdy typ MIME; łączny limit 10 obrazków na produkt pilnuje formularz i akcja zapisu (D4).

### T6

- decision | Czy czekać na usunięcie plików przed odpowiedzią akcji | czekamy (await), dla deterministycznego testu i bo błąd i tak jest połknięty.
- malformed | Critical | tests/integration/admin-save-product.integration.test.ts:564 | Test | The integration test adds a second failure case to the same deletion path that DoD.2 already covers with the thrown error at line 548. This case is the `if (!result.success) throw` branch of `lib/uploadthing/delete-files.ts`, a decision in the logic that the database does not reveal. testing-strategy and integration-tests say: "One test per path to a real dependency ..., never per case" and "Never for a decision in the logic". No DoD clause names `success: false`:
  // R12.2: UTApi odpowiada success=false, tak samo nie psuje zapisu.
  deleteFiles.mockReset()
  deleteFiles.mockResolvedValue({ success: false, deletedCount: 0 })
  reportError.mockClear()
  const bad = await save([seed.id])
  | Drop the `success=false` block (lines 564-570) from the integration test, and make the R12.3 step remove both `uploadedC` and the seed image. If the `success: false` branch needs proof, put it in a unit test of `deleteUploadThingFiles` that mocks UTApi and `reportError`.
- review | returned FAIL with no finding a coder can act on

### T7

- decision | R6.1-R6.3 messages | one message `imagesUploadError` for network error, missing token and server rejection: the library swallows the error and `startUpload` returns undefined, so the three cases are indistinguishable without `onUploadError` wiring.
- decision | Limit of 10 images on upload (D4, R4.3) | not built: not in T7 Covers/DoD; save-side limit exists in the schema.
- decision | "Zapisz" disabled during upload | `FormSubmitButton` has no `disabled` prop, so the form passes `pending` and keeps the label "Zapisz produkt" (submittingLabel) while uploading.

### T8

- decision | rejection of a mixed pick | per file, in pick order: rejected files are dropped and the alert shows the reason of the first one; accepted files still upload. A failed upload replaces that message with `imagesUploadError`.
- decision | limit counting | `getValues("images").length` at pick time plus files already accepted from the same pick; the check is client-side only (D4's save-side limit exists in the schema).

### T9

- decision | Oznaczenie wiersza §16 „Admin: upload obrazków przez UI (UploadThing)” jako zrobionego (DoD.3) | Pogrubiona nazwa i ✅ przy „(Faza 3)”, bo kolumny tabeli nie mają osobnej kolumny „zrobione”; wiersz zostaje w Fazie 3.
- decision | Oznaczenie punktu „Image upload (UploadThing) dla admin” na liście Fazy 3 (DoD.3) | Format przekreślenia jak przy Sentry i Wishlist: `~~...~~: zrobione (ADR ...)`, bez numeru issue, którego spec nie podaje.
- decision | Nowy ADR a sekcja 17 ARCHITECTURE.md | Nowy ADR nie dostał wpisu w sekcji 17 (spec wymaga tylko pliku w docs/adr/ i odnośnika w ADR-011); status ADR-011 wskazuje plik.

### Close

- final review | Minor | ARCHITECTURE.md:2660 | The env variable list in §15 ("# Faza 3:" block, ending with `NEXT_PUBLIC_SENTRY_DSN=`) does not list `UPLOADTHING_TOKEN`, which the build added to env.ts:30 as an optional server variable and to .env.example:50.
- final review | Minor | ARCHITECTURE.md:563 | The `ProductImage` entity in the ER diagram (`string id PK`, `productId`, `path "/products/..."`, `alt`, `position`, `isPrimary`) does not show the new nullable `uploadKey` column added in prisma/schema.prisma:139 (`uploadKey String? @map("upload_key")`), and its `path` example shows only the local form, not the full UploadThing URL.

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

### P2 - Upload przez UploadThing (built)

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
