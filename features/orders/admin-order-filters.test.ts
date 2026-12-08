import { describe, expect, it } from "vitest"

import { parseAdminOrderFilters } from "./admin-order-filters"

describe("parseAdminOrderFilters", () => {
  it.each([
    ["brak parametru page", {}],
    ["pusty page", { page: "" }],
    ["nie-liczba", { page: "abc" }],
    ["liczba niecałkowita", { page: "2.5" }],
    ["zero", { page: "0" }],
    ["liczba ujemna", { page: "-3" }],
  ])("daje stronę 1 dla: %s", (_label, raw) => {
    expect(parseAdminOrderFilters(raw).page).toBe(1)
  })

  it("zwraca podaną stronę i bierze pierwszą wartość powtórzonego parametru", () => {
    expect(parseAdminOrderFilters({ page: "7" }).page).toBe(7)
    expect(parseAdminOrderFilters({ page: ["3", "9"] }).page).toBe(3)
  })
})
