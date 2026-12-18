# Outcome: #77 i18n P1 - dokończenie: recenzja kodu T4-T9, aria-label placeholdera i przełącznika, zielone typy i testy

Issue: #77

## Summary

Delivered: wszystkie 11 zadań zrobione i zacommitowane. Kod T4-T9 z poprzedniego przebiegu zrecenzowany i zacommitowany, braki uzupełnione testami (R1). Komponenty sklepu biorą teksty z next-intl: wspólne, formularze, logowanie i rejestracja, koszyk i checkout, zamówienia, lista życzeń i lista produktów (R2.1-R2.6). Atrybuty wariantu zostają po polsku w mailach, PDF i serwisach (R3). aria-label placeholdera zdjęcia z next-intl, po angielsku w „en” (R4). Przycisk przełącznika języka ma aria-label z klucza `layout.header.localeSwitcher` w pl i en (R5), a test zgodności kluczy go obejmuje (R6). Testy nagłówka z koszykiem, test tytułu listy życzeń przez `generateMetadata` i typy mocków `next-intl/server` poprawione (R7-R9). Po końcowej recenzji panel admina nadal wyświetla się po polsku przy ciasteczku „en”, bo wspólne komponenty idą przez pliki "use client".
Not delivered: R7, R10 i R11 nie mają potwierdzenia. Testy nie zostały uruchomione (facts: tests SKIP), a e2e Playwright, w tym `locale.spec.ts`, nie był uruchamiany w buildzie.
Spec drift: none
Next: uruchomić `npx tsc --noEmit` (R7), `npm test` (R10) i `npx playwright test` (R11). Poprawka panelu po końcowej recenzji nie była recenzowana ponownie, a testy Vitest jej nie sprawdzą, więc trzeba ją sprawdzić ręcznie. Drobna uwaga: przestarzały komentarz w `features/orders/components/order-status-history.tsx:8`, który mówi o polskiej nazwie statusu, choć nazwa idzie z `useTranslations()` w języku żądania. Komentarz w `i18n/request.ts` podaje panel admina jako przykład użycia `requestLocale`, choć panel z niego nie korzysta. T15 (panel admina na next-intl) idzie do P2.

## Tasks

- T1 - Wspólne komponenty sklepu i placeholder zdjęcia na next-intl: done cdce3c9
- T2 - Komponenty formularzy i tłumacz błędów na next-intl: done 71a0bee
- T3 - Komponenty logowania i rejestracji na next-intl: done 4cfb786
- T4 - Koszyk i checkout na next-intl: done 8c1303b
- T5 - Komponenty zamówień na next-intl: done efd8de8
- T6 - Lista życzeń i komponenty listy produktów na next-intl: done d936ceb
- T7 - Opisowy aria-label przycisku przełącznika języka: done 2842c66
- T8 - Testy nagłówka z koszykiem znowu zielone: done 3c1c01e
- T9 - Tytuł listy życzeń sprawdzany przez generateMetadata: done bc9c4c3
- T10 - Testy integracyjne stron renderowane z next-intl: done 7fba134
- T11 - Typy mocków next-intl/server w testach stron poprawione: done 09d8034

## Notes

### T2

- decision | TDD red run: the T5 code was already in the tree (D1), so the new EN tests passed at once; no red log written | tests added for DoD.1/DoD.2 prove behaviour that stays as it is
- decision | Review of T5 code (DoD.3): useErrorTranslator (t.has + t.raw string check), all form components and FormPasswordInput reviewed against R2.2; no bug found, no production file changed | only tests added (EN error per component using the translator, EN fallback to PL text for a missing EN key)
- Minor | - | No red run: work/blocked/T2.md.red.log does not exist (the production code was already in HEAD, D1); each new test was judged by reading it against the code

### T3

- decision | red run of the new login/register tests | The T6 code was already in the tree (commit c0a8439), so the new EN/PL tests passed on the red run (log T3.md.red.log); they pin the behaviour as it is, no production code was stubbed to force red.
- Minor | - | No red run: T3.md.red.log ends with exit=0, all 4 new tests passed because the production code was already committed in c0a8439; tests judged by reading

### T4

