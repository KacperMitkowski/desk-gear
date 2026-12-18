# #77 i18n P4 - język zamówienia

Zamówienie pamięta język, w którym je złożono, a maile, faktura PDF i płatność Stripe z niego korzystają. Poprzednia faza: 2026-12-18-12-15-06_i18n-p3-en-formats.

## Goal

Klient, który kupuje w sklepie po angielsku, dostaje maile, fakturę PDF i pozycje płatności Stripe po polsku. Te miejsca mają język ustawiony na stałe na „pl”, a zamówienie nie pamięta, w jakim języku je złożono. Angielskie teksty maili i faktury już istnieją, ale klient ich nie widzi.

## Requirements

- R1: Złożenie zamówienia zapisuje w `Order.locale` język żądania.
  - R1.1: zamówienie zalogowanego klienta
  - R1.2: zamówienie gościa
- R2: Późniejsza zmiana języka w sklepie nie zmienia `Order.locale` złożonego zamówienia.
- R3: `Order.locale` jest wymagane i przyjmuje tylko „pl” albo „en”.
- R4: Zamówienia istniejące przed migracją mają po niej `Order.locale` równe „pl”.
- R5: Zamówienie zapisane bez podania tej kolumny dostaje w bazie stałą wartość domyślną „pl”.
- R6: Pominięcie języka w kodzie składania zamówienia jest błędem wykrywanym przez `tsc`.
- R7: Potwierdzenie zamówienia, wysyłane z webhooka Stripe bez ciasteczka klienta, jest w języku zamówienia; załączoną fakturę opisują R10-R13 i R27. [CHANGED - was: maile biorą stałe „pl”]
  - R7.1: temat
  - R7.2: treść, razem z blokiem adresu
  - R7.3: `lang` w `<Html>`
  - R7.4: kwoty
  - R7.5: daty
  - R7.6: etykiety atrybutów
- R8: Mail o zmianie statusu jest w języku zamówienia, bez względu na język admina, który zmienia status. [CHANGED - was: maile biorą stałe „pl”]
  - R8.1: temat maila o wysyłce
  - R8.2: treść maila o wysyłce
  - R8.3: `lang` maila o wysyłce
  - R8.4: temat maila o doręczeniu
  - R8.5: treść maila o doręczeniu
  - R8.6: `lang` maila o doręczeniu
- R9: Mail z resetem hasła jest w języku żądania, w którym klient poprosił o reset. [CHANGED - was: maile biorą stałe „pl”]
  - R9.1: temat
  - R9.2: treść
  - R9.3: `lang`
- R10: Faktura PDF jest zawsze w języku zamówienia. [CHANGED - was: stałe „pl” w tłumaczu, `formatMoney` i `formatDate`]
  - R10.1: teksty
  - R10.2: kwoty
  - R10.3: daty
  - R10.4: notka sprzedawcy
- R11: `language` dokumentu PDF to „pl-PL” dla zamówienia w „pl” i „en-GB” dla zamówienia w „en”. [CHANGED - was: stałe `language="pl-PL"`]
- R12: Notka sprzedawcy jest w „en” po angielsku, a w „pl” brzmi jak dziś: „Sklep demonstracyjny, dokument nie jest fakturą w rozumieniu przepisów”. [CHANGED - was: notka stała po polsku]
- R13: Plik faktury nazywa się w „pl” `faktura-FV-2027-0001.pdf`, a w „en” `invoice-FV-2027-0001.pdf` (na przykładzie faktury o numerze z tych nazw). [CHANGED - was: `faktura-FV-2027-0001.pdf`]
  - R13.1: pobranie
  - R13.2: załącznik maila
- R14: Sesja Stripe Checkout dostaje `locale` „pl” albo „en” z języka zamówienia, więc polskie zamówienie otwiera polską stronę płatności także w angielskiej przeglądarce. [CHANGED - was: sesja bez `locale`, Stripe bierze język przeglądarki]
  - R14.1: pierwsza płatność
  - R14.2: ponowna płatność
- R15: Etykiety atrybutów w pozycjach Stripe są w języku zamówienia. [CHANGED - was: pozycje płatności Stripe po polsku]
  - R15.1: pierwsza płatność
  - R15.2: ponowna płatność
- R16: Zapisany kraj „Polska” pokazuje się w „en” jako „Poland”, a w „pl” jako „Polska”, według języka zamówienia. [CHANGED - was: kraj pokazywany wprost]
  - R16.1: maile
  - R16.2: faktura PDF
