# Outcome: #77 i18n P1: next-intl w sklepie, teksty EN, wykrywanie języka i przełącznik

Issue: #77

## Summary

Delivered: 9 z 15 zadań (tests: not run, brak werdyktu testów). Język żądania z ciasteczka `__dg_locale` albo z `Accept-Language`, bez zapisu ciasteczka i bez zmian w `proxy.ts` (R2, R3, R7, R14, R15). Przełącznik PL/EN z menu „Polski”/„English” w nagłówku, zapis ciasteczka na 1 rok i odświeżenie strony, ukryty pod `/admin` (R4, R5, R6). Pełne tłumaczenia EN (w tym regulamin i polityka prywatności), test zgodności kluczy i typ wywnioskowany z PL (R8, R12, R13). Brakujący klucz EN pokazuje tekst PL z ostrzeżeniem, brak w obu językach daje sam klucz (R9, R10). `<html lang>` w bieżącym języku, strona błędu globalnego zawsze „pl” (R11). Po angielsku działają: nagłówek, stopka, współdzielone komponenty (karta produktu, paginacja, zgłoszenie błędu), strony sklepu i strony błędów (części R1, R1.1, R1.4).
Not delivered: R1 (R1.2, R1.3), komponenty nadal na starym `t()`, więc po angielsku mają polskie teksty: formularze (T5, held: tree check; notatka T5 kwestionuje to sprawdzenie, bo `components/form/_.tsx` to glob, nie plik, a Verify przeszedł), komponenty auth (T6, held), koszyka i checkoutu (T7, held), zamówień (T8, held), produktów i listy życzeń (T9, held), wszystkie z powodu tree check. R1 dla panelu admina (T15, skipped po T5); panel i tak zostaje po polsku (D2), więc brak wpływu na klienta.
Spec drift: „Teksty interfejsu sklepu pokazują się w języku żądania (R2), polskim albo angielskim” (R1, R1.2, R1.3): po angielsku formularze, logowanie i rejestracja, koszyk, checkout, zamówienia, produkty (filtry, galeria, sortowanie) i lista życzeń nadal pokazują polskie teksty. Dotyczy też ikony serca listy życzeń w karcie produktu i placeholdera zdjęcia produktu (finding T4 bez poprawki).
Next: wykonać T5, T6, T7, T8, T9 (held, tree check; pliki zadań są w drzewie zmodyfikowane, z testami, bez commitów) i potem T15; rozstrzygnąć spór o glob `components/form/_.tsx` w T5; poprawić `components/shared/product-image-placeholder.tsx` (T4, finding Critical, review FAIL bez działającego znaleziska); uruchomić testy, bo nie były uruchomione. Zadania `unreviewed`: brak. Konflikty: brak. Nie zrobione z faz dalszych: P2, P3, P4 poza tym planem.

## Tasks

- T1 - Wire next-intl with request locale from cookie or header: done fefdbc8
- T2 - Move header and footer texts to next-intl: done 918aa8e
- T3 - Add PL/EN language switcher to the shop header: done d06d8e7
- T4 - Move shared components and global error page to next-intl: done 8ae0891
- T5 - Move form components to next-intl: held (tree check)
- T6 - Move auth components to next-intl: held (tree check)
- T7 - Move cart and checkout components to next-intl: held (tree check)
- T8 - Move order components to next-intl: held (tree check)
- T9 - Move product and wishlist components to next-intl: held (tree check)
- T10 - Move shop pages to next-intl: done 8d81634
- T11 - Move error pages to next-intl, admin panel locked to Polish: done 8e8ad82
- T12 - Translate terms and privacy policy to English: done 0a9d823
- T13 - Translate shop UI texts to English with key parity test: done ccca0a8
- T14 - Serve shop in English on first visit by Accept-Language: done 9f85926
- T15 - Move admin panel pages and components to Polish next-intl: skipped (after T5)

## Notes

### T1

