import { describe, expect, it } from "vitest"

import { toMoney } from "@/lib/money/types"

import { getStartingVariant } from "./starting-variant"

const variant = (sku: string, price: string, stock: number) => ({
  sku,
  price: toMoney(price),
  stock,
})

describe("getStartingVariant", () => {
  it("wybiera najtańszy wariant ze stanem > 0, nawet gdy tańszy ma stan 0", () => {
    const result = getStartingVariant([
      variant("A", "50.00", 0),
      variant("B", "120.00", 3),
      variant("C", "80.00", 1),
    ])

    expect(result.sku).toBe("C")
  })

  it("porównuje ceny jako liczby, nie jako napisy", () => {
    const result = getStartingVariant([variant("A", "1000.00", 2), variant("B", "99.00", 2)])

    expect(result.sku).toBe("B")
  })

  it("przy równych cenach wśród dostępnych wybiera wariant o najniższym SKU", () => {
    const result = getStartingVariant([
      variant("B-2", "100.00", 4),
      variant("A-9", "100.00", 1),
      variant("A-1", "100.00", 0),
    ])

    expect(result.sku).toBe("A-9")
  })

  it("gdy wszystkie warianty mają stan 0, wybiera najtańszy", () => {
    const result = getStartingVariant([variant("A", "70.00", 0), variant("B", "60.00", 0)])

    expect(result.sku).toBe("B")
  })

  it("gdy wszystkie warianty mają stan 0, przy remisie ceny wybiera najniższy SKU", () => {
    const result = getStartingVariant([variant("B", "60.00", 0), variant("A", "60.00", 0)])

    expect(result.sku).toBe("A")
  })
})
