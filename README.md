# DeskGear

Sklep z akcesoriami biurkowymi — Next.js 16 + Prisma 7 + Auth.js v5 + PostgreSQL (Neon).

**Production**: `https://<projekt>.vercel.app` _(uzupełnij URL po pierwszym deploy)_

## Database setup (local dev)

Projekt używa **Neon** (managed PostgreSQL 17) dla dev/preview/prod. Lokalny development korzysta z **Neon dev branch** (separate od `main` branch, żeby nie psuć prod-data). CI używa `services: postgres:17` w GitHub Actions.

### Pierwsza konfiguracja

1. **Utwórz konto na Neon** → [console.neon.tech](https://console.neon.tech).
2. **Stwórz nowy projekt** w regionie `eu-central-1` (Frankfurt — najbliższy Warszawie).
3. **Stwórz dev branch**: w Neon dashboard → `Branches` → `New branch` (default `main` zostaje pod produkcję).
4. W Neon UI → dev branch → **Connection Details** skopiuj **dwa** connection stringi:
   - **Pooled connection** (toggle ON, suffix `-pooler` w hoście) → `DATABASE_URL` (runtime aplikacji).
   - **Direct connection** (toggle OFF, bez `-pooler`) → `DIRECT_DATABASE_URL` (Prisma CLI: migrate / studio).

   Pooler nie wspiera session-level operations których `prisma migrate` potrzebuje — stąd dwa osobne URL-e.

5. Skopiuj `.env.example` → `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
6. Wypełnij `.env.local`:
   ```env
   DATABASE_URL=<pooled-connection-string-z-neona>
   DIRECT_DATABASE_URL=<direct-connection-string-z-neona>
   AUTH_SECRET=<openssl rand -base64 32>
   AUTH_URL=http://localhost:3000
   NODE_ENV=development
   ```
7. Zaaplikuj migracje + wygeneruj klienta:
   ```bash
   npm run db:migrate    # uruchamia `prisma migrate dev`, tworzy też extension `citext`
   ```
8. (Opcjonalnie) Przejrzyj tabele:
   ```bash
   npm run db:studio     # otwiera Prisma Studio na http://localhost:5555
   ```

### Codzienne komendy

| Komenda                     | Co robi                                                           |
| --------------------------- | ----------------------------------------------------------------- |
| `npm run dev`               | dev server na http://localhost:3000                               |
| `npm run db:generate`       | regeneruje Prisma client (po zmianie `schema.prisma`)             |
| `npm run db:migrate`        | tworzy + aplikuje nową migrację (`prisma migrate dev --name ...`) |
| `npm run db:migrate:deploy` | aplikuje istniejące migracje (CI / prod)                          |
| `npm run db:studio`         | przeglądarka tabel (GUI)                                          |
| `npm run db:seed`           | uruchamia `prisma/seed.ts`                                        |
| `npm run test`              | wszystkie testy (unit + integration)                              |
| `npm run test:e2e`          | testy Playwright                                                  |
| `npm run typecheck`         | TypeScript bez emit                                               |
| `npm run lint`              | ESLint                                                            |

### Konwencje schematu

- **ID**: `String @id @default(uuid(7)) @db.Uuid` — UUID v7 (sortable, native uuid w PG).
- **DateTime**: `@db.Timestamptz(6)` — timezone-aware, μs precyzja.
- **Email**: `@db.Citext` — case-insensitive (wymaga extension `citext`, auto-tworzona przez Prismę).
- **Naming**: camelCase w Prismie, snake_case w DB (przez `@map` / `@@map`). Wyjątek: Auth.js Prisma adapter-required fields (`refresh_token`, `access_token` itd.) zostają snake_case w Prismie.

## Production deployment (Vercel + Neon)

Production hostuje się na **Vercel** (Hobby tier), DB to **Neon `main` branch** w regionie `eu-central-1` (Frankfurt). Architektura w `ARCHITECTURE.md` sekcja 15.

### Pipeline buildu

Vercel automatycznie używa skryptu `vercel-build` z `package.json` jeśli istnieje (zamiast `build`). Dzięki temu `npm run build` lokalnie i w CI jest czystym `next build` (bez side-effects na DB), a Vercel uruchamia osobny pipeline:

```text
npm ci                                  # install deps
  └── postinstall: prisma generate      # generuje Prisma client
vercel-build:
  ├── prisma migrate deploy             # aplikuje pending migracje na Neon main
  └── next build                        # build aplikacji Next.js
```

Migracje wjeżdżają automatycznie przy każdym deploy. Brak migracji do zaaplikowania = no-op.

**Trade-off**: jeśli `prisma migrate deploy` zaaplikuje migrację i potem `next build` się wywali, prod DB ma już nowy schemat a Vercel nadal serwuje stary kod. Produkcja zachowuje migracje wewnątrz buildu (bez osobnego release stepu), więc to ryzyko nadal istnieje i akceptujemy je dla Phase 0 / Hobby tier. Migracje są natomiast najpierw wykonywane na Neon branch każdego PR (zob. sekcja „Preview deployments (Neon branch per PR)”), zanim trafią na `main`.

### Pierwsza konfiguracja

1. **Połącz repo z Vercel**:
   - Vercel Dashboard → **New Project** → import GitHub repo `desk-gear`
   - Framework preset: **Next.js** (auto-wykrywany)
   - Region: **Frankfurt (fra1)**

2. **Skonfiguruj env vars** (Settings → Environment Variables, Environment: **Production**):

   | Zmienna                 | Wartość                                                                                                                   |
   | ----------------------- | ------------------------------------------------------------------------------------------------------------------------- |
   | `DATABASE_URL`          | Neon `main` branch **pooled** (`-pooler` w hoście)                                                                        |
   | `DIRECT_DATABASE_URL`   | Neon `main` branch **direct** (bez `-pooler`) — dla `prisma migrate`                                                      |
   | `AUTH_SECRET`           | `openssl rand -base64 32` (min. 32 znaki)                                                                                 |
   | `AUTH_URL`              | `https://<projekt>.vercel.app` (uzupełnij po pierwszym deploy)                                                            |
   | `ADMIN_SEED_EMAIL`      | email admina (opcjonalne — tylko na czas pierwszego seedu)                                                                |
   | `ADMIN_SEED_PASSWORD`   | silne hasło ≥ 12 znaków (opcjonalne — tylko na czas pierwszego seedu)                                                     |
   | `RESEND_API_KEY`        | klucz Resend z uprawnieniem **Sending access** (wysyłka maili: reset hasła i potwierdzenie zamówienia)                    |
   | `STRIPE_SECRET_KEY`     | klucz **testowy** Stripe (`sk_test_...`), patrz sekcja „Płatności (Stripe)”                                               |
   | `STRIPE_WEBHOOK_SECRET` | sekret webhooka Stripe (`whsec_...`), ustawiany razem z `STRIPE_SECRET_KEY`                                               |
   | `EMAIL_FROM`            | `Desk Gear <onboarding@resend.dev>` — bez zweryfikowanej własnej domeny dostarcza tylko na adres właściciela konta Resend |

   `ADMIN_SEED_EMAIL` i `ADMIN_SEED_PASSWORD` muszą być ustawione razem (env.ts to wymusza).

3. **Pierwszy deploy** — Vercel triggeruje się automatycznie po push do `main`. Sprawdź logi:
   - `prisma migrate deploy` zaaplikował migracje na Neon
   - `next build` zielony
   - Deployment opublikowany pod `https://<projekt>.vercel.app`

4. **Seed produkcji (jednorazowo)** — uruchom **lokalnie** z prod credentialami w env:

   ```powershell
   $env:DATABASE_URL = "<prod-pooled>"
   $env:DIRECT_DATABASE_URL = "<prod-direct>"
   $env:ADMIN_SEED_EMAIL = "<email>"
   $env:ADMIN_SEED_PASSWORD = "<password>"
   $env:AUTH_SECRET = "<dowolny-32-char>"  # wymagany przez env.ts walidację, niewykorzystywany przez seed
   $env:AUTH_URL = "https://<projekt>.vercel.app"
   npx prisma db seed
   ```

   Seed jest **idempotentny** (`upsert`) — bezpiecznie można uruchomić wielokrotnie.

5. **Test ręczny**:
   - `https://<projekt>.vercel.app/login` → zaloguj jako admin z seeda
   - Po sukcesie redirect na `/account`, email admina widoczny
   - Klik **Wyloguj się** → redirect na `/login`, sesja usunięta

6. **Cleanup po seedingu** (security): po pierwszym logowaniu admina (i ewentualnej zmianie hasła) **usuń `ADMIN_SEED_PASSWORD` z Vercel env**. Hash zostaje w DB; plaintext w panelu Vercela już niepotrzebny.

### Vercel Speed Insights (opcjonalnie)

Włącz w Vercel Dashboard → Project → **Speed Insights** żeby śledzić Core Web Vitals w produkcji. Alternatywnie Chrome DevTools → Lighthouse, target: **Performance ≥ 90** na `/` i `/login`.

## Śledzenie błędów (Sentry)

Aplikacja raportuje nieoczekiwane błędy do Sentry (`@sentry/nextjs`). Konfiguruje ją jedna zmienna, `NEXT_PUBLIC_SENTRY_DSN`: ten sam DSN służy serwerowi i przeglądarce. DSN nie jest sekretem (trafia do bundla klienta).

- **Lokalnie** zmienna jest opcjonalna. Nie ustawiona (lub pusta) = nic nie jest wysyłane do Sentry; dev, testy i CI działają jak dotąd. Ustaw ją w `.env.local` tylko wtedy, gdy chcesz sprawdzić raportowanie na własnym projekcie Sentry.
- **Vercel**: ustaw `NEXT_PUBLIC_SENTRY_DSN` (Settings → Environment Variables) dla środowisk **Production** i **Preview**. Zdarzenia dostają `environment` (`production` albo `preview`): na serwerze z `VERCEL_ENV`, w przeglądarce z `NEXT_PUBLIC_VERCEL_ENV` (zmienne systemowe Vercel, udostępniane automatycznie przy domyślnym „Automatically expose System Environment Variables”).
- **Source maps (opcjonalnie, tylko build na Vercel)**: w Vercel (Settings → Environment Variables) można ustawić trzy zmienne build-time:
  - `SENTRY_AUTH_TOKEN` — token Sentry (Settings → Auth Tokens) z uprawnieniami do release i uploadu source maps. Z tokenem build tworzy release, wysyła source maps do Sentry i usuwa je z publicznego wyniku buildu, więc stack trace'y w Sentry są czytelne, a kod źródłowy nie jest publiczny.
  - `SENTRY_ORG` — slug organizacji w Sentry.
  - `SENTRY_PROJECT` — slug projektu w Sentry.

  Wszystkie trzy są opcjonalne. Bez `SENTRY_AUTH_TOKEN` build lokalny i CI działają jak dotąd; plugin tylko ostrzega i pomija release oraz upload.

- Zdarzenia nie zawierają danych osobowych (`sendDefaultPii: false`). Dodatkowo `beforeSend` usuwa z nich nagłówki, cookies i query string żądania, a `beforeSend` i `beforeBreadcrumb` wycinają tokeny resetu hasła (`token=`) z URL-i i logów (`lib/observability/sentry-scrub.ts`). Nie ma tracingu wydajności, Session Replay ani tunelu (`tunnelRoute`).

## Płatności (Stripe)

Zamówienie jest płacone przez Stripe Checkout, a jego status zmienia webhook `/api/webhooks/stripe`: po opłaceniu sesji (`checkout.session.completed`) zamówienie przechodzi na "Opłacone", a po wygaśnięciu ostatniej sesji (`checkout.session.expired`) zostaje anulowane. Sklep używa własnego konta Stripe w **trybie testowym**; na Production i Preview też idą klucze testowe, więc nic nie obciąża prawdziwych kart.

1. **Konto testowe**: załóż konto na [dashboard.stripe.com](https://dashboard.stripe.com), przełącz na **tryb testowy** i skopiuj klucz tajny (`sk_test_...`) z Developers → API keys.
2. **Zmienne środowiskowe**: `STRIPE_SECRET_KEY` i `STRIPE_WEBHOOK_SECRET` to para opcjonalna: oba albo żadne, a na produkcji wymagane (`env.ts`). Ustaw obie w Vercel (Settings → Environment Variables) dla **Production** i **Preview**, z kluczami testowymi. Lokalnie wpisz je do `.env.local`. Bez `STRIPE_SECRET_KEY` złożenie zamówienia kończy się błędem i nie tworzy zamówienia, więc lokalny dev i e2e potrzebują klucza testowego.
3. **Webhook lokalnie**: bez niego opłacone zamówienie zostaje PENDING. Uruchom `stripe listen --events checkout.session.completed,checkout.session.expired --forward-to localhost:3000/api/webhooks/stripe` (Stripe CLI; nowsze wersje wymagają `--events` przy `--forward-to`); wypisze `whsec_...`, który wpisz jako `STRIPE_WEBHOOK_SECRET` w `.env.local`.
4. **Webhook na produkcji** (jednorazowo): w Stripe Dashboard (tryb testowy) wejdź w Developers → Webhooks → Add endpoint, podaj `https://<domena produkcyjna>/api/webhooks/stripe` i zaznacz zdarzenia `checkout.session.completed` oraz `checkout.session.expired`. Skopiuj **Signing secret** endpointu (`whsec_...`) i ustaw go jako `STRIPE_WEBHOOK_SECRET` w Vercel dla **Production**, potem zrób redeploy. Bez tego opłacone zamówienia na produkcji zostają PENDING, a wygasłe nie oddają zarezerwowanego stocku.
5. **E2E w CI**: dodaj w GitHubie (Settings → Secrets and variables → Actions) sekret `STRIPE_SECRET_KEY` z kluczem testowym. Job e2e przechodzi przez prawdziwą stronę Stripe w trybie testowym (karta `4242 4242 4242 4242`). W jobie e2e `stripe listen` (z `--api-key` z `STRIPE_SECRET_KEY`) przekazuje zdarzenia do aplikacji, a `STRIPE_WEBHOOK_SECRET` to `whsec_...` wypisany przez `stripe listen --print-secret` przy starcie tego joba, a nie sekret z GitHuba.
6. **Preview**: webhook jest zarejestrowany tylko dla domeny produkcyjnej, więc zamówienia na Preview zostają PENDING, nawet po opłaceniu na stronie Stripe. Klucze na Preview ustawiasz jak wyżej (para z `env.ts`).

## Preview deployments (Neon branch per PR)

Każdy PR dostaje preview deployment na Vercel, a jego baza to osobny **Neon branch** `preview/<git-branch>`, utworzony z Neon `main` przez integrację **Neon-Managed** dla Vercel. Preview używa więc kopii bazy produkcyjnej i pozwala przetestować migracje przed merge do `main`.

### Konfiguracja (jednorazowo)

1. **Zainstaluj integrację Neon-Managed w Vercel** i wskaż w niej Neon branch `main` jako źródło dla preview. Nie używaj natywnej integracji z Vercel Marketplace: obie nie mogą działać w jednym projekcie Vercel.
2. **Włącz automatyczne usuwanie branchy** w ustawieniach integracji Neon-Managed. Usunięcie git brancha usuwa wtedy jego branch bazy.
3. **Włącz GitHub „Automatically delete head branches”** (repo → Settings → General). Po merge PR jego git branch znika, a wraz z nim branch bazy preview.

   Ta opcja nie obejmuje PR zamkniętego bez merge. Wtedy usuń jego git branch ręcznie (GitHub: przycisk „Delete branch” w zamkniętym PR) albo usuń branch `preview/<git-branch>` w konsoli Neon (Branches → Delete). Inaczej branch z kopią danych klientów zostaje w Neon.

4. **Preview env vars** (Vercel → Settings → Environment Variables, Environment: **Preview**):

   | Zmienna                                 | Wartość                                                                                  |
   | --------------------------------------- | ---------------------------------------------------------------------------------------- |
   | `AUTH_SECRET`                           | osobna wartość (`openssl rand -base64 32`), różna od produkcyjnej                        |
   | `AUTH_URL`                              | nie ustawiaj: preview wylicza URL z `VERCEL_BRANCH_URL`                                  |
   | `RESEND_API_KEY`                        | nie ustawiaj: preview nie wysyła maili                                                   |
   | `STRIPE_SECRET_KEY`                     | klucz testowy Stripe (`sk_test_...`); ustaw razem z `STRIPE_WEBHOOK_SECRET`              |
   | `STRIPE_WEBHOOK_SECRET`                 | sekret webhooka Stripe (`whsec_...`), ustaw razem z `STRIPE_SECRET_KEY`                  |
   | `EMAIL_FROM`                            | nie ustawiaj                                                                             |
   | `ADMIN_SEED_EMAIL`                      | nie ustawiaj: na preview nie uruchamiamy seedu                                           |
   | `ADMIN_SEED_PASSWORD`                   | nie ustawiaj                                                                             |
   | `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | nie ustawiaj ręcznie: wstrzykuje je integracja Neon-Managed (osobno dla każdego branchu) |

   `DIRECT_DATABASE_URL` **nie może być ustawione w Preview**: Prisma CLI czyta je przed `DATABASE_URL_UNPOOLED`, więc produkcyjna wartość sprawiłaby, że build preview migruje bazę produkcyjną. Jeśli zmienna jest w Vercel dla Preview, usuń ją (zostaw ją tylko dla Production).

5. **Vercel Deployment Protection** dla preview zostaje włączona (domyślnie widzą je tylko zalogowani członkowie zespołu Vercel). Nie wyłączaj jej: preview ma dostęp do danych prawdziwych klientów.

### Jak to działa

- Preview każdego PR działa na własnym branchu bazy `preview/<git-branch>` w Neon, utworzonym z `main`.
- Branch preview to **pełna kopia `main`**, łącznie z prawdziwymi klientami i ich zamówieniami. Seed nie uruchamia się na preview.
- Usunięcie git brancha PR (ręcznie lub automatycznie po merge) usuwa jego branch bazy w Neon. Integracja robi to przy kolejnym deploymencie preview po usunięciu brancha.
- Preview nie wysyła maili (brak `RESEND_API_KEY`), więc reset hasła ani potwierdzenie zamówienia na preview nie trafia do prawdziwych klientów. Link do resetu hasła nie trafia też do logów (token działałby na kopii konta prawdziwego klienta), więc resetu hasła nie da się przetestować na preview.
