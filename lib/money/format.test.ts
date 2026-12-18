import { describe, expect, it } from "vitest"

import { formatAmount, formatMoney } from "./format"
import { toMoney } from "./types"

// Intl dla pl-PL używa U+00A0 (non-breaking space) jako separatora tysięcy i przed "zł".
// \s w JS obejmuje U+00A0/U+202F — normalizujemy do zwykłej spacji, żeby asercje były czytelne.
const norm = (s: string) => s.replace(/\s/g, " ")

describe("formatMoney", () => {
  it("formatuje typową wartość", () => {
    expect(norm(formatMoney(toMoney("249.00"), "pl"))).toBe("249,00 zł")
  })

  it("formatuje zero", () => {
    expect(norm(formatMoney(toMoney("0.00"), "pl"))).toBe("0,00 zł")
  })

  it("formatuje duże liczby z separatorem tysięcy", () => {
    expect(norm(formatMoney(toMoney("1234567.89"), "pl"))).toBe("1 234 567,89 zł")
  })

  // Po „PLN” stoi twarda spacja U+00A0 — asercje bez normalizacji.
  it.each([
    ["typowa wartość", "249.00", "PLN\u00a0249.00"],
    ["tysiące", "1234.00", "PLN\u00a01,234.00"],
    ["duże liczby", "1234567.89", "PLN\u00a01,234,567.89"],
    ["zero", "0.00", "PLN\u00a00.00"],
  ])("w „en” formatuje kwotę jako PLN z twardą spacją: %s", (_name, value, expected) => {
    expect(formatMoney(toMoney(value), "en")).toBe(expected)
  })
})

describe("formatAmount", () => {
  it.each([
    ["en", "1234567.80", "1,234,567.80"],
    ["en", "0.00", "0.00"],
    ["pl", "12345.60", "12 345,60"],
  ] as const)("w „%s” formatuje %s bez waluty", (locale, value, expected) => {
    expect(norm(formatAmount(toMoney(value), locale))).toBe(expected)
  })
})
