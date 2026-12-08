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

describe("parseAdminOrderFilters: daty Od i Do", () => {
  it("zwraca from i to dla poprawnych dat kalendarzowych YYYY-MM-DD", () => {
    expect(parseAdminOrderFilters({ from: "2026-03-01", to: "2026-03-31" })).toMatchObject({
      from: "2026-03-01",
      to: "2026-03-31",
    })
    expect(parseAdminOrderFilters({ from: "2028-02-29" }).from).toBe("2028-02-29")
  })

  it.each([
    ["brak parametru", {}],
    ["pusty", { from: "" }],
    ["tekst", { from: "wczoraj" }],
    ["inny format", { from: "01.03.2026" }],
    ["bez zer wiodących", { from: "2026-3-1" }],
    ["data z godziną", { from: "2026-03-01T10:00" }],
    ["nieistniejący dzień", { from: "2026-02-30" }],
    ["nieistniejący miesiąc", { from: "2026-13-01" }],
    ["29 lutego w roku niewisokosowym", { from: "2026-02-29" }],
  ])("nie ustawia from dla: %s", (_label, raw) => {
    expect(parseAdminOrderFilters(raw).from).toBeUndefined()
  })

  it("traktuje błędne to jak brak daty, niezależnie od from", () => {
    const filters = parseAdminOrderFilters({ from: "2026-03-01", to: "2026-02-30" })
    expect(filters.from).toBe("2026-03-01")
    expect(filters.to).toBeUndefined()
  })

  it("bierze pierwszą wartość powtórzonego parametru", () => {
    expect(parseAdminOrderFilters({ to: ["2026-03-05", "2026-03-09"] }).to).toBe("2026-03-05")
  })

  it("zostawia Od późniejsze niż Do bez zmian", () => {
    expect(parseAdminOrderFilters({ from: "2026-03-20", to: "2026-03-10" })).toMatchObject({
      from: "2026-03-20",
      to: "2026-03-10",
    })
  })
})

describe("parseAdminOrderFilters: szukanie q", () => {
  it("zwraca przycięty tekst szukania", () => {
    expect(parseAdminOrderFilters({ q: "  DG-2026  " }).q).toBe("DG-2026")
    expect(parseAdminOrderFilters({ q: "jan@desk-gear.test" }).q).toBe("jan@desk-gear.test")
  })

  it.each([
    ["brak parametru", {}],
    ["pusty", { q: "" }],
    ["same spacje", { q: "   " }],
  ])("nie ustawia szukania dla: %s", (_label, raw) => {
    expect(parseAdminOrderFilters(raw).q).toBeUndefined()
  })

  it("bierze pierwszą wartość powtórzonego parametru q", () => {
    expect(parseAdminOrderFilters({ q: ["abc", "def"] }).q).toBe("abc")
  })
})