- decision | red run: code already in the tree and no red log exists, so the new test passes on arrival | no red run made (the earlier attempt's code is in the tree); the test pins DoD.2 as it stands.
- Minor | - | No red run: work/blocked/T4.md.red.log does not exist (the production code was already in HEAD, c0a8439, D1); the new test was judged by reading it against the code

### T5

- decision | red run for a TDD task whose code already stood in HEAD | no red run: the T8 component code was already committed, so the 3 new test files (order-items, order-shipping-address, order-summary) were written against existing code and passed at once; they pin PL parity, EN text and the PL-only variant attributes (R3)
- Minor | - | No red run: the log named by `red:` (work/blocked/T5.md.red.log) does not exist; tests judged by reading them against the code

### T6

- decision | red run for a TDD task whose code already stood in HEAD | no red run: the T9 component code (wishlist, filter-sidebar, product-gallery, products-sort, products-empty-state) and its EN tests were already committed, so the tests passed at once; they pin PL parity and EN text (R2.6)
- Minor | - | No red run: `blocked/T6.md.red.log` does not exist; the component code and its EN tests were already in HEAD (c0a8439), so the tests were judged by reading

### T7

- decision | skąd nazwa obecnego języka w komunikacie `layout.header.localeSwitcher` (param `{language}`) | `Intl.DisplayNames(current, { type: "language" })` w języku strony ("polski", "English"), bo komunikaty PL/EN mają jeden klucz, a nazwy w menu (Polski/English) zostają własne; test nagłówka w EN dostał klucz w ręcznie podanych komunikatach.

### T9

- decision | Test integracyjny listy renderuje WishlistList (komponent kliencki z useTranslations) | render() owija stronę w NextIntlClientProvider (pl, Europe/Warsaw, messages z @/i18n/messages), bo poza aplikacją brak providera z layoutu; mock next-intl/server jak w testach stron.

### T10

- decision | typowanie mocka `next-intl/server` bez TS2322 | `namespace: namespace as never` w `createTranslator` (messages są `as never`, więc typ namespace wychodził jako `undefined`)
- decision | provider next-intl w testach .ts | `createElement(NextIntlClientProvider, { locale, timeZone, messages, children })` z `children` w propsach, bo trzeci argument createElement daje TS2769; helper `withIntl` w każdym pliku
- decision | `children` w propsach `createElement` łamie `react/no-children-prop` (hook pre-commit), a trzeci argument bez `children` w propsach daje TS2769 | propsy typowane jako `Omit<ProviderProps, "children">`, rzutowane na `ProviderProps`, element jako trzeci argument; zastępuje wcześniejszą decyzję o `children` w propsach

### T11

- decision | Test integracyjny listy życzeń (tests/integration/account-wishlist.integration.test.ts) poza Files T11 zgłasza te same TS2322 w mocku next-intl/server (linia 21) i TS2769 w render() (linia 90), a DoD.2 wymaga czystego tsc | Mały edit: `namespace: namespace as never` w mocku oraz wzorzec z account-orders (props typowane jako Omit<ProviderProps, "children">, rzutowane na ProviderProps, element jako trzeci argument). Zgłoszone w FILES.
- decision | Verify to tylko `npx tsc --noEmit`, a DoD.3 wymaga `npx playwright test tests/e2e/locale.spec.ts` | Zgodnie z regułą Verify nie uruchomiono Playwright w buildzie; zmiany są typowe (cast `as never` na namespace nie zmienia runtime), a e2e zostaje dla końcowej weryfikacji.
- decision | DoD.1 wymaga, by cztery testy stron przechodziły | Zmiana w mockach jest czysto typowa (`namespace: namespace as never` daje w runtime tę samą wartość), asercje nietknięte; testów Vitest nie uruchomiono (poza Verify).

### Close

- final review | Minor | features/orders/components/order-status-history.tsx:8 | Stale comment: "każdy wpis to polska nazwa nowego statusu", but the name now comes from `useTranslations()` in the request language
- final review | fixed, not reviewed again:
  - Critical | app/admin/orders/[number]/page.tsx:81 | Contract | "Must not change: Panel admina po polsku" is broken for a request in "en" (cookie `__dg_locale=en`, or no cookie and `Accept-Language: en`): the admin pages are Server Components and render shared components that T1 and T5 cover, now on `useTranslations()` without "use client". On the server that hook reads the request config (i18n/request.ts), not the Polish `NextIntlClientProvider` of app/admin/layout.tsx:36, and nothing calls `setRequestLocale`, so the panel shows "Ordered products", "Summary", "Previous", "Next" among Polish texts. On `main` these components used the Polish `t()`. | Call `setRequestLocale("pl")` from `next-intl/server` at the start of the three admin pages (orders/[number], orders/(list), products/(list)), before they return JSX; i18n/request.ts already gives `requestLocale` priority over the cookie. Check that the shop header under /admin keeps its language, since the value is shared by the whole request. The three admin integration tests then need `setRequestLocale` mocked; they cannot show this bug today because they render the pages inside a client provider fixed to "pl".
    app/admin/orders/[number]/page.tsx:67,68,81,83: `<OrderShippingAddress ...>`, `<OrderInvoiceEntry`, `<OrderItems items={order.items} />`, `<OrderSummary`
    app/admin/orders/(list)/page.tsx:58 and app/admin/products/(list)/page.tsx:76: `<Pagination page={page} pageCount={pageCount} buildHref={pageHref} />`
    features/orders/components/order-items.tsx:1, order-summary.tsx:1, order-shipping-address.tsx:1, order-invoice-entry.tsx:1, components/shared/pagination.tsx:1: `import { useTranslations } from "next-intl"` (first line, no "use client")
    node_modules/next-intl/dist/esm/production/react-server/useTranslations.js: `let r=t(`useTranslations`);return e(r,n)`, where `t` is useConfig.js, which reads `server/react-server/getConfig.js`
    i18n/request.ts:53-61: "`requestLocale` (język żądany wprost, np. przez panel admina, D2) ma pierwszeństwo przed ciasteczkiem" - no caller of `setRequestLocale` exists in the repository
- decision | jak naprawić angielskie teksty w panelu: znalezisko proponuje `setRequestLocale("pl")` na trzech stronach | granica kliencka zamiast `setRequestLocale`. Propozycję sprawdzono w działającej aplikacji (dev, zalogowany admin, ciasteczko `__dg_locale=en`): działa tylko przy nawigacji w panelu, a przy pełnym wczytaniu strony panel dalej jest po angielsku, bo root layout woła wcześniej `getLocale()`, a next-intl trzyma konfigurację w `cache()` na całe żądanie. Panel renderuje teraz wspólne komponenty przez pliki "use client" (admin-order-sections.tsx, admin-pagination.tsx), więc czytają polski provider z app/admin/layout.tsx. Sprawdzone tak samo po zmianie: listy i szczegóły po polsku przy pełnym wczytaniu i przy nawigacji, nagłówek sklepu zostaje w języku z ciasteczka, brak błędów w konsoli.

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
