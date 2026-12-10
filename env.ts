import { createEnv } from "@t3-oss/env-nextjs"
import { z } from "zod"

// W podglądzie Vercela (VERCEL_ENV=preview) brak AUTH_URL oznacza stały adres gałęzi PR-a,
// żeby linki resetu hasła i potwierdzeń zamówień wskazywały na podgląd. Jawne AUTH_URL ma
// pierwszeństwo, a poza podglądem AUTH_URL zostaje wymagane. Pusty ciąg liczy się jak brak.
function resolveAuthUrl(): string | undefined {
  if (process.env.AUTH_URL) return process.env.AUTH_URL
  if (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_BRANCH_URL) {
    return `https://${process.env.VERCEL_BRANCH_URL}`
  }
  return undefined
}

export const env = createEnv({
  server: {
    DATABASE_URL: z.url(),
    DIRECT_DATABASE_URL: z.url().optional(),
    DATABASE_URL_UNPOOLED: z.url().optional(),
    AUTH_SECRET: z.string().min(32),
    AUTH_URL: z.url(),
    ADMIN_SEED_EMAIL: z.email().optional(),
    ADMIN_SEED_PASSWORD: z.string().min(12).optional(),
    RESEND_API_KEY: z.string().min(1).optional(),
    EMAIL_FROM: z.string().min(1).optional(),
    // Stripe (#73): opcjonalne razem (klucz + webhook secret) — bez nich checkout
    // nie przekieruje do płatności. Na produkcji wymagane (patrz superRefine).
    STRIPE_SECRET_KEY: z.string().min(1).optional(),
    STRIPE_WEBHOOK_SECRET: z.string().min(1).optional(),
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  },
  client: {
    NEXT_PUBLIC_SENTRY_DSN: z.url().optional(),
  },
  runtimeEnv: {
    DATABASE_URL: process.env.DATABASE_URL,
    DIRECT_DATABASE_URL: process.env.DIRECT_DATABASE_URL,
    DATABASE_URL_UNPOOLED: process.env.DATABASE_URL_UNPOOLED,
    AUTH_SECRET: process.env.AUTH_SECRET,
    AUTH_URL: resolveAuthUrl(),
    ADMIN_SEED_EMAIL: process.env.ADMIN_SEED_EMAIL,
    ADMIN_SEED_PASSWORD: process.env.ADMIN_SEED_PASSWORD,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM,
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
    STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
    NODE_ENV: process.env.NODE_ENV,
  },
  emptyStringAsUndefined: true,
  // ADMIN_SEED_EMAIL i ADMIN_SEED_PASSWORD muszą być ustawione razem — ustawienie tylko jednego
  // po cichu wyłączyłoby admin seed (prisma/seed.ts), co jest łatwą do przeoczenia pomyłką.
  createFinalSchema: (shape) =>
    z.object(shape).superRefine((value, ctx) => {
      const emailSet = value.ADMIN_SEED_EMAIL !== undefined
      const passwordSet = value.ADMIN_SEED_PASSWORD !== undefined
      if (emailSet !== passwordSet) {
        const message =
          "ADMIN_SEED_EMAIL i ADMIN_SEED_PASSWORD muszą być ustawione oba naraz (albo żadne)."
        ctx.addIssue({ code: "custom", message, path: ["ADMIN_SEED_EMAIL"] })
        ctx.addIssue({ code: "custom", message, path: ["ADMIN_SEED_PASSWORD"] })
      }

      // RESEND_API_KEY i EMAIL_FROM muszą być ustawione razem, a na produkcji są obowiązkowe —
      // bez nich link do resetu hasła nigdy nie dotarłby do użytkownika. Podgląd Vercela
      // (VERCEL_ENV=preview) buduje się z NODE_ENV=production, ale nie wysyła maili (baza
      // podglądu zawiera prawdziwych klientów), więc para jest tam opcjonalna; reguła "oba albo
      // żadne" obowiązuje także w podglądzie.
      const resendKeySet = value.RESEND_API_KEY !== undefined
      const emailFromSet = value.EMAIL_FROM !== undefined
      const isPreview = process.env.VERCEL_ENV === "preview"
      const productionMissing =
        value.NODE_ENV === "production" && !isPreview && !(resendKeySet && emailFromSet)
      if (resendKeySet !== emailFromSet || productionMissing) {
        const message =
          value.NODE_ENV === "production" && !isPreview
            ? "RESEND_API_KEY i EMAIL_FROM są wymagane na produkcji."
            : "RESEND_API_KEY i EMAIL_FROM muszą być ustawione oba naraz (albo żadne)."
        ctx.addIssue({ code: "custom", message, path: ["RESEND_API_KEY"] })
        ctx.addIssue({ code: "custom", message, path: ["EMAIL_FROM"] })
      }

      // #73: STRIPE_SECRET_KEY i STRIPE_WEBHOOK_SECRET opcjonalne razem; na produkcji
      // (poza podglądem) wymagane — bez nich sklep nie przyjmie płatności.
      const stripeKeySet = value.STRIPE_SECRET_KEY !== undefined
      const stripeHookSet = value.STRIPE_WEBHOOK_SECRET !== undefined
      const stripeProdMissing =
        value.NODE_ENV === "production" && !isPreview && !(stripeKeySet && stripeHookSet)
      if (stripeKeySet !== stripeHookSet || stripeProdMissing) {
        const message =
          value.NODE_ENV === "production" && !isPreview
            ? "STRIPE_SECRET_KEY i STRIPE_WEBHOOK_SECRET są wymagane na produkcji."
            : "STRIPE_SECRET_KEY i STRIPE_WEBHOOK_SECRET muszą być ustawione oba naraz (albo żadne)."
        ctx.addIssue({ code: "custom", message, path: ["STRIPE_SECRET_KEY"] })
        ctx.addIssue({ code: "custom", message, path: ["STRIPE_WEBHOOK_SECRET"] })
      }
    }),
})