- decision | Jak nakładać EN na PL i gdzie ostrzegać o brakującym kluczu (R9) | `i18n/request.ts` głęboko scala komunikaty EN nad PL przy każdym żądaniu "en" i dla każdego liścia PL bez odpowiednika EN woła `console.warn` z nazwą klucza (raz na klucz na proces, zbiór `warnedKeys`); dzięki scaleniu `t.has` widzi klucz PL-fallback tak jak w PL (D5), a klient dostaje kompletne komunikaty.
- decision | Przestrzeń `admin` w ostrzeżeniach | Pominięta (`NAMESPACES_WITHOUT_EN`), bo admin nie ma EN z założenia (D2); bez tego każde żądanie EN zalewałoby log.
- decision | Błędy next-intl dla klucza nieobecnego w PL i EN (R10) | `onError` pomija MISSING_MESSAGE, `getMessageFallback` zwraca `namespace.key`, jak dotychczasowe `t()`.
- decision | Ciasteczko PL w Playwright (R14) | `use.storageState` z jednym ciasteczkiem `__dg_locale=pl` dla `localhost`; T14 (test Accept-Language) musi je nadpisać w swoim speku (`test.use({ storageState: { cookies: [], origins: [] } })`).
- decision | Kształt `messagesEn` w T1 | `Partial<Omit<Messages, "admin">> = {}`; T12/T13 mają go zastąpić typem wywnioskowanym z PL.
- review | Critical by kind | DoD 1
- decision | Fallback klucza nieobecnego w PL i EN (R10), poprawka T1-1 | Własny `getMessageFallback` usunięty z `i18n/request.ts`, bo domyślny next-intl daje to samo `namespace.key`; test DoD.7 sprawdza też brak `console.error`, który bez własnego `onError` daje domyślne `defaultOnError` use-intl.

### T2

- decision | how SiteHeader (async server component) reads texts without `getTranslations` (needs request config, unavailable in vitest) | nav labels moved to a sync inner `SiteNav` using `useTranslations("layout.nav")`; works in RSC and under the test provider
- decision | where the SiteFooter EN test lives (no footer test file in Files) | in components/layout/site-header.test.tsx, `describe("SiteFooter")`

### T3

- decision | Nazwa dostępna przycisku języka (brak klucza `layout.header.*` w Files, a JSON PL/EN należy do innych tasków) | przycisk nie ma `aria-label`; jego nazwą jest widoczny kod „PL”/„EN”; pozycje menu mają `lang` i `aria-current` dla bieżącego języka, nazwy „Polski”/„English” są stałe (endonimy, bez kluczy).
- decision | Ukrycie pod /admin (R6) | `LocaleSwitcher` (komponent kliencki) czyta `usePathname()` i zwraca null dla `ROUTES.ADMIN` i `ROUTES.ADMIN/…`; `SiteHeader` jest w root layoucie, więc nie zna ścieżki.
- decision | Odświeżenie strony po zapisie | akcja `setLocale` tylko zapisuje ciasteczko (httpOnly, lax, path `/`, maxAge 1 rok, secure na produkcji); klient po jej zakończeniu woła `router.refresh()` w `startTransition`; nieznany język jest ignorowany.

### T4

- decision | GlobalError needs hooks under its own provider | inner `GlobalErrorContent` in app/global-error.tsx uses `useTranslations`; provider gets only `errors` and `cart` PL namespaces (keeps bundle small), locale "pl"
- malformed | Critical | components/shared/product-image-placeholder.tsx:3 | DoD.1 | The product card's image placeholder, rendered by `ProductCard` (components/shared/product-card.tsx:46 `<ProductImagePlaceholder />`) and inside this task's `components/shared/*.tsx`, still takes its text from the old translator, so in "en" the card still has the Polish aria-label (R1.2). No other task file names this file or the key `products.list.imagePlaceholder`.
  import { t } from "@/i18n/translate"
  ...
  aria-label={t("products.list.imagePlaceholder")}
  | Take the text from next-intl (`const t = useTranslations()` in `ProductImagePlaceholder`) and drop the `@/i18n/translate` import, as was done in product-card.tsx and pagination.tsx
