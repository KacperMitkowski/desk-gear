import { describe, expect, it } from "vitest"

import { buildOrderNumber } from "./order-number"

describe("buildOrderNumber", () => {
  it.each([
    // 31 grudnia 23:30 UTC to już 1 stycznia w Europe/Warsaw (D4).
    ["2026-12-31T23:30:00Z", 1, "DG-2027-0001"],
    ["2026-06-01T10:00:00Z", 42, "DG-2026-0042"],
    ["2026-06-01T10:00:00Z", 12345, "DG-2026-12345"],
  ])("z chwili %s i wartości sekwencji %i buduje numer %s", (createdAt, value, expected) => {
    expect(buildOrderNumber(new Date(createdAt), value)).toBe(expected)
  })
})
