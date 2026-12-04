import { describe, expect, it } from "vitest"

import { isTransitionAllowed } from "./transitions"

describe("isTransitionAllowed", () => {
  it.each([
    ["PENDING", "PAID"],
    ["PENDING", "CANCELLED"],
    ["PAID", "PROCESSING"],
    ["PAID", "CANCELLED"],
    ["PROCESSING", "SHIPPED"],
    ["PROCESSING", "CANCELLED"],
    ["SHIPPED", "DELIVERED"],
  ] as const)("allows %s -> %s", (from, to) => {
    expect(isTransitionAllowed(from, to)).toBe(true)
  })
})