- review | returned FAIL with no finding a coder can act on

### T5

- held | tree check
- Critical | components/form/\_.tsx | Files | Files names it and the tree does not hold it | restore it and make the task's change in it
- left in the tree | app/admin/products/[id]/page.test.tsx, components/form/form-checkbox.test.tsx, components/form/form-field-array.test.tsx, components/form/form-multi-select.test.tsx, components/form/form-number-input.test.tsx, components/form/form-password-input.test.tsx, components/form/form-radio-group.test.tsx, components/form/form-select.test.tsx, components/form/form-text-input.test.tsx, components/form/form-textarea.test.tsx, features/admin/components/admin-product-form.test.tsx, components/form/use-error-translator.tsx

### T6

- held | tree check
- Critical | features/auth/components/\_.tsx | Files | Files names it and the tree does not hold it | restore it and make the task's change in it
- left in the tree | features/auth/components/auth-card-tabs.test.tsx, features/auth/components/auth-card-tabs.tsx, features/auth/components/auth-footer.tsx, features/auth/components/auth-header.test.tsx, features/auth/components/auth-header.tsx, features/auth/components/auth-switch-link.test.tsx, features/auth/components/auth-switch-link.tsx, features/auth/components/forgot-password-form.tsx, features/auth/components/login-form.tsx, features/auth/components/oauth-buttons.tsx, features/auth/components/register-form.tsx, features/auth/components/reset-password-form.tsx

### T7

- held | tree check
- Critical | features/cart/components/\_.tsx | Files | Files names it and the tree does not hold it | restore it and make the task's change in it
- Critical | features/checkout/components/\_.tsx | Files | Files names it and the tree does not hold it | restore it and make the task's change in it
- left in the tree | features/cart/components/add-to-cart-form.test.tsx, features/cart/components/cart-item-row.test.tsx, features/cart/format-variant-attributes.ts, features/checkout/components/checkout-form.test.tsx, features/checkout/components/checkout-step-bar.test.tsx, features/checkout/components/checkout-summary.test.tsx

### T8

- held | tree check
- Critical | features/orders/components/\_.tsx | Files | Files names it and the tree does not hold it | restore it and make the task's change in it
- left in the tree | features/orders/components/order-invoice-entry.test.tsx, features/orders/components/order-invoice-entry.tsx, features/orders/components/order-items.tsx, features/orders/components/order-payment-pending.test.tsx, features/orders/components/order-payment-pending.tsx, features/orders/components/order-shipping-address.tsx, features/orders/components/order-status-history.test.tsx, features/orders/components/order-status-history.tsx, features/orders/components/order-summary.tsx, features/orders/components/orders-empty-state.test.tsx, features/orders/components/orders-empty-state.tsx, features/orders/components/orders-list.test.tsx, features/orders/components/orders-list.tsx, features/orders/components/retry-payment-button.test.tsx, features/orders/components/retry-payment-button.tsx

### T9

- held | tree check
- Critical | features/products/components/\_.tsx | Files | Files names it and the tree does not hold it | restore it and make the task's change in it
- Critical | features/wishlist/components/\_.tsx | Files | Files names it and the tree does not hold it | restore it and make the task's change in it
- left in the tree | features/products/components/filter-sidebar.test.tsx, features/products/components/product-gallery.test.tsx, features/wishlist/components/wishlist-heart.test.tsx, features/wishlist/components/wishlist-list.test.tsx

### T10

