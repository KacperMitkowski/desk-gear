import { createHash, randomBytes } from "node:crypto"

import { env } from "@/env"
import { t } from "@/i18n/translate"
import { prisma } from "@/lib/db/prisma"
import { isEmailEnabled, sendEmail } from "@/lib/email/resend"
import { ResetPasswordEmail } from "@/lib/email/templates/reset-password"
import { ROUTES } from "@/lib/routes"

// Token ważny 60 minut (ARCHITECTURE.md §7.6).
const TOKEN_TTL_MS = 60 * 60 * 1000
const TOKEN_BYTES = 32

// Czy link idzie mailem i czy trafia do konsoli serwera. Link jest logowany poza produkcją oraz
// w podglądzie Vercela (VERCEL_ENV=preview buduje się z NODE_ENV=production, ale nie wysyła maili:
// baza podglądu ma prawdziwych klientów). Na produkcji link nigdy nie trafia do logów (R11).
export function decideResetLinkDelivery(input: {
  nodeEnv: string
  vercelEnv: string | undefined
  emailEnabled: boolean
}): { sendEmail: boolean; logLink: boolean } {
  const logLink = input.nodeEnv !== "production" || input.vercelEnv === "preview"
  return { sendEmail: input.emailEnabled, logLink }
}

// Prośba o reset hasła. Raw token (32 losowe bajty, base64url) trafia tylko do linku;
// w bazie leży wyłącznie jego SHA-256 (hex). Brak konta → nic nie zapisujemy (akcja i tak zwraca sukces).
// Email dopasowuje kolumna citext — bez względu na wielkość liter.
// Link idzie mailem przez Resend (tylko gdy jest klucz); poza produkcją i w podglądzie Vercela zawsze też do konsoli serwera.
// Porażka wysyłki jest logowana i połykana — odpowiedź nie może zdradzić, że konto istnieje (R11).
export async function requestPasswordReset(email: string) {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } })
  if (!user) return

  const rawToken = randomBytes(TOKEN_BYTES).toString("base64url")
  const tokenHash = createHash("sha256").update(rawToken).digest("hex")
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MS)

  // Nowa prośba unieważnia wszystkie wcześniejsze linki usera — działa tylko najnowszy.
  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
    prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt } }),
  ])

  const resetLink = `${env.AUTH_URL}${ROUTES.RESET_PASSWORD}?token=${rawToken}`
  const delivery = decideResetLinkDelivery({
    nodeEnv: env.NODE_ENV,
    vercelEnv: process.env.VERCEL_ENV,
    emailEnabled: isEmailEnabled(),
  })
  if (delivery.logLink) console.info(`[password-reset] Link do resetu hasła: ${resetLink}`)
  if (!delivery.sendEmail) return

  try {
    await sendEmail({
      to: email,
      subject: t("auth.resetEmail.subject"),
      react: ResetPasswordEmail({ resetLink }),
    })
  } catch (error) {
    console.error("[password-reset] Nie udało się wysłać maila z linkiem do resetu hasła", error)
  }
}
