import { describe, expect, it } from "vitest"

import { normalizeSslMode } from "./normalize-ssl-mode"

describe("normalizeSslMode", () => {
  it.each(["prefer", "require", "verify-ca"])("zamienia %s na verify-full", (mode) => {
    expect(normalizeSslMode(`postgresql://u:p@db.example/app?a=1&sslmode=${mode}`)).toBe(
      "postgresql://u:p@db.example/app?a=1&sslmode=verify-full",
    )
  })

  it.each([
    "postgresql://u:p@localhost:5432/app",
    "postgresql://u:p@db.example/app?sslmode=disable",
    "postgresql://u:p@db.example/app?uselibpqcompat=true&sslmode=require",
    "postgresql://u:p@db.example/app?sslmode=require&sslmode=disable",
    "postgresql://u:p@db.example/app?uselibpqcompat=false&uselibpqcompat=true&sslmode=require",
  ])("nie zmienia %s", (url) => {
    expect(normalizeSslMode(url)).toBe(url)
  })

  it("przy powtórzonym sslmode decyduje ostatnia wartość", () => {
    expect(
      normalizeSslMode("postgresql://u:p@db.example/app?sslmode=disable&sslmode=require"),
    ).toBe("postgresql://u:p@db.example/app?sslmode=verify-full")
  })

  it("nie rusza hasła zawierającego tekst sslmode", () => {
    const result = new URL(
      normalizeSslMode("postgresql://u:p&sslmode=require@db.example/app?sslmode=require"),
    )
    expect(decodeURIComponent(result.password)).toBe("p&sslmode=require")
    expect(result.searchParams.get("sslmode")).toBe("verify-full")
  })
})