- decision | `export const metadata` with t() cannot stay static (needs request locale) | replaced by `generateMetadata()` using `getTranslations()` in cart, checkout, privacy, terms, orders list, wishlist, payment, thank-you pages; checkout test now awaits `generateMetadata()` (same title assertion)
- decision | how page tests get `getTranslations` (needs request config, unavailable in vitest) | each of the 4 page tests mocks `next-intl/server` with `createTranslator` over the PL messages; cart test makes the mock's locale/messages switchable (`vi.hoisted`) for the new EN test (DoD.1)

### T11

- decision | Admin error pages (app/admin/\*\*/error.tsx) | also moved to `useTranslations()` (not only the four shop pages of DoD.1); they get PL from the provider added in app/admin/layout.tsx
- decision | Messages passed to the admin provider | the whole PL `messages` from i18n/messages.ts (ErrorReport needs `errors.*`, pages need `admin.*`)

### T13

- decision | Waluta i NIP w EN | Zakresy cen w filtrach EN mają prefiks „PLN” (inne waluty poza zakresem); „NIP” tłumaczone jako „VAT ID (NIP)”, szt. jako „each” / „pcs” (faktura), „Koszyk” jako „Basket” (brytyjski).

### T14

- decision | Jak spec nadpisuje domyślne ciasteczko PL z playwright.config.ts | `test.use({ storageState: { cookies: [], origins: [] }, extraHTTPHeaders: { "Accept-Language": "en" } })` na poziomie pliku; brak ciasteczka sprawdza `context.cookies()` po wizycie.

## Phases

Ustalenia wspólne dla faz:

- Panel admina tylko po polsku (I17); treści z bazy po polsku w obu językach (I24); poza zakresem waluty inne niż PLN i tłumaczenie treści produktów (I29).
- Teksty EN pisze build po brytyjsku, użytkownik sprawdza w PR (I28).
- Kod języka w ciasteczku `__dg_locale`: „pl” albo „en”.
- „Język żądania” = język z ciasteczka `__dg_locale`, a bez niego wykryty z `Accept-Language` (I25).

### P1 - next-intl w sklepie, teksty sklepu po angielsku, wykrywanie języka i przełącznik

- next-intl zastępuje `t()` w komponentach serwerowych i klienckich, mailach i usługach; klucze te same; po polsku sklep działa jak dziś (I2-I9, I29, I31).
- Każdy `pl.json` poza `admin.json` dostaje `en.json` z pełnym tłumaczeniem, także regulaminu i polityki prywatności (I23).
- Test zgodności kluczy pl/en i typ `en.json` z `pl.json` (I19).
- Brakujący klucz EN pokazuje tekst PL z ostrzeżeniem w konsoli; `t.has` zamiast porównania z kluczem (I21).
- Przełącznik „PL” / „EN” z menu „Polski”/„English” przed `ThemeToggle`, ciasteczko `__dg_locale` na 1 rok, odświeżenie bieżącej strony; brak pod `/admin` (I22).
- Wykrywanie z `Accept-Language` bez zapisu ciasteczka; `proxy.ts` bez zmian (I25).
- `<html lang>` w bieżącym języku; admin po polsku; `global-error.tsx` zostaje „pl” (I26).
- `playwright.config.ts` z ciasteczkiem `pl`, test e2e wykrywania `Accept-Language: en`; testy unit/integracyjne przez helper z providerem PL (I20, I27).
- Odrzucone opcje: admin w EN; tylko test kluczy; brakujący klucz jako sam klucz; przełącznik bez menu; regulamin tylko PL; tłumaczenie wartości atrybutów; zapis wykrytego języka w ciasteczku przez proxy; drugi przebieg testów w EN; amerykański angielski.

### P2 - Klucze składane w locie w języku żądania; panel admina, maile, pozycje Stripe i faktura PDF po polsku na next-intl

- Teksty z kluczy składanych w locie są w języku żądania.
  - nazwy statusów zamówień
  - sekcje regulaminu i polityki prywatności
  - etykiety atrybutów wariantów
  - komunikaty błędów zwracane przez akcje serwerowe
  - etykiety kroków checkoutu i podsumowania zamówienia
