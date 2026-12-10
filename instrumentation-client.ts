// Next.js 16: instrumentation-client.ts ładuje się raz po załadowaniu HTML, ale jeszcze
// przed hydration React i przed jakąkolwiek interakcją użytkownika. Bliźniak
// instrumentation.ts (sekcja 6, ARCHITECTURE.md) — instaluje globalną mapę błędów Zoda
// po stronie przeglądarki, żeby RHF + zodResolver dostawały JSON {code, params} zamiast
// gołych angielskich komunikatów, i inicjalizuje Sentry dla przeglądarki.
import * as Sentry from "@sentry/nextjs"

import { scrubBreadcrumb, scrubEvent } from "@/lib/observability/sentry-scrub"
import "@/lib/validation/zod-error-map"

// Taka sama polityka jak sentry.server.config.ts: tylko błędy, bez tracingu, Session Replay,
// tunelu i bez użytkownika (w przeglądarce nie ma sesji; zdarzenie łączy z serwerem tag digest).
// Bez NEXT_PUBLIC_SENTRY_DSN SDK nic nie wysyła.
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN || undefined,
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV,
  sendDefaultPii: false,
  tracesSampleRate: 0,
  beforeSend: scrubEvent,
  beforeBreadcrumb: scrubBreadcrumb,
})

// Bez tego eksportu build ostrzega o braku onRouterTransitionStart.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart
