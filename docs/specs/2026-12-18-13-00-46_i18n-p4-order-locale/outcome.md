# Outcome: #77 i18n P4 - język zamówienia

Issue: #77

## Summary

Delivered: zamówienie zapisuje język żądania w `Order.locale` (R1-R6, także gość; istniejące zamówienia mają „pl”); potwierdzenie zamówienia, maile o wysyłce i doręczeniu oraz faktura PDF (teksty, kwoty, daty, notka, `language`, nazwa pliku) idą w języku zamówienia, także przy pobraniu i w załączniku (R7-R8, R10-R13, R27); mail z resetem hasła idzie w języku żądania (R9); sesja Stripe Checkout dostaje `locale`, a etykiety atrybutów w pozycjach są w języku zamówienia (R14-R15); kraj „Polska” pokazuje się jako „Poland” w „en” w mailach, fakturze i na stronach sklepu, a w adminie zostaje „Polska” (R16-R19); helper e2e płaci kartą niezależnie od języka Stripe (R21); nowy test e2e checkoutu gościa po angielsku (R20); testy unit i integracyjne (R22); nowy ADR z odesłaniami w dwóch starszych (R23-R24); ARCHITECTURE.md §11.2 i §16 zaktualizowane (R25-R26).
Not delivered: none
Spec drift: none
Next: nic nie zostało wstrzymane ani pominięte, a wszystkie 12 zadań jest zrobionych. Testy: SKIP, więc pełny przebieg nie został wykonany w tym runie. Do sprawdzenia przez użytkownika w PR: angielskie teksty (w tym notka sprzedawcy, D9) i migracja `20261218120000_add_order_locale`, którą zastosowano na bazie deweloperskiej Neon, a na produkcję pójdzie przy wdrożeniu (D10). Zostały dwa drobne uwagi z końcowego przeglądu, oba to nieaktualne komentarze: `lib/email/templates/order-confirmation.tsx:36` („mail o zmianie statusu zostaje po polsku”) i `app/orders/[orderNumber]/invoice/route.ts:16` (nazwa pliku `faktura-…` także dla „en”). Test e2e z T10 nie otwierał polskiej strony Stripe, więc brak „Pay” na niej nie jest zmierzony.

## Tasks

- T1 - Kolumna języka zamówienia i jej odczyt: done 3c401cd
- T2 - Złożenie zamówienia zapisuje język żądania: done 7b2cd73
- T3 - Kraj zamówienia w języku żądania na stronach sklepu: done 0d3a0ac
- T4 - Potwierdzenie zamówienia w języku zamówienia: done 3773090
- T5 - Maile o wysyłce i doręczeniu w języku zamówienia: done 8e527c5
- T6 - Faktura PDF w języku zamówienia: done 822db56
- T7 - Mail z resetem hasła w języku żądania: done 5fed29a
- T8 - Płatność Stripe w języku zamówienia: done 97b7656
- T9 - Helper e2e płaci kartą w każdym języku strony Stripe: done 41ba464
- T10 - Test e2e checkoutu gościa po angielsku: done f51b880
- T11 - ADR o językach sklepu i języku zamówienia: done 6adf895
- T12 - Dokumentacja języka zamówienia zgodna ze stanem: done 52e9ec5

## Notes

### T1

- decision | schemat ma dwa komentarze o CHECK-ach (przy użytkowniku i przy katalogu), zadanie nie mówi, do którego dopisać | pierwszy, „DB-level CHECK constraints”, bo jest ogólny, a drugi należy do sekcji katalogu

### T3