- Panel admina jest tylko po polsku bez względu na wybrany język.
  - teksty panelu, także te ze wspólnych kluczy statusów zamówień, etykiet atrybutów i błędów
  - tytuły stron panelu
  - komunikat odmowy wgrania plików („Brak uprawnień do wgrywania plików”)
- Te miejsca biorą teksty z tych samych kluczy co dziś i są zawsze po polsku, identyczne jak dziś, bez względu na język żądania.
  - maile do klienta (temat i treść, także reset hasła)
  - etykiety atrybutów w pozycjach płatności Stripe
  - faktura PDF
- Decyzja: maile (temat i treść, także reset hasła), etykiety atrybutów w pozycjach płatności Stripe i faktura PDF są zawsze po polsku, bez względu na język żądania. Odrzucone: mail z resetem hasła w języku żądania już w tej fazie.
- features/orders/components/order-summary.tsx:11 | `t(labelKey)`
- features/checkout/components/checkout-step-bar.tsx:40 | `t(labelKey)`
- features/admin/components/admin-orders-table.tsx | komponent serwerowy z `t()`
- features/admin/components/dashboard-\* | komponenty serwerowe z `t()`
- features/admin/components/ (admin-nav, admin-order-status-actions, admin-orders-empty-state, admin-orders-filters, admin-product-form, admin-product-images-field, admin-products-empty-state, admin-products-filters) | komponenty klienckie z `t`
- features/admin/components/admin-nav.tsx:44 | `t(labelKey)`
- features/admin/components/admin-product-images-field.tsx:86 | `admin.products.form.${reason}`
- features/admin/components/admin-product-form.tsx:100 | `localeCompare(..., "pl")`
- features/admin/components/admin-product-form.tsx:111 | woła `resolveErrorMessage` w przeglądarce
- features/orders/services/order-confirmation.service.ts:50 | temat maila z `t()`
- features/orders/services/order-status-email.service.ts:44 | temat maila z `t()` (`${orderStatusEmailKey(status)}.subject`)
- features/auth/services/request-password-reset.service.ts:42 | temat maila z `t()`
- features/cart/format-variant-attributes.ts | `t()` na serwerze, w mailach i pozycjach Stripe (`cart.attributes.labels.${key}`)
- lib/email/templates/order-confirmation.tsx, order-status.tsx, reset-password.tsx | szablony maili z `t()`, każdy z `<Html lang="pl">`
- features/orders/components/invoice-pdf-document.tsx | faktura PDF z `t()`
- features/orders/components/invoice-pdf-document.tsx:112 | `t(labelKey)`
- lib/actions/to-action-result.ts:146-158 | `errors.validation.failed` + fieldErrors z JSON zod
- lib/actions/to-action-result.ts:173 | `errors.${AppError.code}` + params
- lib/actions/to-action-result.ts:190 | `errors.unexpected`
- app/admin/(dashboard)/page.tsx:10, app/admin/orders/(list)/page.tsx:19, app/admin/products/(list)/page.tsx:22, app/admin/products/new/page.tsx:13, app/admin/products/[id]/page.tsx:17 | statyczne `export const metadata` z `t()`
- app/admin/orders/[number]/page.tsx:19 | `generateMetadata`
- lib/uploadthing/file-router.ts:28 | „Brak uprawnień do wgrywania plików”

### P3 - Formaty EN, tytuły stron, teksty spoza JSON, komunikaty walidacji i testy nowych zachowań

- Teksty dla klienta zapisane dziś na sztywno po polsku poza plikami tłumaczeń pokazują się w języku żądania. [CHANGED - was: polskie teksty klienta poza JSON]
  - toast z identyfikatorem błędu (przez istniejący klucz `errors.errorId`) w formularzach logowania, rejestracji, przypomnienia i resetu hasła, w zmianie ilości w koszyku oraz na liście życzeń i jej sercu
  - aria-label przycisków logowania przez Google i Facebook („Zaloguj się przez Google/Facebook”)
  - opis strony („DeskGear — sklep z akcesoriami biurkowymi”)
