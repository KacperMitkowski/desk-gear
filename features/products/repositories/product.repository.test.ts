import { beforeEach, describe, expect, it, vi } from "vitest"

const product = vi.hoisted(() => ({ findMany: vi.fn(), count: vi.fn() }))
vi.mock("@/lib/db/prisma", () => ({ prisma: { product } }))

import { listProductsSchema } from "../schemas"
import { findMany } from "./product.repository"

// Seed nie gwarantuje produktu bez wariantów, więc ten warunek sprawdzamy na zapytaniu.
describe("findMany: produkty bez wariantów", () => {
  beforeEach(() => {
    product.findMany.mockResolvedValue([])
    product.count.mockResolvedValue(0)
  })

  it("są pomijane na liście i w liczniku także bez filtrów", async () => {
    await findMany(listProductsSchema.parse({}))

    const where = { isActive: true, variants: { some: {} } }
    expect(product.findMany).toHaveBeenCalledWith(expect.objectContaining({ where }))
    expect(product.count).toHaveBeenCalledWith({ where })
  })
})
