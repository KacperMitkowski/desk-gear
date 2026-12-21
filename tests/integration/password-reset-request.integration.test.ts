import { http, HttpResponse } from "msw"
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest"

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

// env.ts waliduje process.env raz, przy imporcie — testy przełączają RESEND_API_KEY, EMAIL_FROM, AUTH_URL
// i NODE_ENV, więc nakładamy na prawdziwy env mutowalne nadpisania (bazę i resztę zostawiamy realne).
const envOverrides = vi.hoisted(() => ({}) as Record<string, string | undefined>)
vi.mock("@/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/env")>()
  const env = new Proxy(actual.env, {
    get: (target, key: string) => (key in envOverrides ? envOverrides[key] : target[key as never]),
  })
  return { env }
})

// Instancja Auth.js i next-auth są importowane przez actions.ts, ale realnie ciągną next/server,
// którego node-owy Vitest nie rozwiązuje — reset hasła z nich nie korzysta.
vi.mock("@/lib/auth/auth", () => ({ signIn: vi.fn(), signOut: vi.fn() }))
vi.mock("next-auth", () => {
  class AuthError extends Error {}
  return { AuthError }
})

// Język żądania (D8): akcja czyta go z `getLocale()`, które wymaga konfiguracji żądania; test ustawia go sam.
const requestLocale = vi.hoisted(() => ({ value: "pl" as "pl" | "en" }))
vi.mock("next-intl/server", () => ({ getLocale: async () => requestLocale.value }))

import { requestPasswordResetAction } from "@/features/auth/actions"
import { prisma } from "@/lib/db/prisma"
import { server } from "../mocks/server"

const TEST_EMAIL = "password-reset-request@desk-gear.test"
const REQUEST_TIME = new Date("2026-12-02T12:00:00.000Z")

const UNKNOWN_EMAIL = "password-reset-request-unknown@desk-gear.test"

// SHA-256 (hex) tokenów base64url z 32 bajtów 0x01, 0x02 i 0x03 — wyliczone niezależnie od kodu.
const FIRST_TOKEN_HASH = "56d5fa7333f6d747db42c239407e5da4c32f4c79f35d092b134fd35a402d9c5c"
const SECOND_TOKEN_HASH = "6c1d63bbdab437c54368cbbd8886a886a79ad977297e265eebf1f5f5f01533b9"
const UNKNOWN_TOKEN_HASH = "83bee072fbd3423f7481fc163821636ad8cfb73faef0dd0581f3979ea0c731b9"

// Raw token (32 bajty 0x01 w base64url) — ten, którego hash to FIRST_TOKEN_HASH.
const FIRST_RAW_TOKEN = "AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQE"
const AUTH_URL = "https://deskgear.test"
const EMAIL_FROM = "Desk Gear <onboarding@resend.dev>"
const RESEND_URL = "https://api.resend.com/emails"
const RESET_LINK = `${AUTH_URL}/reset-password?token=${FIRST_RAW_TOKEN}`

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

// Żądania do Resend złapane przez domyślny handler MSW (tests/mocks/handlers.ts).
let resendRequests: Request[] = []
let consoleInfo: MockInstance<typeof console.info>
let consoleError: MockInstance<typeof console.error>

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(REQUEST_TIME)
  for (const key of Object.keys(envOverrides)) delete envOverrides[key]
  envOverrides.AUTH_URL = AUTH_URL
  resendRequests = []
  requestLocale.value = "pl"
  server.events.on("request:match", ({ request }) => {
    if (request.url === RESEND_URL) resendRequests.push(request.clone())
  })
  consoleInfo = vi.spyOn(console, "info").mockImplementation(() => {})
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
})

afterEach(() => {
  vi.useRealTimers()
  server.events.removeAllListeners()
  vi.restoreAllMocks()
})

function enableResend() {
  envOverrides.RESEND_API_KEY = "re_test_key"
  envOverrides.EMAIL_FROM = EMAIL_FROM
}

