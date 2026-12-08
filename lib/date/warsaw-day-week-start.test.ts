import { describe, expect, it } from "vitest"

import { startOfWarsawDay, startOfWarsawWeek, warsawDayRange } from "./warsaw-day-week-start"

const iso = (value: Date) => value.toISOString()

describe("startOfWarsawDay", () => {
  it.each([
    ["zimą (UTC+1)", "2026-01-14T10:00:00Z", "2026-01-13T23:00:00.000Z"],
    ["latem (UTC+2)", "2026-07-15T10:00:00Z", "2026-07-14T22:00:00.000Z"],
    ["tuż po północy czasu warszawskiego", "2026-07-14T22:00:00Z", "2026-07-14T22:00:00.000Z"],
    [
      "minutę przed północą czasu warszawskiego",
      "2026-07-14T21:59:00Z",
      "2026-07-13T22:00:00.000Z",
    ],
    [
      "w dniu zmiany na czas letni, po przestawieniu zegara",
      "2026-03-29T12:00:00Z",
      "2026-03-28T23:00:00.000Z",
    ],
    [
      "w dniu zmiany na czas zimowy, po przestawieniu zegara",
      "2026-10-25T12:00:00Z",
      "2026-10-24T22:00:00.000Z",
    ],
    ["w dniu po zmianie na czas letni", "2026-03-30T10:00:00Z", "2026-03-29T22:00:00.000Z"],
    ["w dniu po zmianie na czas zimowy", "2026-10-26T10:00:00Z", "2026-10-25T23:00:00.000Z"],
  ])("zwraca północ Europe/Warsaw dnia %s", (_label, now, expected) => {
    expect(iso(startOfWarsawDay(new Date(now)))).toBe(expected)
  })
})

describe("startOfWarsawWeek", () => {
  it.each([
    ["w środę zimą", "2026-01-14T10:00:00Z", "2026-01-11T23:00:00.000Z"],
    ["w środę latem", "2026-07-15T10:00:00Z", "2026-07-12T22:00:00.000Z"],
    [
      "w poniedziałek (początek tygodnia to ten sam dzień)",
      "2026-07-13T10:00:00Z",
      "2026-07-12T22:00:00.000Z",
    ],
    ["w niedzielę wieczorem (koniec tygodnia)", "2026-07-19T21:30:00Z", "2026-07-12T22:00:00.000Z"],
    ["równo o północy poniedziałku", "2026-07-19T22:00:00Z", "2026-07-19T22:00:00.000Z"],
    [
      "w tygodniu ze zmianą na czas letni (niedziela po zmianie)",
      "2026-03-29T12:00:00Z",
      "2026-03-22T23:00:00.000Z",
    ],
    ["w tygodniu po zmianie na czas letni", "2026-04-01T10:00:00Z", "2026-03-29T22:00:00.000Z"],
    [
      "w tygodniu ze zmianą na czas zimowy (niedziela po zmianie)",
      "2026-10-25T12:00:00Z",
      "2026-10-18T22:00:00.000Z",
    ],
    ["w tygodniu po zmianie na czas zimowy", "2026-10-28T10:00:00Z", "2026-10-25T23:00:00.000Z"],
  ])("zwraca poniedziałek 00:00 Europe/Warsaw tygodnia %s", (_label, now, expected) => {
    expect(iso(startOfWarsawWeek(new Date(now)))).toBe(expected)
  })
})

describe("warsawDayRange", () => {
  it.each([
    ["zimą (UTC+1)", "2026-01-14", "2026-01-13T23:00:00.000Z", "2026-01-14T23:00:00.000Z"],
    ["latem (UTC+2)", "2026-07-15", "2026-07-14T22:00:00.000Z", "2026-07-15T22:00:00.000Z"],
    [
      "w dniu zmiany na czas letni (doba trwa 23 godziny)",
      "2026-03-29",
      "2026-03-28T23:00:00.000Z",
      "2026-03-29T22:00:00.000Z",
    ],
    [
      "w dniu zmiany na czas zimowy (doba trwa 25 godzin)",
      "2026-10-25",
      "2026-10-24T22:00:00.000Z",
      "2026-10-25T23:00:00.000Z",
    ],
    ["na przełomie roku", "2026-12-31", "2026-12-30T23:00:00.000Z", "2026-12-31T23:00:00.000Z"],
    [
      "sprzed 1915 (czas warszawski UTC+01:24)",
      "1900-01-01",
      "1899-12-31T22:36:00.000Z",
      "1900-01-01T22:36:00.000Z",
    ],
  ])(
    "zwraca od północy do północy następnego dnia Europe/Warsaw dla dnia %s",
    (_l, day, start, end) => {
      const range = warsawDayRange(day)
      expect(iso(range.start)).toBe(start)
      expect(iso(range.end)).toBe(end)
    },
  )
})
