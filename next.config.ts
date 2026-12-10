import type { NextConfig } from "next"
import { withSentryConfig } from "@sentry/nextjs"

// Wymusza walidację env (@t3-oss/env-nextjs) przy `next build` / `next dev`.
// Brak DATABASE_URL / AUTH_SECRET / AUTH_URL → build pada z czytelnym błędem.
import "./env"

const nextConfig: NextConfig = {
  /* config options here */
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