- R17: Zapisany kraj „Polska” pokazuje się w „en” jako „Poland”, a w „pl” jako „Polska”, według języka żądania. [CHANGED - was: kraj pokazywany wprost]
  - R17.1: strona podziękowania
  - R17.2: szczegóły zamówienia
- R18: Panel admina zawsze pokazuje zapisany kraj „Polska” jako „Polska”.
- R19: Każda inna zapisana wartość kraju pokazuje się bez zmian.
- R20: Nowy test e2e przechodzi checkout gościa po angielsku od dodania do koszyka do strony płatności Stripe, bez płacenia, i dowodzi, że język strony pochodzi z zamówienia, a nie z przeglądarki.
  - Given przeglądarka ma język polski, a ciasteczko `__dg_locale` ma „en”
  - When gość przechodzi od dodania do koszyka do strony płatności Stripe
  - Then strona Stripe jest po angielsku
- R21: Helper testów e2e płacący kartą znajduje pola karty i przycisk płatności niezależnie od języka strony Stripe. [CHANGED - was: szuka angielskich etykiet („Card number”, „Pay”)]
- R22: Nowe zachowania w „en” mają testy unit i integracyjne.
  - R22.1: zapis języka zamówienia
  - R22.2: maile
  - R22.3: faktura
  - R22.4: sesja Stripe
  - R22.5: kraj
- R23: Nowy ADR opisuje decyzje o językach sklepu i mówi, co się zmieniło względem dwóch starszych ADR-ów z R24.
  - R23.1: ciasteczko bez prefiksu w URL
  - R23.2: `Accept-Language`
  - R23.3: `Order.locale` dla maili, faktury i Stripe
  - R23.4: admin tylko po polsku
  - R23.5: zastępowanie brakującego klucza EN tekstem PL
  - R23.6: zmiana: kwoty i daty w mailach i fakturze nie są już zawsze po polsku
  - R23.7: zmiana: mail z resetem hasła idzie w języku żądania
- R24: Starszy ADR zachowuje treść i dostaje jeden wiersz z odesłaniem do nowego ADR-a.
  - R24.1: `20261218122320-own-money-date-formatters`
  - R24.2: `20261218110932-synchronous-explicit-locale-translator`
- R25: ARCHITECTURE.md §11.2 opisuje to, co powstało. [CHANGED - was: „Dziś wszystkie wywołania podają `pl`”]
- R26: Punkt „next-intl + tłumaczenia EN” Fazy 3 w ARCHITECTURE.md §16 jest oznaczony jako zrobiony.
- R27: Język faktury PDF według R10-R12 nie zależy od tego, jak się ją dostaje.
  - R27.1: faktura pobierana przez klienta
  - R27.2: faktura pobierana przez admina
  - R27.3: faktura załączona do maila

## Out of scope

- Język stron sklepu: to zawsze język żądania, nie zamówienia.
- Tłumaczenie panelu admina: zostaje po polsku.
- Treści produktów z bazy, w tym nazwy produktów i wartości atrybutów w pozycjach Stripe: zostają po polsku.
- Logi: zostają po polsku.

## Must not change

- Ta sama faktura daje przy każdym pobraniu te same bajty, w obu językach.
- Polska faktura wygląda jak dziś.
- Numer faktury i dane sprzedawcy inne niż notka zostają bez zmian.
- W bazie kraj dostawy jest nadal zapisywany jako „Polska”.
- Podsumowanie checkoutu nadal pokazuje w „en” „Poland” z własnego klucza.
- Strona płatności w sklepie nadal pokazuje tylko numer zamówienia, pozycje, podsumowanie i przycisk ponownej płatności, bez kraju.
- Testy e2e „guest checkout”, „guest checkout with invoice and a separate invoice address” i „admin processes order” działają dalej.
- Polskie asercje w istniejących testach zostają bez zmian.

## Decisions

