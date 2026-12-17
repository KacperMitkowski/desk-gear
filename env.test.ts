import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const STRIPE_PAIR = { STRIPE_SECRET_KEY: "sk_test_key", STRIPE_WEBHOOK_SECRET: "whsec_test_secret" }

const BASE_ENV = {
  DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
  AUTH_SECRET: "a".repeat(32),
  AUTH_URL: "http://localhost:3000",
}

function stubEnv(vars: Record<string, string | undefined>) {
  for (const [key, value] of Object.entries({
    RESEND_API_KEY: undefined,
    EMAIL_FROM: undefined,
    STRIPE_SECRET_KEY: undefined,
    STRIPE_WEBHOOK_SECRET: undefined,
    UPLOADTHING_TOKEN: undefined,
    VERCEL_ENV: undefined,
    VERCEL_BRANCH_URL: undefined,
    ...BASE_ENV,
    ...vars,
  })) {
    if (value === undefined) vi.stubEnv(key, "")
    else vi.stubEnv(key, value)
  }
}

async function loadEnv() {
  // Setup jednostkowy dziala w jsdom, gdzie `window` istnieje i env-nextjs uznalby kod za kliencki.
  vi.stubGlobal("window", undefined)
  vi.resetModules()
  return (await import("./env")).env
}

describe("env: Resend pair", () => {
  let errorSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    errorSpy.mockRestore()
  })

  function failedPaths(): string[] {
    const issues = errorSpy.mock.calls[0]?.[1] as { path?: unknown[] }[] | undefined
    return (issues ?? []).map((issue) => String(issue.path?.[0]))
  }

  it("loads with both undefined when neither is set in development", async () => {
    stubEnv({ NODE_ENV: "development" })

    const env = await loadEnv()

    expect(env.RESEND_API_KEY).toBeUndefined()
    expect(env.EMAIL_FROM).toBeUndefined()
  })

  it("exposes both values when both are set", async () => {
    stubEnv({
      NODE_ENV: "development",
      RESEND_API_KEY: "re_test_key",
      EMAIL_FROM: "Desk Gear <onboarding@resend.dev>",
    })

    const env = await loadEnv()

    expect(env.RESEND_API_KEY).toBe("re_test_key")
    expect(env.EMAIL_FROM).toBe("Desk Gear <onboarding@resend.dev>")
  })

  it.each([
    ["only RESEND_API_KEY", { RESEND_API_KEY: "re_test_key" }],
    ["only EMAIL_FROM", { EMAIL_FROM: "Desk Gear <onboarding@resend.dev>" }],
  ])("fails with an issue on both variables when %s is set", async (_name, vars) => {
    stubEnv({ NODE_ENV: "development", ...vars })

    await expect(loadEnv()).rejects.toThrow("Invalid environment variables")

    expect(failedPaths().sort()).toEqual(["EMAIL_FROM", "RESEND_API_KEY"])
  })

  it("fails in production when the pair is unset", async () => {
    stubEnv({ NODE_ENV: "production", ...STRIPE_PAIR })

    await expect(loadEnv()).rejects.toThrow("Invalid environment variables")

    expect(failedPaths().sort()).toEqual(["EMAIL_FROM", "RESEND_API_KEY"])
  })
})

describe("env: Resend pair in Vercel preview", () => {
  let errorSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    errorSpy.mockRestore()
  })

  function failedPaths(): string[] {
    const issues = errorSpy.mock.calls[0]?.[1] as { path?: unknown[] }[] | undefined
    return (issues ?? []).map((issue) => String(issue.path?.[0]))
  }

  it("loads with both undefined when neither is set in a production-built preview", async () => {
    stubEnv({ NODE_ENV: "production", VERCEL_ENV: "preview" })

    const env = await loadEnv()

    expect(env.RESEND_API_KEY).toBeUndefined()
    expect(env.EMAIL_FROM).toBeUndefined()
  })

  it.each([
    ["only RESEND_API_KEY", { RESEND_API_KEY: "re_test_key" }],
    ["only EMAIL_FROM", { EMAIL_FROM: "Desk Gear <onboarding@resend.dev>" }],
  ])(
    "fails with an issue on both variables when %s is set in a production-built preview",
    async (_name, vars) => {
      stubEnv({ NODE_ENV: "production", VERCEL_ENV: "preview", ...vars })

      await expect(loadEnv()).rejects.toThrow("Invalid environment variables")

      expect(failedPaths().sort()).toEqual(["EMAIL_FROM", "RESEND_API_KEY"])
    },
  )

  it("fails in production on Vercel when the pair is unset", async () => {
    stubEnv({ NODE_ENV: "production", VERCEL_ENV: "production", ...STRIPE_PAIR })

    await expect(loadEnv()).rejects.toThrow("Invalid environment variables")

    expect(failedPaths().sort()).toEqual(["EMAIL_FROM", "RESEND_API_KEY"])
  })
})

