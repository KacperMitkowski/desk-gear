import { createHash, randomBytes } from "node:crypto"

import { env } from "@/env"
import { createLocaleTranslator } from "@/i18n/translator"
import { prisma } from "@/lib/db/prisma"
import { isEmailEnabled, sendEmail } from "@/lib/email/resend"
import { ResetPasswordEmail } from "@/lib/email/templates/reset-password"
import { reportError } from "@/lib/observability/report-error"
import { ROUTES } from "@/lib/routes"

// Token ważny 60 minut (ARCHITECTURE.md §7.6).
const TOKEN_TTL_MS = 60 * 60 * 1000
const TOKEN_BYTES = 32

// Prośba o reset hasła. Raw token (32 losowe bajty, base64url) trafia tylko do linku;
// w bazie leży wyłącznie jego SHA-256 (hex). Brak konta → nic nie zapisujemy (akcja i tak zwraca sukces).
// Email dopasowuje kolumna citext — bez względu na wielkość liter.
// Link idzie mailem przez Resend (tylko gdy jest klucz); poza produkcją zawsze też do konsoli serwera.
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
  if (env.NODE_ENV !== "production")
    console.info(`[password-reset] Link do resetu hasła: ${resetLink}`)
  if (!isEmailEnabled()) return

  // Mail zawsze po polsku, bez względu na język żądania (R6.3).
  const t = createLocaleTranslator("pl")
  try {
    await sendEmail({
      to: email,
      subject: t("auth.resetEmail.subject"),
      react: ResetPasswordEmail({ resetLink }),
    })
  } catch (error) {
    console.error("[password-reset] Nie udało się wysłać maila z linkiem do resetu hasła", error)
    await reportError(error, { source: "password-reset-email" })
  }
}
