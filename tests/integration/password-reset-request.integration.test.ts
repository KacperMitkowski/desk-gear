import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL) — sprawdzamy zapis tokenu resetu hasła, bez mockowania Prismy (D11).
// Losowość tokenu podmieniamy na znane bajty, żeby porównać zapisany hash z wyliczonym zawczasu literałem.
const randomFill = vi.hoisted(() => ({ byte: 0x01 }))
vi.mock("node:crypto", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:crypto")>()
  return {
    ...actual,
    randomBytes: (size: number) => Buffer.alloc(size, randomFill.byte),
  }
})

// Instancja Auth.js i next-auth są importowane przez actions.ts, ale realnie ciągną next/server,
// którego node-owy Vitest nie rozwiązuje — reset hasła z nich nie korzysta.
vi.mock("@/lib/auth/auth", () => ({ signIn: vi.fn(), signOut: vi.fn() }))
vi.mock("next-auth", () => {
  class AuthError extends Error {}
  return { AuthError }
})

import { requestPasswordResetAction } from "@/features/auth/actions"
import { prisma } from "@/lib/db/prisma"

const TEST_EMAIL = "password-reset-request@desk-gear.test"
const REQUEST_TIME = new Date("2026-12-02T12:00:00.000Z")

const UNKNOWN_EMAIL = "password-reset-request-unknown@desk-gear.test"

// SHA-256 (hex) tokenów base64url z 32 bajtów 0x01, 0x02 i 0x03 — wyliczone niezależnie od kodu.
const FIRST_TOKEN_HASH = "56d5fa7333f6d747db42c239407e5da4c32f4c79f35d092b134fd35a402d9c5c"
const SECOND_TOKEN_HASH = "6c1d63bbdab437c54368cbbd8886a886a79ad977297e265eebf1f5f5f01533b9"
const UNKNOWN_TOKEN_HASH = "83bee072fbd3423f7481fc163821636ad8cfb73faef0dd0581f3979ea0c731b9"

let testUserId: string

// Tokeny usera kasuje kaskada przy usunięciu usera — także po przerwanym wcześniejszym przebiegu.
async function purgeTestData() {
  await prisma.user.deleteMany({ where: { email: { in: [TEST_EMAIL, UNKNOWN_EMAIL] } } })
}

beforeAll(async () => {
  await purgeTestData()
  const user = await prisma.user.create({
    data: { email: TEST_EMAIL, passwordHash: "test-not-a-real-hash" },
  })
  testUserId = user.id
})

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(REQUEST_TIME)
})

afterEach(() => {
  vi.useRealTimers()
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

describe("requestPasswordResetAction", () => {
  it("dla emaila bez konta zwraca sukces i nie zapisuje tokenu", async () => {
    randomFill.byte = 0x03
    const result = await requestPasswordResetAction({ email: UNKNOWN_EMAIL })

    expect(result).toEqual({ status: "success", data: null })
    const token = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: UNKNOWN_TOKEN_HASH },
    })
    expect(token).toBeNull()
  })

  it("dla istniejącego konta zapisuje hash tokenu ważnego 60 minut, a kolejna prośba zostawia tylko najnowszy", async () => {
    randomFill.byte = 0x01
    const first = await requestPasswordResetAction({
      email: "Password-Reset-Request@Desk-Gear.TEST",
    })

    expect(first).toEqual({ status: "success", data: null })
    const afterFirst = await prisma.passwordResetToken.findMany({ where: { userId: testUserId } })
    expect(afterFirst).toHaveLength(1)
    expect(afterFirst[0].tokenHash).toBe(FIRST_TOKEN_HASH)
    expect(afterFirst[0].expiresAt.toISOString()).toBe("2026-12-02T13:00:00.000Z")

    randomFill.byte = 0x02
    vi.setSystemTime(new Date("2026-12-02T12:05:00.000Z"))
    const second = await requestPasswordResetAction({ email: TEST_EMAIL })

    expect(second).toEqual({ status: "success", data: null })
    const afterSecond = await prisma.passwordResetToken.findMany({ where: { userId: testUserId } })
    expect(afterSecond).toHaveLength(1)
    expect(afterSecond[0].tokenHash).toBe(SECOND_TOKEN_HASH)
    expect(afterSecond[0].expiresAt.toISOString()).toBe("2026-12-02T13:05:00.000Z")
  })
})