function loggedLinks() {
  return consoleInfo.mock.calls.flat().filter((arg) => String(arg).includes("/reset-password"))
}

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
    expect(afterFirst[0]?.tokenHash).toBe(FIRST_TOKEN_HASH)
    expect(afterFirst[0]?.expiresAt.toISOString()).toBe("2026-12-02T13:00:00.000Z")

    randomFill.byte = 0x02
    vi.setSystemTime(new Date("2026-12-02T12:05:00.000Z"))
    const second = await requestPasswordResetAction({ email: TEST_EMAIL })

    expect(second).toEqual({ status: "success", data: null })
    const afterSecond = await prisma.passwordResetToken.findMany({ where: { userId: testUserId } })
    expect(afterSecond).toHaveLength(1)
    expect(afterSecond[0]?.tokenHash).toBe(SECOND_TOKEN_HASH)
    expect(afterSecond[0]?.expiresAt.toISOString()).toBe("2026-12-02T13:05:00.000Z")
  })

  describe("wysyłka maila przez Resend", () => {
    it("z kluczem Resend wysyła jeden mail z linkiem, ważnością 60 minut i zdaniem o zignorowaniu", async () => {
      enableResend()
      randomFill.byte = 0x01

      const result = await requestPasswordResetAction({ email: TEST_EMAIL })

      expect(result).toEqual({ status: "success", data: null })
      expect(resendRequests).toHaveLength(1)
      expect(resendRequests[0]?.method).toBe("POST")
      expect(resendRequests[0]?.headers.get("authorization")).toBe("Bearer re_test_key")
      const body = await resendRequests[0]?.json()
      expect(body.from).toBe(EMAIL_FROM)
      expect([body.to].flat()).toEqual([TEST_EMAIL])
      expect(body.html).toContain(`href="${RESET_LINK}"`)
      expect(body.html).toContain("Link jest ważny 60 minut.")
      expect(body.html).toContain("Jeśli to nie Ty, zignoruj tę wiadomość.")
      expect(body.subject).toBe("Zmiana hasła w DeskGear")
      expect(body.html).toContain('lang="pl"')
      const stored = await prisma.passwordResetToken.findUnique({
        where: { tokenHash: FIRST_TOKEN_HASH },
      })
      expect(stored?.userId).toBe(testUserId)
    })

    it("dla żądania w „en” wysyła mail po angielsku: temat, treść i lang (R9, R22.2)", async () => {
      enableResend()
      randomFill.byte = 0x01
      requestLocale.value = "en"

      const result = await requestPasswordResetAction({ email: TEST_EMAIL })

      expect(result).toEqual({ status: "success", data: null })
      expect(resendRequests).toHaveLength(1)
      const body = await resendRequests[0]?.json()
      expect(body.subject).toBe("Password change at DeskGear")
      expect(body.html).toContain('lang="en"')
      expect(body.html).toContain(`href="${RESET_LINK}"`)
      expect(body.html).toContain("The link is valid for 60 minutes.")
      expect(body.html).toContain("please ignore this message.")
      expect(body.html).not.toContain("zignoruj")
    })

    it("dla emaila bez konta nie woła Resend, nie loguje linku i zwraca sukces", async () => {
      enableResend()
      randomFill.byte = 0x03

      const result = await requestPasswordResetAction({ email: UNKNOWN_EMAIL })

      expect(result).toEqual({ status: "success", data: null })
      expect(resendRequests).toHaveLength(0)
      expect(loggedLinks()).toHaveLength(0)
    })

    it("bez klucza Resend nie woła Resend i zwraca sukces", async () => {
      randomFill.byte = 0x01
      envOverrides.RESEND_API_KEY = undefined
      envOverrides.EMAIL_FROM = undefined

      const result = await requestPasswordResetAction({ email: TEST_EMAIL })

      expect(result).toEqual({ status: "success", data: null })
      expect(resendRequests).toHaveLength(0)
    })

    it("poza produkcją loguje link do resetu w konsoli serwera, na produkcji nie", async () => {
      randomFill.byte = 0x01
      envOverrides.NODE_ENV = "development"
      await requestPasswordResetAction({ email: TEST_EMAIL })
      expect(loggedLinks().join("\n")).toContain(RESET_LINK)

      consoleInfo.mockClear()
      enableResend()
      envOverrides.NODE_ENV = "production"
      await requestPasswordResetAction({ email: TEST_EMAIL })
      expect(loggedLinks()).toHaveLength(0)
    })

    it.each([
      [
        "Resend zwraca błąd",
        () => HttpResponse.json({ name: "validation_error" }, { status: 422 }),
      ],
      ["wywołanie Resend rzuca", () => HttpResponse.error()],
    ])("gdy %s, loguje błąd, zwraca sukces i zostawia token w bazie", async (_name, resolver) => {
      enableResend()
      randomFill.byte = 0x01
      server.use(http.post(RESEND_URL, resolver))

      const result = await requestPasswordResetAction({ email: TEST_EMAIL })

      expect(result).toEqual({ status: "success", data: null })
      expect(consoleError).toHaveBeenCalled()
      const stored = await prisma.passwordResetToken.findUnique({
        where: { tokenHash: FIRST_TOKEN_HASH },
      })
      expect(stored?.userId).toBe(testUserId)
    })
  })
})
