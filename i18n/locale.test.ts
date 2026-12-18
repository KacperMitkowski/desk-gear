import { describe, expect, it } from "vitest"

import { resolveLocale } from "./locale"

describe("resolveLocale", () => {
  it.each([
    ["pl", "en-US,en;q=0.9"],
    ["en", "pl-PL,pl;q=0.9"],
  ])("ciasteczko %s wyznacza ten język mimo Accept-Language: %s", (cookie, acceptLanguage) => {
    expect(resolveLocale({ cookie, acceptLanguage })).toBe(cookie)
  })

  it.each([
    ["pl;q=0.5, en;q=0.9", "en"],
    ["en;q=0.4, pl;q=0.8", "pl"],
    ["en-US,pl-PL;q=0.8", "en"],
    ["pl-PL, en;q=0.5", "pl"],
    ["de, en-GB;q=0.7, fr;q=0.9", "en"],
    ["en, pl", "en"],
    ["pl, en", "pl"],
  ])("bez ciasteczka Accept-Language %s daje %s", (acceptLanguage, expected) => {
    expect(resolveLocale({ cookie: undefined, acceptLanguage })).toBe(expected)
  })

  it.each(["de-DE,de;q=0.9,fr;q=0.8", "*", "", null, undefined, "en;q=0"])(
    "bez ciasteczka i bez pl oraz en w Accept-Language (%s) język to pl",
    (acceptLanguage) => {
      expect(resolveLocale({ cookie: undefined, acceptLanguage })).toBe("pl")
    },
  )

  it.each(["de", "EN", "", "en-US"])(
    "ciasteczko spoza pl/en (%s) daje ten sam wynik co brak ciasteczka",
    (cookie) => {
      const acceptLanguage = "en-US,pl;q=0.5"
      expect(resolveLocale({ cookie, acceptLanguage })).toBe(
        resolveLocale({ cookie: undefined, acceptLanguage }),
      )
      expect(resolveLocale({ cookie, acceptLanguage })).toBe("en")
      expect(resolveLocale({ cookie, acceptLanguage: "de" })).toBe("pl")
    },
  )
})