- Rozstrzyganie zależne od tego, czy klucz istnieje, daje w obu językach ten sam wybór co dziś po polsku, mimo zastępowania brakującego klucza EN tekstem PL.
  - kaskada komunikatu błędu walidacji (nadpisanie pola, potem kod z typem pola, potem sam kod, potem tekst zastępczy, potem kod)
  - etykiety atrybutów wariantów
  - formularz produktu w panelu admina
- Komunikaty błędów walidacji i błędów akcji powstają w przeglądarce z kodów i kluczy zwracanych przez serwer i są w bieżącym języku.
- Format kwot zależy od języka, waluta zostaje PLN.
  - EN: format `en-GB` z walutą PLN („PLN 1,234.00”)
  - PL: format bez zmian
- Format dat zależy od języka, strefa zostaje Europe/Warsaw.
  - EN: `dd/MM/yyyy, HH:mm`, a data bez godziny `dd/MM/yyyy`
  - PL: format bez zmian
- Tytuły i opisy stron sklepu są w bieżącym języku. [CHANGED - was: statyczne metadata z `t()` liczone na poziomie modułu i opis na sztywno po polsku]
- Nowe zachowania mają własne testy.
  - przełącznik języka
  - wykrywanie języka
  - format kwot i dat w EN
  - zastępowanie brakującego klucza EN tekstem PL
- Te teksty zostają po polsku (założenie).
  - komunikaty w logach i konsoli
  - powód zmiany statusu zamówienia, bo nie jest pokazywany klientowi
- Decyzja: w EN kwoty `en-GB` z PLN i daty `dd/MM/yyyy`. Odrzucone: format polski w obu językach.
- Decyzja: statyczne `metadata` stron sklepu zamienione na `generateMetadata`, by tytuły szły w bieżącym języku. Odrzucone: tytuły tylko po polsku.
- Testy: zachowania komponentów (przełącznik, teksty EN, format) w testach unit (vitest + testing-library); konfiguracja żądania (ciasteczko, `Accept-Language`) w testach unit/integracyjnych.
- app/layout.tsx:15-18 | statyczne metadata
- app/layout.tsx:17 | opis na sztywno „DeskGear — sklep z akcesoriami biurkowymi”
- features/admin/components/admin-product-form.tsx:231 | polega na tym, że brakujący klucz zwraca sam klucz
- features/auth/components/forgot-password-form.tsx:45, login-form.tsx:48, register-form.tsx:51, reset-password-form.tsx:44 | toast `ID błędu: ${traceId}` powielający klucz `errors.errorId`
- features/auth/components/oauth-buttons.tsx:24,30 | aria-label „Zaloguj się przez Google/Facebook”
- features/cart/components/cart-item-quantity.tsx:29 | woła `resolveErrorMessage` w przeglądarce
- features/cart/components/cart-item-quantity.tsx:36 | toast `ID błędu: ${traceId}`
- features/wishlist/components/wishlist-heart.tsx:63, wishlist-list.tsx:76 | toast `ID błędu: ${traceId}`
- features/cart/format-variant-attributes.ts:17-19 | polega na tym, że brakujący klucz zwraca sam klucz
- app/privacy/page.tsx:17, app/terms/page.tsx:17 | statyczne `export const metadata` z `t()`
- lib/validation/resolve-error-message.ts:14-50 | override pola → `errors.${code}.${fieldType}` → `errors.${code}` → fallback → kod
- lib/validation/resolve-error-message.ts:10 | `t` wstrzykiwane, domyślnie stub tożsamościowy
- lib/validation/resolve-error-message.ts:41-45 | kaskada `t(x) !== x`
- lib/validation/zod-error-map.ts:8-15 | globalna mapa zod ustawia jako message JSON `{code, params}`
- instrumentation.ts:8 | instalacja mapy zod na serwerze
- instrumentation-client.ts:9 | instalacja mapy zod w przeglądarce
- lib/money/format.ts:5 | `formatMoney(value, locale = "pl-PL", currency = "PLN")`, żaden wywołujący nie podaje locale
- lib/date/format.ts:1 | `const LOCALE = "pl-PL"`, strefa Europe/Warsaw, wynik składany ręcznie jako `dd.MM.yyyy[, HH:mm]`; 22 miejsca importują formatMoney/formatDate
- app/account/orders/page.tsx:13, app/account/wishlist/page.tsx:10, app/cart/page.tsx:12, app/checkout/page.tsx:11, app/checkout/[orderNumber]/payment/page.tsx:18, app/checkout/[orderNumber]/thank-you/page.tsx:17 | statyczne `export const metadata` z `t()` na poziomie modułu
- app/account/orders/[orderNumber]/page.tsx:18, app/products/[slug]/page.tsx:15 | `generateMetadata`
- features/orders/services/stripe-webhook.service.ts:16-17 | `OrderStatusChange.reason` po polsku
- tests/setup.unit.ts | setup testów unit bez i18n
- features/auth/services/request-password-reset.service.test.ts:9 | jedyny mock `t`
- auth-card-tabs, auth-header, auth-switch-link, request-password-reset.service, lib/errors/app-error.test.ts, lib/validation/resolve-error-message.test.ts, i18n/translate.test.ts | 7 plików testów importujących `t`

