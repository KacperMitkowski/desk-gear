import { describe, expect, it } from "vitest"

import {
  buildAdminProductsQuery,
  hasAdminProductFilters,
  parseAdminProductFilters,
} from "./admin-product-filters"

const CATEGORY_ID = "0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b"

describe("parseAdminProductFilters", () => {
  it("daje domyślne wartości dla pustego adresu", () => {
    expect(parseAdminProductFilters({})).toEqual({
      q: undefined,
      category: undefined,
      status: "all",
      sort: "created-desc",
      page: 1,
    })
  })

  it("zwraca wartości podane w adresie", () => {
    expect(
      parseAdminProductFilters({
        q: "klawiatura",
        category: CATEGORY_ID,
        status: "deactivated",
        sort: "stock-asc",
        page: "4",
      }),
    ).toEqual({
      q: "klawiatura",
      category: CATEGORY_ID,
      status: "deactivated",
      sort: "stock-asc",
      page: 4,
    })
  })

  it("zwraca przycięty tekst szukania, a pusty lub z samych spacji to brak szukania", () => {
    expect(parseAdminProductFilters({ q: "  SKU-1  " }).q).toBe("SKU-1")
    expect(parseAdminProductFilters({ q: "" }).q).toBeUndefined()
    expect(parseAdminProductFilters({ q: "   " }).q).toBeUndefined()
  })

  it.each(["all", "active", "deactivated"])("zwraca status %s", (status) => {
    expect(parseAdminProductFilters({ status }).status).toBe(status)
  })

  it.each(["name-asc", "name-desc", "created-asc", "created-desc", "stock-asc", "stock-desc"])(
    "zwraca sortowanie %s",
    (sort) => {
      expect(parseAdminProductFilters({ sort }).sort).toBe(sort)
    },
  )

  it.each([
    ["pusty", { page: "" }],
    ["nie-liczba", { page: "abc" }],
    ["liczba niecałkowita", { page: "2.5" }],
    ["zero", { page: "0" }],
    ["liczba ujemna", { page: "-3" }],
  ])("daje stronę 1 dla page: %s", (_label, raw) => {
    expect(parseAdminProductFilters(raw).page).toBe(1)
  })

  it.each([
    ["pusty", { status: "" }],
    ["nieznany", { status: "archived" }],
    ["inna wielkość liter", { status: "ACTIVE" }],
  ])("daje status all dla status: %s", (_label, raw) => {
    expect(parseAdminProductFilters(raw).status).toBe("all")
  })

  it.each([
    ["pusty", { category: "" }],
    ["nie identyfikator", { category: "klawiatury" }],
    ["za krótki identyfikator", { category: "0190a1b2-c3d4" }],
  ])("nie ustawia kategorii dla category: %s", (_label, raw) => {
    expect(parseAdminProductFilters(raw).category).toBeUndefined()
  })

  it.each([
    ["pusty", { sort: "" }],
    ["nieznany", { sort: "price-asc" }],
    ["sama kolumna", { sort: "name" }],
    ["inna wielkość liter", { sort: "NAME-ASC" }],
  ])("daje sortowanie created-desc dla sort: %s", (_label, raw) => {
    expect(parseAdminProductFilters(raw).sort).toBe("created-desc")
  })

  it("bierze pierwszą wartość powtórzonego parametru", () => {
    expect(parseAdminProductFilters({ page: ["3", "9"] }).page).toBe(3)
    expect(parseAdminProductFilters({ status: ["active", "deactivated"] }).status).toBe("active")
    expect(parseAdminProductFilters({ sort: ["name-desc", "stock-asc"] }).sort).toBe("name-desc")
    expect(parseAdminProductFilters({ q: ["abc", "def"] }).q).toBe("abc")
    expect(parseAdminProductFilters({ category: [CATEGORY_ID, "x"] }).category).toBe(CATEGORY_ID)
  })

  it("ignoruje błędną wartość, nie ruszając pozostałych", () => {
    expect(
      parseAdminProductFilters({ q: "mysz", status: "zły", sort: "zły", page: "zły" }),
    ).toEqual({
      q: "mysz",
      category: undefined,
      status: "all",
      sort: "created-desc",
      page: 1,
    })
  })
})

describe("hasAdminProductFilters", () => {
  it("jest fałszem bez szukania, kategorii i statusu", () => {
    expect(hasAdminProductFilters(parseAdminProductFilters({}))).toBe(false)
  })

  it("jest fałszem, gdy ustawione są tylko strona i sortowanie", () => {
    expect(hasAdminProductFilters(parseAdminProductFilters({ page: "3", sort: "name-asc" }))).toBe(
      false,
    )
  })

  it("jest fałszem dla statusu all", () => {
    expect(hasAdminProductFilters({ status: "all", sort: "created-desc" })).toBe(false)
  })

  it.each([
    ["szukanie", { q: "mysz" }],
    ["kategoria", { category: CATEGORY_ID }],
    ["status aktywne", { status: "active" }],
    ["status wyłączone", { status: "deactivated" }],
  ])("jest prawdą dla: %s", (_label, raw) => {
    expect(hasAdminProductFilters(parseAdminProductFilters(raw))).toBe(true)
  })
})

describe("buildAdminProductsQuery", () => {
  it("zwraca samą ścieżkę listy bez parametrów", () => {
    expect(buildAdminProductsQuery({})).toBe("/admin/products")
  })

  it("pomija wartości domyślne: status all, sortowanie created-desc i stronę 1", () => {
    expect(buildAdminProductsQuery({ status: "all", sort: "created-desc", page: 1 })).toBe(
      "/admin/products",
    )
  })

  it("dodaje tylko ustawione szukanie, kategorię, status, sortowanie i stronę powyżej 1", () => {
    const query = buildAdminProductsQuery({
      q: "mysz",
      category: CATEGORY_ID,
      status: "active",
      sort: "name-asc",
      page: 3,
    })
    const url = new URL(query, "http://localhost")
    expect(url.pathname).toBe("/admin/products")
    expect(Object.fromEntries(url.searchParams)).toEqual({
      q: "mysz",
      category: CATEGORY_ID,
      status: "active",
      sort: "name-asc",
      page: "3",
    })
  })

  it("koduje znaki specjalne szukania", () => {
    const url = new URL(buildAdminProductsQuery({ q: "100% a_b\\c &x" }), "http://localhost")
    expect(url.searchParams.get("q")).toBe("100% a_b\\c &x")
  })

  it("daje adres, który parser czyta z powrotem do tych samych wartości", () => {
    const filters = {
      q: "mysz",
      category: CATEGORY_ID,
      status: "deactivated" as const,
      sort: "stock-desc" as const,
      page: 2,
    }
    const url = new URL(buildAdminProductsQuery(filters), "http://localhost")
    expect(parseAdminProductFilters(Object.fromEntries(url.searchParams))).toEqual(filters)
  })
})
