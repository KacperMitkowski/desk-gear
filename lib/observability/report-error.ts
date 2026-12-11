import * as Sentry from "@sentry/nextjs"

import { auth } from "@/lib/auth/auth"

// Wysyła błąd do Sentry z podanymi tagami. Jako użytkownika dołącza wyłącznie id i rolę
// z sesji (bez e-maila, imienia i IP). Awaria odczytu sesji nie blokuje raportu ani nie rzuca.
export async function reportError(error: unknown, tags: Record<string, string>): Promise<void> {
  let user: { id: string; role: string } | undefined
  try {
    const session = await auth()
    if (session?.user) user = { id: session.user.id, role: session.user.role }
  } catch {
    user = undefined
  }

  try {
    Sentry.captureException(error, { tags, ...(user ? { user } : {}) })
  } catch {
    // raportowanie nigdy nie może zmienić wyniku wywołującego
  }

  // Na Vercelu (Node) funkcja zamarza po odpowiedzi, więc bez flush zdarzenie może zginąć.
  if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
    try {
      await Sentry.flush(2000)
    } catch {
      // jw.
    }
  }
}
