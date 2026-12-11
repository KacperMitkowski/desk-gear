import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const sentry = vi.hoisted(() => ({
  init: vi.fn(),
  captureRouterTransitionStart: vi.fn(),
  setUser: vi.fn(),
}))
const zodMap = vi.hoisted(() => ({ loaded: vi.fn() }))

vi.mock("@sentry/nextjs", () => ({
  init: sentry.init,
  captureRouterTransitionStart: sentry.captureRouterTransitionStart,
  setUser: sentry.setUser,
}))

async function loadClientInstrumentation() {
  return import("./instrumentation-client")
}

function initOptions(): Record<string, unknown> {
  return sentry.init.mock.calls[0]?.[0] ?? {}
}

describe("instrumentation-client", () => {
  beforeEach(() => {
    vi.resetModules()
    sentry.init.mockClear()
    sentry.setUser.mockClear()
    zodMap.loaded.mockClear()
    // doMock zamiast vi.mock: fabryka musi biec od nowa po każdym resetModules.
    vi.doMock("@/lib/validation/zod-error-map", () => {
      zodMap.loaded()
      return {}
    })
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://key@o1.ingest.sentry.io/1")
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production")
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("initialises Sentry with the DSN and the environment from the public variables", async () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview")

    await loadClientInstrumentation()

    expect(sentry.init).toHaveBeenCalledTimes(1)
    expect(initOptions().dsn).toBe("https://key@o1.ingest.sentry.io/1")
    expect(initOptions().environment).toBe("preview")
  })

  it("sends no PII, no traces, no Session Replay and no tunnel", async () => {
    await loadClientInstrumentation()

    const options = initOptions()
    expect(options.sendDefaultPii).toBe(false)
    expect(options.tracesSampleRate).toBe(0)
    expect(options.replaysSessionSampleRate ?? 0).toBe(0)
    expect(options.replaysOnErrorSampleRate ?? 0).toBe(0)
    expect(options.tunnel).toBeUndefined()
    const integrations = options.integrations
    if (Array.isArray(integrations)) {
      expect(integrations.map((integration) => integration?.name)).not.toContain("Replay")
    } else {
      expect(integrations).toBeUndefined()
    }
  })

  it("scrubs events and breadcrumbs with the same functions as server and edge", async () => {
    await loadClientInstrumentation()

    // Import po załadowaniu modułu: po resetModules test i moduł muszą dzielić tę samą instancję.
    const scrub = await import("@/lib/observability/sentry-scrub")
    const options = initOptions()
    expect(options.beforeSend).toBe(scrub.scrubEvent)
    expect(options.beforeBreadcrumb).toBe(scrub.scrubBreadcrumb)
  })

  it("sends nothing when NEXT_PUBLIC_SENTRY_DSN is unset", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "")

    await loadClientInstrumentation()

    const initCalls = sentry.init.mock.calls
    expect(initCalls.every(([options]) => options?.dsn === undefined)).toBe(true)
  })

  it("still installs the Zod error map", async () => {
    await loadClientInstrumentation()

    expect(zodMap.loaded).toHaveBeenCalledTimes(1)
  })

  it("reports router transitions through Sentry's captureRouterTransitionStart", async () => {
    const { onRouterTransitionStart } = await loadClientInstrumentation()

    expect(onRouterTransitionStart).toBe(sentry.captureRouterTransitionStart)
  })

  it("sets no user on the Sentry scope", async () => {
    await loadClientInstrumentation()

    expect(sentry.setUser).not.toHaveBeenCalled()
    expect(initOptions()).not.toHaveProperty("initialScope")
  })
})
