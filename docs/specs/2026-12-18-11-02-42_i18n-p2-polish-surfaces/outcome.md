# Outcome: #77 i18n P2 - etykiety atrybutów w języku żądania; panel admina, maile, Stripe i PDF po polsku na next-intl

Issue: #77

## Summary

Delivered: Etykiety atrybutów wariantu i „Tak”/„Nie” w pozycjach zamówienia są w języku żądania na stronie zamówienia klienta, płatności i podziękowania (R1, R2). Panel admina (teksty, statusy, atrybuty, błędy, szczegóły zamówienia, tytuły stron) jest po polsku bez względu na język żądania, a kontener panelu ma `lang="pl"` (R3, R4, R5). Maile (tematy i treści), etykiety w pozycjach Stripe i faktura PDF są po polsku na nowym synchronicznym tłumaczu `createLocaleTranslator` z i18n/translator.ts; brakujący klucz zwraca sam klucz (R6, R7). Stary moduł `t()` jest usunięty, ARCHITECTURE.md §11.2 opisuje nowego tłumacza (R8, R9). Jest test Playwright polskiego panelu przy `__dg_locale=en` (R10). Wszystkie 16 zadań ma status done.
Not delivered: none
Spec drift: R5 „czytnik ekranu nie czyta polskiego tekstu panelu po angielsku": `lang="pl"` jest na kontenerze, ale okno potwierdzenia anulowania i listy rozwijane renderują się przez portal do `<body>`, więc przy „en” ich polski tekst stoi pod `<html lang="en">`. R10.3 „numery `ORD-000000`": seed nie ma takiego numeru, test używa `ORD-000001` (status „Oczekuje na płatność”).
Next: Weryfikacja testów nie przebiegła (facts: tests SKIP), więc pełny przebieg Vitest, testów integracyjnych i Playwright jest do wykonania. Trzy uwagi Minor z końcowego przeglądu zostają: ARCHITECTURE.md:440 nadal wymienia usunięty `translate.ts`; tytuł testu w i18n/request.test.ts:107 nadal wskazuje panel admina jako użytkownika `requestLocale`; `lang="pl"` nie obejmuje portali (alert-dialog, select). Drobna uwaga z T1: `overlay()` w i18n/translator.ts nie ma testu i powiela `overlayEnglish` z i18n/request.ts. Pamięć projektu była 6 bajtów ponad limit, writer uruchomiony ponownie.

## Tasks

- T1 - Synchroniczny tłumacz z jawnie podanym językiem: done d348055
- T2 - Etykiety atrybutów w pozycjach zamówienia w języku żądania: done 299363c
- T3 - Nawigacja panelu na next-intl i kontener z lang="pl": done f1b147b
- T4 - Pulpit panelu na nowym tłumaczu: done 0e80476
- T5 - Lista zamówień w panelu na next-intl: done 54087a7
- T6 - Szczegóły zamówienia w panelu na next-intl: done 8ab7513
- T7 - Lista produktów w panelu na next-intl: done b31eb11
- T8 - Formularz produktu w panelu na next-intl: done 78dfa04
- T9 - Mail z potwierdzeniem zamówienia na nowym tłumaczu: done be9d7ef
- T10 - Mail o zmianie statusu na nowym tłumaczu: done 3d4349f
- T11 - Mail z resetem hasła na nowym tłumaczu: done 273401c
- T12 - Etykiety atrybutów w pozycjach Stripe z nowego tłumacza: done e5ed3d2
- T13 - Faktura PDF na nowym tłumaczu: done 8d8dc89
- T14 - Testy importujące stare t() na nowym tłumaczu: done b4f190d
- T15 - Test Playwright polskiego panelu przy języku en: done 76eb142
- T16 - Usunięcie starego t() i opis nowego tłumacza: done b4124be

## Notes

### T1

- decision | name and shape of the D4 function | `createLocaleTranslator(locale: "pl" | "en"): (key, params?) => string` exported from i18n/translator.ts (type `LocaleTranslator`, same shape as `Translate`); memoised per locale.
- decision | EN fallback in the new translator | EN is overlaid on PL silently (no console.warn, unlike i18n/request.ts), so admin keys and any key missing in EN return the PL text; both MISSING_MESSAGE and INSUFFICIENT_PATH are silenced.
- Minor | i18n/translator.ts:15 | `overlay()` (EN nałożone na PL) is needed by no DoD clause and has no test: `messagesEn` is typed `Omit<Messages, "admin">`, so `tsc` already guarantees every other key and only `admin.*` with "en" reaches the PL fallback; it also repeats `overlayEnglish` of i18n/request.ts:17. No call of this phase passes "en" (D4).

### T2

- decision | OrderItems cannot call useErrorTranslator (file "use client"), and formatVariantAttributes still defaults to the PL `t` (D7 not in this task's Files) | OrderItems builds a local Translate from useTranslations() (t.has + string check, else the key) and passes it explicitly
- decision | D8 second comment (requestLocale example in i18n/request.ts) | not edited: i18n/request.ts is outside T2 Files and DoD.4 names only order-status-history.tsx; left for the task that owns request.ts

### T4

- decision | module-level tłumacz w plikach pulpitu | each of the 5 files holds `const t = createLocaleTranslator("pl")` (memoised in T1), so page metadata and components need no request context or provider; `formatVariantAttributes` in dashboard.data.ts gets it explicitly.

### T5

- decision | filters test rerender | AdminOrdersFilters test wraps page() in NextIntlClientProvider (pl) itself, because RTL rerender drops the wrapper of renderWithIntl; empty-state test uses renderWithIntl.

### T15

- decision | numer zamówienia z seeda (DoD.4, R10.3 „ORD-000000”) | ORD-000001: seed tworzy ORD-000001..ORD-000008 (ORD-000000 nie istnieje); ORD-000001 ma status PENDING, więc nazwa „Oczekuje na płatność”, a lista sprawdza ją przez `?q=ORD-000001`.
- decision | komenda Verify | dodano `--reporter=list`: reporter „html” z configu nie drukuje podsumowania runnera, a bez niego log byłby nieczytelny jako przebieg (test-run.md).
- decision | etykiety pól formularza produktu | etykiety wymaganych pól mają gwiazdkę („Nazwa _”, „Slug _”), więc `getByLabel("Nazwa")` i `getByLabel("Slug")` dopasowują fragment; „Marka” bez gwiazdki dopasowana dokładnie.
- decision | limit czasu testu | `test.setTimeout(120_000)`: pięć stron panelu w dev kompiluje się przy pierwszym wejściu; domyślne 30 s nie wystarczało (pierwszy run padł na limicie).

### Close

- final review | Minor | ARCHITECTURE.md:440 | the repository tree still lists the deleted module: `translate.ts        # helper t(key, params)`; the file is now `i18n/translator.ts` (`createLocaleTranslator(locale)`)
- final review | Minor | i18n/request.test.ts:107 | the test title still names the admin panel as the user of `requestLocale`: `(panel admina zostaje po polsku)`; the build removed that same stale example from the comment in i18n/request.ts (D8), the panel does not use `requestLocale`
- final review | Minor | app/admin/layout.tsx:39 | `lang="pl"` sits on the container as R5 asks, but the cancel confirmation and the select lists render outside it through a portal to `<body>` (components/ui/alert-dialog.tsx:47 `<AlertDialogPortal>`, components/ui/select.tsx:61 `<SelectPrimitive.Portal>`), so with "en" their Polish text still stands under `<html lang="en">`
- memory | 6 bytes over the limit, the writer dispatched once more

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
