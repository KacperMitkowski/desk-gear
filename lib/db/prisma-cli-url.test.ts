import { describe, expect, it } from "vitest"

import { prismaCliUrl } from "./prisma-cli-url"

describe("prismaCliUrl", () => {
  it("wybiera DIRECT_DATABASE_URL, gdy ustawione są wszystkie trzy", () => {
    expect(
      prismaCliUrl({
        DIRECT_DATABASE_URL: "postgresql://direct",
        DATABASE_URL_UNPOOLED: "postgresql://unpooled",
        DATABASE_URL: "postgresql://pooled",
      }),
    ).toBe("postgresql://direct")
  })

  it("wybiera DATABASE_URL_UNPOOLED, gdy integracja Neon wstrzykuje tylko UNPOOLED i DATABASE_URL", () => {
    expect(
      prismaCliUrl({
        DATABASE_URL_UNPOOLED: "postgresql://unpooled",
        DATABASE_URL: "postgresql://pooled",
      }),
    ).toBe("postgresql://unpooled")
  })

  it("wybiera DATABASE_URL, gdy ustawione jest tylko ono", () => {
    expect(prismaCliUrl({ DATABASE_URL: "postgresql://pooled" })).toBe("postgresql://pooled")
  })

  it.each([
    [
      {
        DIRECT_DATABASE_URL: "",
        DATABASE_URL_UNPOOLED: "postgresql://unpooled",
        DATABASE_URL: "postgresql://pooled",
      },
      "postgresql://unpooled",
    ],
    [
      { DIRECT_DATABASE_URL: "", DATABASE_URL_UNPOOLED: "", DATABASE_URL: "postgresql://pooled" },
      "postgresql://pooled",
    ],
    [
      { DIRECT_DATABASE_URL: "postgresql://direct", DATABASE_URL_UNPOOLED: "", DATABASE_URL: "" },
      "postgresql://direct",
    ],
  ])("traktuje pusty string jak brak zmiennej (%#)", (env, expected) => {
    expect(prismaCliUrl(env)).toBe(expected)
  })
})