- D1: Język zamówienia trzyma wymagana kolumna `Order.locale` z wartością domyślną „pl” w bazie (R3, R5). Odrzucone: kolumna bez wartości domyślnej, bo `vercel-build` uruchamia `prisma migrate deploy` przed podmianą wersji aplikacji i stara wersja przez chwilę zapisuje zamówienia bez tej kolumny. Odrzucone też: kolumna `locale` w User aktualizowana przy zmianie języka.
- D2: Pobierana faktura jest w języku zamówienia (R10, R27). Odrzucone: język bieżącego ciasteczka.
- D3: Etykiety atrybutów w pozycjach Stripe są w języku zamówienia (R15). Odrzucone: etykiety zawsze po polsku.
- D4: Kraj jest tłumaczony przy wyświetlaniu w mailach, fakturze i na stronach sklepu (R16, R17). Odrzucone: „Poland” tylko w mailach i fakturze; „Polska” wszędzie.
- D5: Helper płacący kartą nie zależy od języka strony (R21). Odrzucone: helper z polskimi etykietami Stripe.
- D6: Powstaje nowy ADR (R23). Odrzucone: bez ADR.
- D7: Starsze ADR-y dostają tylko wiersz z odesłaniem (R24). Odrzucone: poprawianie zdań w starych ADR-ach; stare ADR-y bez zmian.
- D8: Akcje składania zamówienia i resetu hasła biorą język z `getLocale()` na serwerze, nie z danych wysłanych przez przeglądarkę. [agent]
- D9: Angielską notkę sprzedawcy (R12) pisze build, a użytkownik sprawdza ją w PR. [agent]
- D10: Migracja w czasie budowy idzie na bazę deweloperską Neon, a na produkcję dopiero przy wdrożeniu. [agent]

## Contracts

- Schemat danych: nowa kolumna `Order.locale`, wartości i wartość domyślna według R3 i R5.
- Stripe Checkout: nowy parametr sesji `locale` według R14.

## Constraints

- Testy integracyjne i e2e używają tej samej bazy deweloperskiej Neon, która potrzebuje nowej migracji.
- Lokalnie nie ma Stripe CLI, więc status „Opłacone” z webhooka sprawdza tylko CI; strona płatności Stripe działa też lokalnie.

## Tests

Testy unit i integracyjne obejmują zachowania z R22. Test e2e obejmuje drogę od koszyka do strony płatności Stripe (R20), a istniejące testy e2e z płatnością kartą sprawdzają R21.

## Code

- i18n/en/orders/orders.json | teksty EN maili i faktury (`confirmationEmail`, `statusEmail`, `invoicePdf`) | R7, R8, R10
- i18n/en/auth/password-reset.json | teksty EN maila z resetem hasła (`resetEmail`) | R9
- prisma/schema.prisma | model Order bez języka | R1, R3, R4, R5
- features/orders/types.ts | `PlaceOrderInput` i `OrderView`, oba bez języka | R1, R6, R7, R8, R10, R14
- features/orders/repositories/order.repository.ts:201 | `createPendingOrder`, w tym pliku też `NewOrder` | R1, R6
- features/orders/repositories/order.repository.ts | `findOrderByNumber` i `findOrderById` zwracają `OrderView` bez języka | R7, R8, R10, R14
- features/orders/actions/place-order.action.ts:28 | `placeOrderAction` składa zamówienie przez `placeOrder` | R1
- features/orders/actions/place-order.action.ts:17 | `SHIPPING_COUNTRY`, zapisywane „Polska” | R16, R17, R18
- features/orders/services/order.service.ts | `placeOrder` woła `createPendingOrder` | R1
- features/orders/services/order-confirmation.service.ts:50 | temat potwierdzenia zamówienia | R7
- lib/email/templates/order-confirmation.tsx:63 | `lang` w `<Html>` | R7
- lib/email/templates/order-confirmation.tsx:34 | komponent `Address` z własnym tłumaczem „pl”, używany też w order-status.tsx | R7, R8
- lib/email/templates/order-confirmation.tsx:48 | `Address` pokazuje kraj wprost | R16
- app/api/webhooks/stripe/route.ts:25 | webhook wysyła potwierdzenie, bez ciasteczka klienta | R7
- features/orders/services/order-status-email.service.ts:44 | temat maila o zmianie statusu | R8
- lib/email/templates/order-status.tsx:35,39 | treść i `lang` maila o zmianie statusu | R8
- features/admin/actions/change-order-status.action.ts:42 | admin zmienia status zamówienia | R8
- features/auth/services/request-password-reset.service.ts:40-46 | wysyłka maila z resetem hasła, z tematem | R9
- lib/email/templates/reset-password.tsx:21,23 | treść i `lang` maila z resetem hasła | R9
- features/auth/actions.ts:102 | klient prosi o reset hasła | R9
- app/orders/[orderNumber]/invoice/route.ts | pobieranie faktury | R10, R13, R27
- features/orders/components/invoice-pdf-document.tsx:15 | `const t = createLocaleTranslator("pl")` na poziomie modułu, w pliku też stałe „pl” w `formatMoney`/`formatDate` | R10
- features/orders/components/invoice-pdf-document.tsx:141 | `language="pl-PL"` | R11
- features/orders/components/invoice-pdf-document.tsx:181 | kraj pokazany wprost | R16
- features/orders/invoice-seller.ts:8 | notka sprzedawcy stała po polsku | R12
- features/orders/services/invoice.service.ts:10-12 | nazwa pliku `faktura-….pdf` | R13
- features/orders/services/checkout-session.service.ts:28 | sesja Stripe Checkout bez `locale` | R14
- features/orders/services/checkout-session.service.ts:37 | etykiety atrybutów w pozycjach Stripe | R15
- features/orders/actions/retry-payment.action.ts:31 | ponowna płatność | R14, R15
- features/orders/components/order-shipping-address.tsx:24 | kraj pokazany wprost | R17, R18, R19
- features/orders/components/order-invoice-entry.tsx:54 | kraj pokazany wprost | R17, R18, R19
- tests/e2e/helpers/guest-checkout.ts:47-80 | `payOnStripe` i `stripePaymentFrame` szukają angielskich etykiet | R21
- tests/e2e/checkout.spec.ts | testy „guest checkout” i „guest checkout with invoice and a separate invoice address” | R21
- tests/e2e/admin-orders.spec.ts | test „admin processes order” | R21
- docs/adr/ | katalog ADR-ów, miejsce nowego ADR-a | R23
- docs/adr/20261218122320-own-money-date-formatters.md | starszy ADR bez odesłania | R24
- docs/adr/20261218110932-synchronous-explicit-locale-translator.md | starszy ADR bez odesłania | R24
- ARCHITECTURE.md:2100 | §11.2: „Dziś wszystkie wywołania podają `pl`” | R25
- ARCHITECTURE.md:3157 | §16, Faza 3: punkt „next-intl + tłumaczenia EN” | R26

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

