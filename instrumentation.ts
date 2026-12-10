// Next.js 16: register() odpala się raz przy starcie aplikacji (node + edge runtime).
// Importujemy globalną mapę błędów Zoda jako side-effect, żeby była zainstalowana zanim
// jakikolwiek schemat zacznie parsować dane. Sentry inicjalizujemy osobnym plikiem dla
// każdego runtime (sentry.server.config.ts / sentry.edge.config.ts).
import { captureRequestError } from "@sentry/nextjs"

export async function register() {
  await import("@/lib/validation/zod-error-map")

  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config")
  } else if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config")
  }
}

// Next.js wywołuje onRequestError przy każdym nieobsłużonym błędzie renderowania React Server
// Components i Route Handlera. Przekazujemy go do Sentry bez zmian.
export function onRequestError(...args: Parameters<typeof captureRequestError>) {
  captureRequestError(...args)
}
