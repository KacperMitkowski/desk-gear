// Inicjalizacja Sentry dla edge runtime; ładowana z register() w instrumentation.ts.
// Taka sama konfiguracja jak sentry.server.config.ts: tylko błędy, bez tracingu i bez PII.
import * as Sentry from "@sentry/nextjs"

import { scrubBreadcrumb, scrubEvent } from "@/lib/observability/sentry-scrub"

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN || undefined,
  environment: process.env.VERCEL_ENV,
  sendDefaultPii: false,
  tracesSampleRate: 0,
  // Bez nagłówków, cookies i tokenów resetu hasła w zdarzeniach (sendDefaultPii ich nie usuwa).
  beforeSend: scrubEvent,
  beforeBreadcrumb: scrubBreadcrumb,
})