describe("env: Stripe pair", () => {
  let errorSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    errorSpy.mockRestore()
  })

  function failedPaths(): string[] {
    const issues = errorSpy.mock.calls[0]?.[1] as { path?: unknown[] }[] | undefined
    return (issues ?? []).map((issue) => String(issue.path?.[0]))
  }

  const RESEND_PAIR = { RESEND_API_KEY: "re_test_key", EMAIL_FROM: "Desk Gear <a@b.dev>" }

  it("loads with both undefined when neither is set in development", async () => {
    stubEnv({ NODE_ENV: "development" })

    const env = await loadEnv()

    expect(env.STRIPE_SECRET_KEY).toBeUndefined()
    expect(env.STRIPE_WEBHOOK_SECRET).toBeUndefined()
  })

  it("exposes both values when both are set", async () => {
    stubEnv({ NODE_ENV: "development", ...STRIPE_PAIR })

    const env = await loadEnv()

    expect(env.STRIPE_SECRET_KEY).toBe("sk_test_key")
    expect(env.STRIPE_WEBHOOK_SECRET).toBe("whsec_test_secret")
  })

  it.each([
    ["only STRIPE_SECRET_KEY", { STRIPE_SECRET_KEY: "sk_test_key" }],
    ["only STRIPE_WEBHOOK_SECRET", { STRIPE_WEBHOOK_SECRET: "whsec_test_secret" }],
  ])("fails with an issue on both variables when %s is set", async (_name, vars) => {
    stubEnv({ NODE_ENV: "development", ...vars })

    await expect(loadEnv()).rejects.toThrow("Invalid environment variables")

    expect(failedPaths().sort()).toEqual(["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"])
  })

  it("fails in production when the pair is unset", async () => {
    stubEnv({ NODE_ENV: "production", ...RESEND_PAIR })

    await expect(loadEnv()).rejects.toThrow("Invalid environment variables")

    expect(failedPaths().sort()).toEqual(["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"])
  })

  it("loads with both undefined when neither is set in a production-built preview", async () => {
    stubEnv({ NODE_ENV: "production", VERCEL_ENV: "preview" })

    const env = await loadEnv()

    expect(env.STRIPE_SECRET_KEY).toBeUndefined()
    expect(env.STRIPE_WEBHOOK_SECRET).toBeUndefined()
  })
})

describe("env: DATABASE_URL_UNPOOLED", () => {
  let errorSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    errorSpy.mockRestore()
  })

  it("exposes the value when it is a URL", async () => {
    stubEnv({ NODE_ENV: "development" })
    vi.stubEnv("DATABASE_URL_UNPOOLED", "postgresql://user:pass@ep-branch.neon.tech/db")

    const env = await loadEnv()

    expect(env.DATABASE_URL_UNPOOLED).toBe("postgresql://user:pass@ep-branch.neon.tech/db")
  })

  it("loads with it undefined when it is unset", async () => {
    stubEnv({ NODE_ENV: "development" })
    vi.stubEnv("DATABASE_URL_UNPOOLED", "")

    const env = await loadEnv()

    expect(env.DATABASE_URL_UNPOOLED).toBeUndefined()
  })

  it("fails with an issue on DATABASE_URL_UNPOOLED when it is not a URL", async () => {
    stubEnv({ NODE_ENV: "development" })
    vi.stubEnv("DATABASE_URL_UNPOOLED", "not-a-url")

    await expect(loadEnv()).rejects.toThrow("Invalid environment variables")

    const issues = errorSpy.mock.calls[0]?.[1] as { path?: unknown[] }[]
    expect(issues.map((issue) => String(issue.path?.[0]))).toEqual(["DATABASE_URL_UNPOOLED"])
  })
})

