import { createHash } from "node:crypto"

import { hash } from "bcryptjs"

import { prisma } from "@/lib/db/prisma"
import { AppError } from "@/lib/errors/app-error"

// Salt rounds = 12 — tak samo jak przy rejestracji (register.service.ts).
const SALT_ROUNDS = 12

// W bazie leży SHA-256 (hex) raw tokenu z linku (format z request-password-reset.service.ts).
function hashToken(rawToken: string) {
  return createHash("sha256").update(rawToken).digest("hex")
}

// Token ważny = istnieje rekord o tym hashu, jeszcze nie wygasł (expiresAt > teraz) i nie był użyty.
// Jedno źródło warunków dla sprawdzenia na stronie i dla samego resetu.
function validTokenWhere(rawToken: string, now: Date) {
  return { tokenHash: hashToken(rawToken), usedAt: null, expiresAt: { gt: now } }
}

// Sprawdzenie tokenu przy wejściu na /reset-password — nieznany, wygasły i zużyty dają false.
export async function isResetTokenValid(rawToken: string): Promise<boolean> {
  const token = await prisma.passwordResetToken.findFirst({
    where: validTokenWhere(rawToken, new Date()),
    select: { id: true },
  })
  return token !== null
}

// Reset hasła jedną transakcją: zużycie tokenu, nowy hash hasła, usunięcie pozostałych tokenów usera.
// Token "zajmujemy" warunkowym updateMany — przy dwóch równoległych submitach tym samym tokenem
// drugi zobaczy usedAt != null (blokada wiersza) i dostanie INVALID_RESET_TOKEN, a transakcja się wycofa.
export async function resetPassword({ token, password }: { token: string; password: string }) {
  const now = new Date()
  const passwordHash = await hash(password, SALT_ROUNDS)

  await prisma.$transaction(async (tx) => {
    const claimed = await tx.passwordResetToken.updateMany({
      where: validTokenWhere(token, now),
      data: { usedAt: now },
    })
    if (claimed.count !== 1) throw new AppError("INVALID_RESET_TOKEN")

    const { id, userId } = await tx.passwordResetToken.findUniqueOrThrow({
      where: { tokenHash: hashToken(token) },
      select: { id: true, userId: true },
    })
    await tx.user.update({ where: { id: userId }, data: { passwordHash } })
    await tx.passwordResetToken.deleteMany({ where: { userId, id: { not: id } } })
  })
}