### P4 - Język zamówienia

- Nowa kolumna `Order.locale` zapisuje przy składaniu zamówienia język żądania (także gość); istniejące zamówienia dostają w migracji `locale = "pl"` (założenie).
- Potwierdzenie zamówienia (wysyłane z webhooka Stripe `app/api/webhooks/stripe/route.ts:25`, bez ciasteczka klienta) i mail o zmianie statusu (z akcji admina `features/admin/actions/change-order-status.action.ts:42`) idą w języku zamówienia, z tematem i fakturą PDF w załączniku. Decyzja użytkownika (2.1); odrzucone: dodatkowa kolumna `locale` w User aktualizowana przy zmianie języka.
- Mail z resetem hasła idzie w języku żądania, w którym klient poprosił o reset (`features/auth/actions.ts:102`) (2.1).
- Pobierana faktura (`app/orders/[orderNumber]/invoice/route.ts`) zawsze w języku zamówienia; w EN nazwa pliku `invoice-….pdf` (dziś `faktura-…pdf`, `features/orders/services/invoice.service.ts:11`); notka sprzedawcy z `features/orders/invoice-seller.ts` i `language` PDF (`invoice-pdf-document.tsx:138`, dziś `pl-PL`) w tym języku. Decyzja użytkownika (9.1, 8.1); odrzucone: pobierana faktura w języku bieżącego ciasteczka.
- Sesja Stripe Checkout (`features/orders/services/checkout-session.service.ts:27-48`, dziś bez `locale`) dostaje `locale` „pl” albo „en” z języka zamówienia (9.1).
- Nowy test e2e: checkout gościa po angielsku od dodania do koszyka do strony płatności Stripe (5.1).
- Nowy ADR w `docs/adr/` (ciasteczko bez prefiksu w URL, `Accept-Language`, `Order.locale` dla maili, faktury i Stripe, admin tylko po polsku, zastępowanie brakującego klucza tekstem PL); aktualizacja ARCHITECTURE.md §11.2 do tego, co powstało, i oznaczenie punktu „next-intl + tłumaczenia EN” Fazy 3 (§16) jako zrobionego. Decyzja użytkownika (15.1); odrzucone: bez ADR.
- Dziś: User i Order nie mają kolumny języka (`prisma/schema.prisma`); maile do gości idą na `order.email`.
