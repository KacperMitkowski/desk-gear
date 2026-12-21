import { describe, expect, it } from "vitest"

import { createLocaleTranslator } from "@/i18n/translator"

import { formatCountry } from "./format-country"

describe("formatCountry", () => {
  it("zamienia zapisany kraj „Polska” na nazwę w języku tłumacza", () => {
    expect(formatCountry("Polska", createLocaleTranslator("en"))).toBe("Poland")
    expect(formatCountry("Polska", createLocaleTranslator("pl"))).toBe("Polska")
  })

  it.each(["pl", "en"] as const)(
    "w „%s” zwraca każdą inną zapisaną wartość bez zmian",
    (locale) => {
      const t = createLocaleTranslator(locale)

      expect(formatCountry("Niemcy", t)).toBe("Niemcy")
      expect(formatCountry("Poland", t)).toBe("Poland")
      expect(formatCountry("polska", t)).toBe("polska")
    },
  )
})