- decision | signature of `formatCountry` and the key | `formatCountry(country, t)` takes a translate function (the provider's `useTranslations()` in the components, `createLocaleTranslator(locale)` for emails/invoice in other tasks) and reads the new key `orders.details.address.countryPoland` (pl "Polska", en "Poland"); only the stored value "Polska" is translated.
- review | Critical by kind | Test 2

### T4

- decision | how the unit seam proves DoD.3-5 though the service test mocks the template | the "en" composite test in order-confirmation.service.test.ts swaps the mocked `OrderConfirmationEmail` for the real one (`vi.importActual`) and renders the `react` passed to `sendEmail` with `@react-email/render`.
- decision | how `Address` gets its language | required prop `locale`; the confirmation passes `order.locale`, `order-status.tsx` passes the literal "pl" (DoD.2), so the status email is unchanged.
- review | Critical by kind | Test 1

### T5

- decision | how the unit seam proves DoD.2-4 though the service test mocks the template | the "en" test swaps the mocked `OrderStatusEmail` for the real one (`vi.importActual`) and renders the `react` passed to `sendEmail`; `beforeEach` now resets the template mock (`mockReset`) so that swap does not leak.
- decision | "admin's request language is pl" (DoD.2/3) | no test mocks the request locale: the service and template only ever receive `order.locale` through `createLocaleTranslator(order.locale)`, never `getLocale()`, so the admin's language cannot reach them.
- Minor | lib/email/templates/order-confirmation.tsx:36 | Comment made false by this task: "mail o zmianie statusu zostaje po polsku", while order-status.tsx now passes `locale={locale}` from the order; the file is outside the task's Files.

### T6

- decision | where the English seller note lives (no `i18n` json in `Files`) | `INVOICE_SELLER_NOTES: Record<Locale, string>` in `invoice-seller.ts`; `INVOICE_SELLER.note` removed. Same for the document language (`DOCUMENT_LANGUAGES`) and the file prefix (`FILE_NAME_PREFIX` in `invoice.service.ts`).
- decision | how the integration test proves texts/amounts/dates of the PDF | PDF text sits in compressed glyph streams, so the download test wraps the real `renderToBuffer` in a `vi.fn` passthrough and walks the document element tree it received; the language is also checked in the bytes (`/Lang (en-GB)`).
- Minor | - | No red run: `blocked/T6.md.red.log` does not exist; the diff holds only integration tests, judged by reading
- Minor | app/orders/[orderNumber]/invoice/route.ts:16 | comment "PDF faktury jako załącznik `faktura-FV-<rok>-<n>.pdf` (R16)" is no longer true for an order in „en”, whose file is `invoice-FV-...pdf`

### T8

- Minor | - | No red run: the log work/blocked/T8.md.red.log does not exist; the tests of the diff are integration tests, judged by reading

### T10

- decision | how the test gets past the Stripe page without paying | it stops after the English submit button of the Stripe payment frame is visible; it never fills the card form, so no payment and no webhook wait
- decision | why the test does not call `placeGuestOrder` from `tests/e2e/helpers/guest-checkout.ts` | that helper uses Polish labels and pays on Stripe, and the task's Files list only the new spec; the product pick, cart and checkout steps are written again in English inside the spec, and the Stripe frame lookup is a local copy of the helper's
- decision | which English Stripe text the test asserts | `Pay` as a whole word in the payment frame's `payment-form-submit-button`; the Polish Stripe page was not opened, so the absence of `Pay` there is not measured

### T11

- decision | language of the new ADR text | English, as the existing ADRs in docs/adr are all in English; the spec and this task file are in Polish
- decision | placement and size of the R24 row in the two older ADRs | one row placed directly under the Status line, with a blank line before it and one after it; git diff therefore shows two added lines per file (the blank separator and the row), and the body text is unchanged
- decision | the link in the R24 rows | relative markdown link to 20261218140000-shop-languages-and-order-locale.md, as the ADRs sit in one directory
- decision | "what changed" wording for R23.6 and R23.7 | stated in the new ADR's Changes paragraph: the two older ADRs keep their decisions (the caller still passes the locale), and only the value passed changes

### T12

- decision | §9.1 strona podziękowania (język opisu w ARCHITECTURE.md) | napis „Dziękujemy za zamówienie” i wpis faktury opisane jako język żądania, bo strona sklepu idzie w języku żądania (R17, poza zakresem: język stron sklepu)
- decision | §16 punkt „next-intl + tłumaczenia EN” Fazy 3 (R26) | oznaczony tak jak inne zrobione punkty tej listy: przekreślenie i „zrobione” z odesłaniem do nowego ADR-a; wiersz tabeli „EN i18n” w §16 zostaje bez zmian, bo R26 wskazuje tylko ten punkt
- decision | §5.5 i diagram ERD (DoD.2, szkic modelu Order) | dopisane pole `locale` z domyślną „pl” i opisem CHECK; §5.4 (lista CHECK-ów) bez zmian, bo task nie wymaga jej poszerzać

### Close

- final review | Minor | lib/email/templates/order-confirmation.tsx:36 | stale comment above `Address`: "mail o zmianie statusu zostaje po polsku", but the status email now passes the order's language (lib/email/templates/order-status.tsx:75 `<Address address={order.shippingAddress} locale={locale} />`, with `locale = order.locale`)
- final review | Minor | app/orders/[orderNumber]/invoice/route.ts:16 | stale comment: "PDF faktury jako załącznik `faktura-FV-<rok>-<n>.pdf` (R16)", but an order in "en" is now downloaded as `invoice-FV-<rok>-<n>.pdf` (features/orders/services/invoice.service.ts:11 `{ pl: "faktura", en: "invoice" }`)

## Phases

Ustalenia wspólne dla faz:

- Panel admina tylko po polsku (I17); treści z bazy po polsku w obu językach (I24); poza zakresem waluty inne niż PLN i tłumaczenie treści produktów (I29).
- Teksty EN pisze build po brytyjsku, użytkownik sprawdza w PR (I28).
- Kod języka w ciasteczku `__dg_locale`: „pl” albo „en”.
- „Język żądania” = język z ciasteczka `__dg_locale`, a bez niego wykryty z `Accept-Language` (I25).

### P1 - next-intl w sklepie, teksty sklepu po angielsku, wykrywanie języka i przełącznik (built)

- next-intl zastępuje `t()` w komponentach serwerowych i klienckich, mailach i usługach; klucze te same; po polsku sklep działa jak dziś (I2-I9, I29, I31).
- Każdy `pl.json` poza `admin.json` dostaje `en.json` z pełnym tłumaczeniem, także regulaminu i polityki prywatności (I23).
- Test zgodności kluczy pl/en i typ `en.json` z `pl.json` (I19).
- Brakujący klucz EN pokazuje tekst PL z ostrzeżeniem w konsoli; `t.has` zamiast porównania z kluczem (I21).
- Przełącznik „PL” / „EN” z menu „Polski”/„English” przed `ThemeToggle`, ciasteczko `__dg_locale` na 1 rok, odświeżenie bieżącej strony; brak pod `/admin` (I22).
- Wykrywanie z `Accept-Language` bez zapisu ciasteczka; `proxy.ts` bez zmian (I25).
- `<html lang>` w bieżącym języku; admin po polsku; `global-error.tsx` zostaje „pl” (I26).
- `playwright.config.ts` z ciasteczkiem `pl`, test e2e wykrywania `Accept-Language: en`; testy unit/integracyjne przez helper z providerem PL (I20, I27).
- Odrzucone opcje: admin w EN; tylko test kluczy; brakujący klucz jako sam klucz; przełącznik bez menu; regulamin tylko PL; tłumaczenie wartości atrybutów; zapis wykrytego języka w ciasteczku przez proxy; drugi przebieg testów w EN; amerykański angielski.

### P2 - Klucze składane w locie w języku żądania; panel admina, maile, pozycje Stripe i faktura PDF po polsku na next-intl (built)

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

### P3 - Formaty EN, tytuły stron, teksty spoza JSON, komunikaty walidacji i testy nowych zachowań (built)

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

### P4 - Język zamówienia (built)

- Nowa kolumna `Order.locale` zapisuje przy składaniu zamówienia język żądania (także gość); istniejące zamówienia dostają w migracji `locale = "pl"` (założenie).
- Potwierdzenie zamówienia (wysyłane z webhooka Stripe `app/api/webhooks/stripe/route.ts:25`, bez ciasteczka klienta) i mail o zmianie statusu (z akcji admina `features/admin/actions/change-order-status.action.ts:42`) idą w języku zamówienia, z tematem i fakturą PDF w załączniku. Decyzja użytkownika (2.1); odrzucone: dodatkowa kolumna `locale` w User aktualizowana przy zmianie języka.
- Mail z resetem hasła idzie w języku żądania, w którym klient poprosił o reset (`features/auth/actions.ts:102`) (2.1).
- Pobierana faktura (`app/orders/[orderNumber]/invoice/route.ts`) zawsze w języku zamówienia; w EN nazwa pliku `invoice-….pdf` (dziś `faktura-…pdf`, `features/orders/services/invoice.service.ts:11`); notka sprzedawcy z `features/orders/invoice-seller.ts` i `language` PDF (`invoice-pdf-document.tsx:138`, dziś `pl-PL`) w tym języku. Decyzja użytkownika (9.1, 8.1); odrzucone: pobierana faktura w języku bieżącego ciasteczka.
- Sesja Stripe Checkout (`features/orders/services/checkout-session.service.ts:27-48`, dziś bez `locale`) dostaje `locale` „pl” albo „en” z języka zamówienia (9.1).
- Nowy test e2e: checkout gościa po angielsku od dodania do koszyka do strony płatności Stripe (5.1).
- Nowy ADR w `docs/adr/` (ciasteczko bez prefiksu w URL, `Accept-Language`, `Order.locale` dla maili, faktury i Stripe, admin tylko po polsku, zastępowanie brakującego klucza tekstem PL); aktualizacja ARCHITECTURE.md §11.2 do tego, co powstało, i oznaczenie punktu „next-intl + tłumaczenia EN” Fazy 3 (§16) jako zrobionego. Decyzja użytkownika (15.1); odrzucone: bez ADR.
- Dziś: User i Order nie mają kolumny języka (`prisma/schema.prisma`); maile do gości idą na `order.email`.
