import { describe, expect, it } from "vitest"

import { buildInvoiceNumber } from "./invoice-number"

describe("buildInvoiceNumber", () => {
  it.each([
    // 31 grudnia 23:30 UTC to już 1 stycznia w Europe/Warsaw (R6).
    ["2026-12-31T23:30:00Z", 1, "FV/2027/0001"],
    ["2026-06-01T10:00:00Z", 42, "FV/2026/0042"],
    ["2026-06-01T10:00:00Z", 9999, "FV/2026/9999"],
    ["2026-06-01T10:00:00Z", 12345, "FV/2026/12345"],
  ])(
    "z chwili wystawienia %s i wartości sekwencji %i buduje numer %s",
    (issuedAt, value, expected) => {
      expect(buildInvoiceNumber(new Date(issuedAt), value)).toBe(expected)
    },
  )
})