### P4 - Język zamówienia

- Nowa kolumna `Order.locale` zapisuje przy składaniu zamówienia język żądania (także gość); istniejące zamówienia dostają w migracji `locale = "pl"` (założenie).
- Potwierdzenie zamówienia (wysyłane z webhooka Stripe `app/api/webhooks/stripe/route.ts:25`, bez ciasteczka klienta) i mail o zmianie statusu (z akcji admina `features/admin/actions/change-order-status.action.ts:42`) idą w języku zamówienia, z tematem i fakturą PDF w załączniku. Decyzja użytkownika (2.1); odrzucone: dodatkowa kolumna `locale` w User aktualizowana przy zmianie języka.
- Mail z resetem hasła idzie w języku żądania, w którym klient poprosił o reset (`features/auth/actions.ts:102`) (2.1).
- Pobierana faktura (`app/orders/[orderNumber]/invoice/route.ts`) zawsze w języku zamówienia; w EN nazwa pliku `invoice-….pdf` (dziś `faktura-…pdf`, `features/orders/services/invoice.service.ts:11`); notka sprzedawcy z `features/orders/invoice-seller.ts` i `language` PDF (`invoice-pdf-document.tsx:138`, dziś `pl-PL`) w tym języku. Decyzja użytkownika (9.1, 8.1); odrzucone: pobierana faktura w języku bieżącego ciasteczka.
- Sesja Stripe Checkout (`features/orders/services/checkout-session.service.ts:27-48`, dziś bez `locale`) dostaje `locale` „pl” albo „en” z języka zamówienia (9.1).
- Nowy test e2e: checkout gościa po angielsku od dodania do koszyka do strony płatności Stripe (5.1).
- Nowy ADR w `docs/adr/` (ciasteczko bez prefiksu w URL, `Accept-Language`, `Order.locale` dla maili, faktury i Stripe, admin tylko po polsku, zastępowanie brakującego klucza tekstem PL); aktualizacja ARCHITECTURE.md §11.2 do tego, co powstało, i oznaczenie punktu „next-intl + tłumaczenia EN” Fazy 3 (§16) jako zrobionego. Decyzja użytkownika (15.1); odrzucone: bez ADR.
- Dziś: User i Order nie mają kolumny języka (`prisma/schema.prisma`); maile do gości idą na `order.email`.
