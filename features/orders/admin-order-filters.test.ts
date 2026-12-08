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

  it.each(["PENDING", "PAID", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"])(
    "zwraca status %s z adresu",
    (status) => {
      expect(parseAdminOrderFilters({ status }).status).toBe(status)
    },
  )

  it.each([
    ["brak parametru", {}],
    ["pusty", { status: "" }],
    ["nieznany status", { status: "REFUNDED" }],
    ["inna wielkość liter", { status: "paid" }],
  ])("nie ustawia filtra statusu dla: %s", (_label, raw) => {
    expect(parseAdminOrderFilters(raw).status).toBeUndefined()
  })

  it("bierze pierwszą wartość powtórzonego parametru status", () => {
    expect(parseAdminOrderFilters({ status: ["SHIPPED", "PAID"] }).status).toBe("SHIPPED")
    expect(parseAdminOrderFilters({ status: ["x", "PAID"] }).status).toBeUndefined()
  })
})
