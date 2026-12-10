import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const sentry = vi.hoisted(() => ({ init: vi.fn(), captureRequestError: vi.fn() }))
const zodMap = vi.hoisted(() => ({ loaded: vi.fn() }))

vi.mock("@sentry/nextjs", () => ({
  init: sentry.init,
  captureRequestError: sentry.captureRequestError,
}))

type Runtime = "nodejs" | "edge"
const RUNTIMES: Runtime[] = ["nodejs", "edge"]

async function runRegister(runtime: Runtime) {
  vi.stubEnv("NEXT_RUNTIME", runtime)
  const { register } = await import("./instrumentation")
  await register()
}

function initOptions(): Record<string, unknown> {
  return sentry.init.mock.calls[0]?.[0] ?? {}
}

describe("register", () => {
  beforeEach(() => {
    vi.resetModules()
    sentry.init.mockClear()
    zodMap.loaded.mockClear()
    // doMock zamiast vi.mock: fabryka musi biec od nowa po każdym resetModules.
    vi.doMock("@/lib/validation/zod-error-map", () => {
      zodMap.loaded()
      return {}
    })
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://key@o1.ingest.sentry.io/1")
    vi.stubEnv("VERCEL_ENV", "production")
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it.each(RUNTIMES)("initialises Sentry once in the %s runtime", async (runtime) => {
    await runRegister(runtime)

    expect(sentry.init).toHaveBeenCalledTimes(1)
  })

  it.each(RUNTIMES)("still installs the Zod error map in the %s runtime", async (runtime) => {
    await runRegister(runtime)

    expect(zodMap.loaded).toHaveBeenCalledTimes(1)
  })

  it.each(RUNTIMES)(
    "passes the DSN from NEXT_PUBLIC_SENTRY_DSN in the %s runtime",
    async (runtime) => {
      await runRegister(runtime)

      expect(initOptions().dsn).toBe("https://key@o1.ingest.sentry.io/1")
    },
  )

  it.each(RUNTIMES)("passes no DSN when it is unset in the %s runtime", async (runtime) => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "")

    await runRegister(runtime)

    expect(initOptions().dsn).toBeUndefined()
  })

  it.each(RUNTIMES)("tags events with VERCEL_ENV in the %s runtime", async (runtime) => {
    vi.stubEnv("VERCEL_ENV", "preview")

    await runRegister(runtime)

    expect(initOptions().environment).toBe("preview")
  })

  it.each(RUNTIMES)(
    "sends no PII, no traces, no Session Replay and no tunnel in the %s runtime",
    async (runtime) => {
      await runRegister(runtime)

      const options = initOptions()
      expect(options.sendDefaultPii).toBe(false)
      expect(options.tracesSampleRate).toBe(0)
      expect(options.replaysSessionSampleRate ?? 0).toBe(0)
      expect(options.replaysOnErrorSampleRate ?? 0).toBe(0)
      expect(options.tunnel).toBeUndefined()
    },
  )

  it.each(RUNTIMES)(
    "scrubs headers, cookies and reset tokens from events and breadcrumbs in the %s runtime",
    async (runtime) => {
      await runRegister(runtime)

      // Import po register(): po resetModules config i test muszą dzielić tę samą instancję modułu.
      const scrub = await import("@/lib/observability/sentry-scrub")
      const options = initOptions()
      expect(options.beforeSend).toBe(scrub.scrubEvent)
      expect(options.beforeBreadcrumb).toBe(scrub.scrubBreadcrumb)
    },
  )
})

describe("onRequestError", () => {
  beforeEach(() => {
    vi.resetModules()
    sentry.captureRequestError.mockClear()
    vi.doMock("@/lib/validation/zod-error-map", () => ({}))
  })

  it("hands the error, the request and the context to Sentry's request-error capture", async () => {
    const { onRequestError } = await import("./instrumentation")
    const error = Object.assign(new Error("render failed"), { digest: "abc123" })
    const request = { path: "/zamowienia", method: "GET", headers: {} }
    const context = { routerKind: "App Router", routePath: "/zamowienia", routeType: "render" }

    onRequestError(error, request, context)

    expect(sentry.captureRequestError).toHaveBeenCalledWith(error, request, context)
  })
})
