import * as Sentry from "@sentry/nextjs"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { auth } from "@/lib/auth/auth"

import { reportError } from "./report-error"

vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }))
vi.mock("@/lib/auth/auth", () => ({ auth: vi.fn() }))

describe("reportError", () => {
  beforeEach(() => {
    vi.mocked(Sentry.captureException).mockClear()
    vi.mocked(auth).mockReset()
  })

  it("wysyła błąd do Sentry z podanymi tagami", async () => {
    vi.mocked(auth).mockResolvedValue(null as never)
    const err = new Error("boom")

    await reportError(err, { traceId: "t-1", source: "test" })

    expect(Sentry.captureException).toHaveBeenCalledTimes(1)
    const [sentErr, hint] = vi.mocked(Sentry.captureException).mock.calls[0]!
    expect(sentErr).toBe(err)
    expect(hint).toMatchObject({ tags: { traceId: "t-1", source: "test" } })
  })

  it("dołącza jako użytkownika wyłącznie id i rolę z sesji", async () => {
    vi.mocked(auth).mockResolvedValue({
      user: {
        id: "u1",
        role: "ADMIN",
        email: "admin@example.com",
        name: "Jan Kowalski",
        image: "https://example.com/a.png",
      },
      expires: "2099-01-01T00:00:00.000Z",
    } as never)

    await reportError(new Error("boom"), { traceId: "t-2" })

    const [, hint] = vi.mocked(Sentry.captureException).mock.calls[0]!
    expect((hint as { user?: unknown }).user).toStrictEqual({ id: "u1", role: "ADMIN" })
  })

  it("bez sesji nie dołącza użytkownika", async () => {
    vi.mocked(auth).mockResolvedValue(null as never)

    await reportError(new Error("boom"), { traceId: "t-3" })

    const [, hint] = vi.mocked(Sentry.captureException).mock.calls[0]!
    expect((hint as { user?: unknown }).user).toBeUndefined()
  })

  it("gdy odczyt sesji rzuca, wysyła błąd bez użytkownika i nie rzuca", async () => {
    vi.mocked(auth).mockRejectedValue(new Error("no request scope"))
    const err = new Error("boom")

    await expect(reportError(err, { traceId: "t-4" })).resolves.toBeUndefined()

    expect(Sentry.captureException).toHaveBeenCalledTimes(1)
    const [sentErr, hint] = vi.mocked(Sentry.captureException).mock.calls[0]!
    expect(sentErr).toBe(err)
    expect((hint as { user?: unknown }).user).toBeUndefined()
    expect(hint).toMatchObject({ tags: { traceId: "t-4" } })
  })
})
