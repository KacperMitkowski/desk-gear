import type { NextConfig } from "next"
import { withSentryConfig } from "@sentry/nextjs"
import createNextIntlPlugin from "next-intl/plugin"

// Wymusza walidację env (@t3-oss/env-nextjs) przy `next build` / `next dev`.
// Brak DATABASE_URL / AUTH_SECRET / AUTH_URL → build pada z czytelnym błędem.
import "./env"

// Konfiguracja żądania next-intl (język z ciasteczka/nagłówka, komunikaty) leży w i18n/request.ts.
const withNextIntl = createNextIntlPlugin("./i18n/request.ts")

const nextConfig: NextConfig = {
  // Zdjęcia produktów wgrane do UploadThing (R13): adresy `https://<appId>.ufs.sh/f/<key>`. Zdjęcia z `public/products/`
  // są lokalne i nie potrzebują wpisu.
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.ufs.sh", pathname: "/f/**" }],
  },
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
export default withSentryConfig(withNextIntl(nextConfig), {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  telemetry: false,
})
