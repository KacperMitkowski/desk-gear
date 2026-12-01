import { describe, expect, it } from "vitest"

import { buildProductsQuery } from "./filters-url"
import { listProductsSchema } from "./schemas"

describe("buildProductsQuery", () => {
  it("wiele wartości zapisuje jako powtórzony parametr", () => {
    expect(buildProductsQuery({ category: ["keyboards", "mice"], brand: ["A, B"] })).toBe(
      "/products?category=keyboards&category=mice&brand=A%2C+B",
    )
  })

  it("pomija puste tablice i wartości domyślne", () => {
    expect(buildProductsQuery({ category: [], brand: [], sort: "newest", page: 1 })).toBe(
      "/products",
    )
  })
})

describe("listProductsSchema: granice ceny", () => {
  it("pusta wartość oznacza brak granicy", () => {
    const { priceMin, priceMax } = listProductsSchema.parse({ priceMin: "", priceMax: " " })
    expect(priceMin).toBeUndefined()
    expect(priceMax).toBeUndefined()
  })

  it("jawne 0 pozostaje granicą, a niepoprawna wartość jest ignorowana", () => {
    const { priceMin, priceMax } = listProductsSchema.parse({ priceMin: "0", priceMax: "abc" })
    expect(priceMin).toBe(0)
    expect(priceMax).toBeUndefined()
  })
})

describe("listProductsSchema: filtry wielokrotnego wyboru", () => {
  it("brak parametru daje pustą tablicę", () => {
    expect(listProductsSchema.parse({})).toMatchObject({ category: [], brand: [] })
  })

  it("pojedyncza wartość daje tablicę jednoelementową", () => {
    expect(listProductsSchema.parse({ category: "keyboards" }).category).toEqual(["keyboards"])
  })

  it("odrzuca puste wartości i duplikaty", () => {
    expect(listProductsSchema.parse({ brand: ["A", "", "B", "A", " "] }).brand).toEqual(["A", "B"])
  })
})
