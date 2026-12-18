import { compare, hash } from "bcryptjs"
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL) — ustawienie nowego hasła z linku resetu: weryfikacja tokenu,
// podmiana hasha hasła i spalenie tokenu w jednej transakcji, bez mockowania Prismy.

// Instancja Auth.js i next-auth są importowane przez actions.ts, ale realnie ciągną next/server,
// którego node-owy Vitest nie rozwiązuje — reset hasła z nich nie korzysta.
vi.mock("@/lib/auth/auth", () => ({ signIn: vi.fn(), signOut: vi.fn() }))
vi.mock("next-auth", () => {
  class AuthError extends Error {}
  return { AuthError }
})

import { resetPasswordAction } from "@/features/auth/actions"
import { isResetTokenValid } from "@/features/auth/services/reset-password.service"
import { createLocaleTranslator } from "@/i18n/translator"
import { prisma } from "@/lib/db/prisma"

const t = createLocaleTranslator("pl")

const TEST_EMAIL = "password-reset-new-password@desk-gear.test"
const OLD_PASSWORD = "StareHaslo123"
const NEW_PASSWORD = "NoweHaslo4567"
const NOW = new Date("2026-12-02T12:00:00.000Z")
const IN_30_MINUTES = new Date("2026-12-02T12:30:00.000Z")
const FIVE_MINUTES_AGO = new Date("2026-12-02T11:55:00.000Z")
const INVALID_TOKEN_MESSAGE = "Link jest nieprawidłowy lub wygasł. Poproś o nowy link."

// Raw tokeny (base64url z 32 bajtów 0x11…0x15, jak w P1) i ich SHA-256 (hex) — wyliczone niezależnie od kodu.
const VALID_RAW = "ERERERERERERERERERERERERERERERERERERERERERE"
const VALID_HASH = "b59e65c402a629e6c5b28355c7628a1002262b55b43a52f941c02740e3bdfafc"
const OTHER_HASH = "5266c0d7bdd5a0c72029e336674c09399d5ea60e3a8bedc08bc707901bd67781"
const EXPIRED_RAW = "ExMTExMTExMTExMTExMTExMTExMTExMTExMTExMTExM"
const EXPIRED_HASH = "4dc4b93d64b2cfd665935e60343f7e9d951286a29918963158c504c98b013c00"
const USED_RAW = "FBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQ"
const USED_HASH = "82f3b5659a494be6f3cbb0bcf5a8a3bd7db0d9f2dce0f97097208869a03d4623"
const UNKNOWN_RAW = "FRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRU"

let oldPasswordHash: string
let testUserId: string

// Tokeny usera kasuje kaskada przy usunięciu usera — także po przerwanym wcześniejszym przebiegu.
async function purgeTestData() {
  await prisma.user.deleteMany({ where: { email: TEST_EMAIL } })
}

async function storedPasswordHash() {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: testUserId } })
  return user.passwordHash
}

async function storeToken(tokenHash: string, expiresAt: Date, usedAt: Date | null = null) {
  await prisma.passwordResetToken.create({
    data: { userId: testUserId, tokenHash, expiresAt, usedAt },
  })
}

beforeAll(async () => {
  oldPasswordHash = await hash(OLD_PASSWORD, 12)
})

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(NOW)
  await purgeTestData()
  const user = await prisma.user.create({
    data: { email: TEST_EMAIL, passwordHash: oldPasswordHash },
  })
  testUserId = user.id
})

afterEach(() => {
  vi.useRealTimers()
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

describe("resetPasswordAction", () => {
  it("z ważnym tokenem ustawia nowe hasło, zużywa token, usuwa pozostałe tokeny usera i odsyła na /login", async () => {
    await storeToken(VALID_HASH, IN_30_MINUTES)
    await storeToken(OTHER_HASH, IN_30_MINUTES)
    expect(await isResetTokenValid(VALID_RAW)).toBe(true)

    const result = await resetPasswordAction({
      token: VALID_RAW,
      password: NEW_PASSWORD,
      confirmPassword: NEW_PASSWORD,
    })

    expect(result).toEqual({ status: "success", data: { redirectTo: "/login" } })
    const passwordHash = await storedPasswordHash()
    expect(await compare(NEW_PASSWORD, passwordHash)).toBe(true)
    expect(await compare(OLD_PASSWORD, passwordHash)).toBe(false)
    const tokens = await prisma.passwordResetToken.findMany({ where: { userId: testUserId } })
    expect(tokens.map((token) => [token.tokenHash, token.usedAt?.toISOString()])).toEqual([
      [VALID_HASH, NOW.toISOString()],
    ])
    expect(await isResetTokenValid(VALID_RAW)).toBe(false)
  })

  it.each([
    ["wygasłym (ważność kończy się teraz)", EXPIRED_RAW, () => storeToken(EXPIRED_HASH, NOW)],
    ["zużytym", USED_RAW, () => storeToken(USED_HASH, IN_30_MINUTES, FIVE_MINUTES_AGO)],
    ["nieznanym", UNKNOWN_RAW, async () => {}],
  ])(
    "z tokenem %s zwraca INVALID_RESET_TOKEN i nie zmienia hasła",
    async (_label, rawToken, arrange) => {
      await arrange()
      expect(await isResetTokenValid(rawToken)).toBe(false)

      const result = await resetPasswordAction({
        token: rawToken,
        password: NEW_PASSWORD,
        confirmPassword: NEW_PASSWORD,
      })

      expect(result).toEqual({
        status: "error",
        error: { type: "business", message: "errors.INVALID_RESET_TOKEN" },
      })
      expect(result.status === "error" && t(result.error.message)).toBe(INVALID_TOKEN_MESSAGE)
      expect(await storedPasswordHash()).toBe(oldPasswordHash)
    },
  )

  it.each([
    ["pusty token", { token: "" }, "token"],
    ["hasło łamiące reguły", { password: "krotkie1A", confirmPassword: "krotkie1A" }, "password"],
    ["niezgodne potwierdzenie", { confirmPassword: "NoweHaslo4568" }, "confirmPassword"],
  ])(
    "dla %s zwraca błąd walidacji na polu i niczego nie zmienia",
    async (_label, override, field) => {
      await storeToken(VALID_HASH, IN_30_MINUTES)

      const result = await resetPasswordAction({
        token: VALID_RAW,
        password: NEW_PASSWORD,
        confirmPassword: NEW_PASSWORD,
        ...override,
      })

      expect(result.status === "error" && result.error.type).toBe("validation")
      expect(
        result.status === "error" && result.error.fieldErrors?.map((error) => error.path),
      ).toEqual([[field]])
      expect(await storedPasswordHash()).toBe(oldPasswordHash)
      expect(await isResetTokenValid(VALID_RAW)).toBe(true)
    },
  )
})
