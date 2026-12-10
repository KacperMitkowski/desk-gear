// Inicjalizacja Sentry dla runtime Node.js; ładowana z register() w instrumentation.ts.
// DSN czytamy bezpośrednio z process.env: brak DSN (dev, testy, CI) = Sentry nic nie wysyła.
// Tylko błędy: bez tracingu i bez PII. Użytkownika (id + rola) dołącza kod raportujący.
import * as Sentry from "@sentry/nextjs"

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN || undefined,
  environment: process.env.VERCEL_ENV,
  sendDefaultPii: false,
  tracesSampleRate: 0,
})
