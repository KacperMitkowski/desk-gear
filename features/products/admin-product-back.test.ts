import { describe, expect, it } from "vitest"

import {
  buildAdminProductHref,
  buildAdminProductNewHref,
  parseAdminProductBack,
} from "./admin-product-back"

describe("buildAdminProductHref", () => {
  it("nie dodaje back dla listy bez filtra na stronie 1", () => {
    expect(buildAdminProductHref("p1", "/admin/products")).toBe("/admin/products/p1")
  })

  it("dodaje adres listy z filtrami i stroną jako zakodowany parametr back", () => {
    expect(buildAdminProductHref("p1", "/admin/products?status=active&page=2")).toBe(
      "/admin/products/p1?back=%2Fadmin%2Fproducts%3Fstatus%3Dactive%26page%3D2",
    )
  })

  it("daje back, który po odczycie wraca na ten sam adres listy", () => {
    const list = "/admin/products?q=mysz+bezprzewodowa&sort=name-asc&page=3"
    const href = buildAdminProductHref("p1", list)
    const back = new URL(href, "http://localhost").searchParams.get("back") ?? undefined

    expect(parseAdminProductBack(back)).toBe(list)
  })
})

describe("buildAdminProductNewHref", () => {
  it("nie dodaje back dla listy bez filtra na stronie 1", () => {
    expect(buildAdminProductNewHref("/admin/products")).toBe("/admin/products/new")
  })

  it("dodaje adres listy z filtrami i stroną jako zakodowany parametr back", () => {
    expect(buildAdminProductNewHref("/admin/products?q=mysz&page=2")).toBe(
      "/admin/products/new?back=%2Fadmin%2Fproducts%3Fq%3Dmysz%26page%3D2",
    )
  })
})

describe("parseAdminProductBack", () => {
  it.each([
    ["sama ścieżka listy", "/admin/products"],
    ["lista z filtrami i stroną", "/admin/products?status=active&sort=stock-asc&page=2"],
    ["lista z zakodowanym tekstem szukania", "/admin/products?q=mysz%20bezprzewodowa"],
    ["lista z pustym zapytaniem", "/admin/products?"],
  ])("zwraca adres z back dla: %s", (_label, back) => {
    expect(parseAdminProductBack(back)).toBe(back)
  })

  it("bierze pierwszą wartość powtórzonego parametru back", () => {
    expect(parseAdminProductBack(["/admin/products?page=2", "/admin/products?page=3"])).toBe(
      "/admin/products?page=2",
    )
    expect(parseAdminProductBack(["//evil.example", "/admin/products?page=3"])).toBe(
      "/admin/products",
    )
  })

  it.each([
    ["brak parametru", undefined],
    ["pusty", ""],
    ["adres zewnętrzny", "https://evil.example/admin/products"],
    ["adres względem protokołu", "//evil.example/admin/products"],
    ["ukośnik i odwrotny ukośnik", "/\evil.example/admin/products"],
    ["schemat javascript", "javascript:alert(1)"],
    ["ścieżka bez ukośnika na początku", "admin/products"],
    ["spacja przed ścieżką", " /admin/products"],
    ["inna ścieżka panelu", "/admin/orders"],
    ["ścieżka zaczynająca się jak lista", "/admin/products-evil"],
    ["strona dodawania produktu", "/admin/products/new"],
    ["zły kod procentowy", "/admin/products?q=%E0%A4%A"],
    ["znak sterujący", "/admin/products?q=a\nb"],
  ])("zwraca listę bez filtrów dla: %s", (_label, back) => {
    expect(parseAdminProductBack(back)).toBe("/admin/products")
  })
})
