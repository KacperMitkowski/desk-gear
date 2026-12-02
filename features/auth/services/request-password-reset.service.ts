import { createHash, randomBytes } from "node:crypto"

import { prisma } from "@/lib/db/prisma"

// Token ważny 60 minut (ARCHITECTURE.md §7.6).
const TOKEN_TTL_MS = 60 * 60 * 1000
const TOKEN_BYTES = 32

// Prośba o reset hasła. Raw token (32 losowe bajty, base64url) trafia tylko do linku;
// w bazie leży wyłącznie jego SHA-256 (hex). Brak konta → nic nie zapisujemy (akcja i tak zwraca sukces).
// Email dopasowuje kolumna citext — bez względu na wielkość liter.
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
}