describe("env: AUTH_URL in Vercel preview", () => {
  let errorSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    errorSpy.mockRestore()
  })

  function failedPaths(): string[] {
    const issues = errorSpy.mock.calls[0]?.[1] as { path?: unknown[] }[] | undefined
    return (issues ?? []).map((issue) => String(issue.path?.[0]))
  }

  it("falls back to the branch URL when AUTH_URL is unset in preview", async () => {
    stubEnv({
      NODE_ENV: "development",
      VERCEL_ENV: "preview",
      VERCEL_BRANCH_URL: "desk-gear-git-x.vercel.app",
      AUTH_URL: undefined,
    })

    const env = await loadEnv()

    expect(env.AUTH_URL).toBe("https://desk-gear-git-x.vercel.app")
  })

  it("keeps an explicit AUTH_URL in preview over the branch URL", async () => {
    stubEnv({
      NODE_ENV: "development",
      VERCEL_ENV: "preview",
      VERCEL_BRANCH_URL: "desk-gear-git-x.vercel.app",
      AUTH_URL: "https://explicit.example.com",
    })

    const env = await loadEnv()

    expect(env.AUTH_URL).toBe("https://explicit.example.com")
  })

  it.each([
    ["VERCEL_ENV is unset", undefined],
    ["VERCEL_ENV is development", "development"],
    ["VERCEL_ENV is production", "production"],
  ])("fails with an issue on AUTH_URL when %s and AUTH_URL is unset", async (_name, vercelEnv) => {
    stubEnv({
      NODE_ENV: "development",
      VERCEL_ENV: vercelEnv,
      VERCEL_BRANCH_URL: "desk-gear-git-x.vercel.app",
      AUTH_URL: undefined,
    })

    await expect(loadEnv()).rejects.toThrow("Invalid environment variables")

    expect(failedPaths()).toEqual(["AUTH_URL"])
  })

  it("fails with an issue on AUTH_URL in preview when neither AUTH_URL nor VERCEL_BRANCH_URL is set", async () => {
    stubEnv({ NODE_ENV: "development", VERCEL_ENV: "preview", AUTH_URL: undefined })

    await expect(loadEnv()).rejects.toThrow("Invalid environment variables")

    expect(failedPaths()).toEqual(["AUTH_URL"])
  })
})

describe("env: NEXT_PUBLIC_SENTRY_DSN", () => {
  let errorSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    errorSpy.mockRestore()
  })

  it("exposes the value when it is a URL", async () => {
    stubEnv({ NODE_ENV: "development" })
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://publickey@o0.ingest.sentry.io/1")

    const env = await loadEnv()

    expect(env.NEXT_PUBLIC_SENTRY_DSN).toBe("https://publickey@o0.ingest.sentry.io/1")
  })

  it("loads with it undefined when it is unset or empty", async () => {
    stubEnv({ NODE_ENV: "development" })
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "")

    const env = await loadEnv()

    expect(env.NEXT_PUBLIC_SENTRY_DSN).toBeUndefined()
  })

  it("fails with an issue on NEXT_PUBLIC_SENTRY_DSN when it is not a URL", async () => {
    stubEnv({ NODE_ENV: "development" })
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "not-a-url")

    await expect(loadEnv()).rejects.toThrow("Invalid environment variables")

    const issues = errorSpy.mock.calls[0]?.[1] as { path?: unknown[] }[]
    expect(issues.map((issue) => String(issue.path?.[0]))).toEqual(["NEXT_PUBLIC_SENTRY_DSN"])
  })
})

describe("env: UploadThing token", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it("loads without UPLOADTHING_TOKEN in development and in production", async () => {
    stubEnv({ NODE_ENV: "development" })
    expect((await loadEnv()).UPLOADTHING_TOKEN).toBeUndefined()

    stubEnv({
      NODE_ENV: "production",
      RESEND_API_KEY: "re_test_key",
      EMAIL_FROM: "Desk Gear <a@b.dev>",
      ...STRIPE_PAIR,
    })
    expect((await loadEnv()).UPLOADTHING_TOKEN).toBeUndefined()
  })

  it("exposes UPLOADTHING_TOKEN when it is set", async () => {
    stubEnv({ NODE_ENV: "development", UPLOADTHING_TOKEN: "token-value" })

    const env = await loadEnv()

    expect(env.UPLOADTHING_TOKEN).toBe("token-value")
  })
})
