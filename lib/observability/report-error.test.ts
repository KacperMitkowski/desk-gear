import * as Sentry from "@sentry/nextjs"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { auth } from "@/lib/auth/auth"

import { reportError } from "./report-error"

vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn(), flush: vi.fn() }))
vi.mock("@/lib/auth/auth", () => ({ auth: vi.fn() }))

describe("reportError", () => {
  beforeEach(() => {
    vi.mocked(Sentry.captureException).mockClear()
    vi.mocked(Sentry.flush).mockReset()
    vi.mocked(Sentry.flush).mockResolvedValue(true)
    vi.mocked(auth).mockReset()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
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

  it("z ustawionym DSN czeka na Sentry.flush(2000) po captureException", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://key@o1.ingest.sentry.io/1")
    vi.mocked(auth).mockResolvedValue(null as never)
    let resolveFlush: (value: boolean) => void = () => {}
    vi.mocked(Sentry.flush).mockReturnValue(new Promise<boolean>((r) => (resolveFlush = r)))
    let settled = false

    const done = reportError(new Error("boom"), { traceId: "t-5" }).then(() => {
      settled = true
    })
    await vi.waitFor(() => expect(Sentry.flush).toHaveBeenCalledWith(2000))
    await Promise.resolve()

    expect(settled).toBe(false)
    expect(vi.mocked(Sentry.captureException).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(Sentry.flush).mock.invocationCallOrder[0]!,
    )
    resolveFlush(true)
    await done
    expect(settled).toBe(true)
  })

  it("bez DSN nie wywołuje Sentry.flush", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "")
    vi.mocked(auth).mockResolvedValue(null as never)

    await reportError(new Error("boom"), { traceId: "t-6" })

    expect(Sentry.captureException).toHaveBeenCalledTimes(1)
    expect(Sentry.flush).not.toHaveBeenCalled()
  })

  it("odrzucony Sentry.flush nie sprawia, że reportError rzuca", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://key@o1.ingest.sentry.io/1")
    vi.mocked(auth).mockResolvedValue(null as never)
    vi.mocked(Sentry.flush).mockRejectedValue(new Error("flush failed"))

    await expect(reportError(new Error("boom"), { traceId: "t-7" })).resolves.toBeUndefined()
    expect(Sentry.flush).toHaveBeenCalledWith(2000)
  })
})
