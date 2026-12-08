import { describe, expect, it } from "vitest"

import { toStatusCounts } from "./status-counts"

describe("toStatusCounts", () => {
  it("zwraca dokładnie 6 statusów w kolejności enuma, z liczbami z grup", () => {
    const result = toStatusCounts([
      { status: "CANCELLED", count: 2 },
      { status: "PAID", count: 5 },
      { status: "PENDING", count: 1 },
      { status: "PROCESSING", count: 3 },
      { status: "SHIPPED", count: 4 },
      { status: "DELIVERED", count: 7 },
    ])

    expect(result).toEqual([
      { status: "PENDING", count: 1 },
      { status: "PAID", count: 5 },
      { status: "PROCESSING", count: 3 },
      { status: "SHIPPED", count: 4 },
      { status: "DELIVERED", count: 7 },
      { status: "CANCELLED", count: 2 },
    ])
  })

  it("nadaje 0 statusowi, którego nie ma w grupach", () => {
    const result = toStatusCounts([{ status: "SHIPPED", count: 4 }])

    expect(result).toEqual([
      { status: "PENDING", count: 0 },
      { status: "PAID", count: 0 },
      { status: "PROCESSING", count: 0 },
      { status: "SHIPPED", count: 4 },
      { status: "DELIVERED", count: 0 },
      { status: "CANCELLED", count: 0 },
    ])
  })
})
