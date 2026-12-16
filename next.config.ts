import type { NextConfig } from "next"
import { withSentryConfig } from "@sentry/nextjs"

// Wymusza walidację env (@t3-oss/env-nextjs) przy `next build` / `next dev`.
// Brak DATABASE_URL / AUTH_SECRET / AUTH_URL → build pada z czytelnym błędem.
import "./env"

const nextConfig: NextConfig = {
  // PDF faktury czyta font Roboto z dysku ścieżką liczoną w runtime, której śledzenie plików nie widzi:
  // dołączamy fonty jawnie do funkcji route'a pobrania (D6) i webhooka Stripe, który generuje PDF do maila.
  outputFileTracingIncludes: {
    "/orders/[orderNumber]/invoice": ["./features/orders/fonts/*.ttf"],
    "/api/webhooks/stripe": ["./features/orders/fonts/*.ttf"],
  },
}

// Source maps są wysyłane do Sentry tylko, gdy ustawiony jest SENTRY_AUTH_TOKEN; bez niego
// plugin ostrzega i pomija release oraz upload. Po uploadzie SDK usuwa source maps z buildu
// (domyślne zachowanie, nie nadpisujemy go), więc kod źródłowy nie jest publiczny.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  telemetry: false,
})
