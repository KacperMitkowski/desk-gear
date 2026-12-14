import Stripe from "stripe"

import { env } from "@/env"

let client: Stripe | undefined

// Wspólny klient Stripe z STRIPE_SECRET_KEY (D6). Klucz jest opcjonalny w env.ts, więc klient powstaje
// przy pierwszym wywołaniu; brak klucza rzuca zwykły Error (nie AppError), żeby akcja zwróciła błąd
// serwera z traceId, który trafia do Sentry (R6).
export function getStripeClient(): Stripe {
  if (env.STRIPE_SECRET_KEY === undefined) {
    throw new Error("Stripe nie jest skonfigurowany (STRIPE_SECRET_KEY).")
  }
  client ??= new Stripe(env.STRIPE_SECRET_KEY)
  return client
}
