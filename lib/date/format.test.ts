import { describe, expect, it } from "vitest"

import { formatDate, formatDateTime } from "./format"

describe("formatDate", () => {
  it("formatuje datę jako dd.MM.yyyy", () => {
    expect(formatDate(new Date("2026-03-05T10:00:00Z"), "pl")).toBe("05.03.2026")
  })

  it("używa strefy Europe/Warsaw: późny wieczór UTC wypada następnego dnia", () => {
    expect(formatDate(new Date("2026-03-05T23:30:00Z"), "pl")).toBe("06.03.2026")
    expect(formatDate(new Date("2026-06-30T22:30:00Z"), "pl")).toBe("01.07.2026")
  })

  it("w „en” formatuje datę jako dd/MM/yyyy w strefie Europe/Warsaw", () => {
    expect(formatDate(new Date("2026-03-05T10:00:00Z"), "en")).toBe("05/03/2026")
    expect(formatDate(new Date("2026-06-30T22:30:00Z"), "en")).toBe("01/07/2026")
  })
})

describe("formatDateTime", () => {
  it.each([
    ["zima (UTC+1)", "2026-01-15T10:05:00Z", "15.01.2026, 11:05"],
    ["lato (UTC+2)", "2026-07-01T10:05:00Z", "01.07.2026, 12:05"],
    ["północ w Warszawie, nie 24:30", "2026-03-05T23:30:00Z", "06.03.2026, 00:30"],
    ["po zmianie na czas letni", "2026-03-29T10:00:00Z", "29.03.2026, 12:00"],
  ])("formatuje jako dd.MM.yyyy, HH:mm: %s", (_name, iso, expected) => {
    expect(formatDateTime(new Date(iso), "pl")).toBe(expected)
  })

  it.each([
    ["zima (UTC+1)", "2026-01-15T10:05:00Z", "15/01/2026, 11:05"],
    ["lato (UTC+2)", "2026-07-01T10:05:00Z", "01/07/2026, 12:05"],
    ["północ w Warszawie to 00:00, nie 24:00", "2026-03-05T23:00:00Z", "06/03/2026, 00:00"],
    ["po zmianie na czas letni", "2026-03-29T10:00:00Z", "29/03/2026, 12:00"],
  ])("w „en” formatuje jako dd/MM/yyyy, HH:mm: %s", (_name, iso, expected) => {
    expect(formatDateTime(new Date(iso), "en")).toBe(expected)
  })
})
