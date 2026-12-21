import { afterEach, describe, expect, it, vi } from "vitest"

import { createLocaleTranslator } from "./translator"

// Tłumacz działa poza żądaniem: test nie mockuje `next-intl/server` ani `next/headers` (D4).
describe("createLocaleTranslator", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("dla pl zwraca synchronicznie polski tekst z podstawionymi parametrami", () => {
    const t = createLocaleTranslator("pl")

    expect(t("errors.too_small.string", { minimum: 8 })).toBe("Wymagane co najmniej 8 znaków")
    expect(t("errors.invalid_email")).toBe("Nieprawidłowy adres email")
  })

  it("dla en zwraca angielski tekst tego samego klucza", () => {
    const t = createLocaleTranslator("en")

    expect(t("errors.too_small.string", { minimum: 8 })).toBe("At least 8 characters required")
    expect(t("errors.invalid_email")).toBe("Invalid email address")
  })

  it("dla brakującego klucza zwraca sam klucz bez błędu w konsoli", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})

    expect(createLocaleTranslator("pl")("nonexistent.key")).toBe("nonexistent.key")
    expect(createLocaleTranslator("en")("nonexistent.key")).toBe("nonexistent.key")
    expect(error).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
  })

  it("dla klucza wskazującego na obiekt zwraca sam klucz bez błędu w konsoli", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})

    expect(createLocaleTranslator("pl")("errors.too_small")).toBe("errors.too_small")
    expect(createLocaleTranslator("en")("errors.too_small")).toBe("errors.too_small")
    expect(error).not.toHaveBeenCalled()
  })
})
