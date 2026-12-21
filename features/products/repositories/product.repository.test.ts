import { beforeEach, describe, expect, it, vi } from "vitest"

const product = vi.hoisted(() => ({ findMany: vi.fn(), count: vi.fn() }))
const review = vi.hoisted(() => ({ groupBy: vi.fn() }))
vi.mock("@/lib/db/prisma", () => ({ prisma: { product, review } }))

import { listProductsSchema } from "../schemas"
import { findMany } from "./product.repository"

// Seed nie gwarantuje produktu bez wariantów, więc ten warunek sprawdzamy na zapytaniu.
describe("findMany: produkty bez wariantów", () => {
  beforeEach(() => {
    product.findMany.mockResolvedValue([])
    product.count.mockResolvedValue(0)
    review.groupBy.mockResolvedValue([])
  })

  it("są pomijane na liście i w liczniku także bez filtrów", async () => {
    await findMany(listProductsSchema.parse({}))

    const where = { isActive: true, variants: { some: {} } }
    expect(product.findMany).toHaveBeenCalledWith(expect.objectContaining({ where }))
    expect(product.count).toHaveBeenCalledWith({ where })
  })
})

// Wiersz produktu w kształcie, jaki zwraca Prisma dla `LIST_INCLUDE`: jeden wariant, bez zdjęcia.
function row(id: string, priceGross: string) {
  return {
    id,
    slug: `slug-${id}`,
    name: `Produkt ${id}`,
    brand: null,
    isFeatured: false,
    isActive: true,
    images: [],
    variants: [{ priceGross, stockQuantity: 1 }],
  }
}

// Wynik `groupBy` po `productId`: średnia i liczba opinii produktu.
function group(productId: string, average: number, count: number) {
  return { productId, _avg: { rating: average }, _count: { _all: count } }
}

describe("findMany: średnia ocena i liczba opinii na liście (R9.3, R10, D7)", () => {
  beforeEach(() => {
    product.findMany.mockReset()
    product.count.mockReset()
    review.groupBy.mockReset()
  })

  it("najnowsze: pozycja ma średnią i liczbę swoich opinii, produkt bez opinii ma null, a opinie czyta jedno zapytanie grupujące o produkty strony", async () => {
    product.findMany.mockResolvedValue([row("a", "10.00"), row("b", "20.00")])
    product.count.mockResolvedValue(2)
    review.groupBy.mockResolvedValue([group("a", 4.25, 4)])

    const { items } = await findMany(listProductsSchema.parse({ sort: "newest" }))

    expect(items.map((item) => item.rating)).toEqual([{ average: 4.25, count: 4 }, null])
    expect(review.groupBy).toHaveBeenCalledTimes(1)
    expect(review.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { hiddenAt: null, productId: { in: ["a", "b"] } } }),
    )
  })

  it("sortowanie po cenie: oceny dostają produkty bieżącej strony, a nie wszystkie pasujące", async () => {
    const rows = Array.from({ length: 13 }, (_, i) =>
      row(`p${String(i).padStart(2, "0")}`, `${i + 1}.00`),
    )
    product.findMany.mockResolvedValue(rows)
    product.count.mockResolvedValue(13)
    review.groupBy.mockResolvedValue([group("p00", 3, 2)])

    // price-desc: najdroższy p12 otwiera stronę 1, najtańszy p00 jest jedyny na stronie 2.
    const page2 = await findMany(listProductsSchema.parse({ sort: "price-desc", page: 2 }))

    expect(page2.items.map((item) => [item.id, item.rating])).toEqual([
      ["p00", { average: 3, count: 2 }],
    ])
    expect(review.groupBy).toHaveBeenCalledTimes(1)
    expect(review.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { hiddenAt: null, productId: { in: ["p00"] } } }),
    )
  })
})
