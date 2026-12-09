import { describe, expect, it } from "vitest"

import { buildAdminOrderHref, parseAdminOrderBack } from "./admin-order-back"

describe("buildAdminOrderHref", () => {
  it("nie dodaje back dla listy bez filtra na stronie 1", () => {
    expect(buildAdminOrderHref("DG-2026-0001", "/admin/orders")).toBe("/admin/orders/DG-2026-0001")
  })

  it("dodaje adres listy z filtrami i stroną jako zakodowany parametr back", () => {
    expect(buildAdminOrderHref("DG-2026-0001", "/admin/orders?status=PAID&page=2")).toBe(
      "/admin/orders/DG-2026-0001?back=%2Fadmin%2Forders%3Fstatus%3DPAID%26page%3D2",
    )
  })

  it("daje back, który po odczycie wraca na ten sam adres listy", () => {
    const list = "/admin/orders?q=jan+kowalski&from=2026-03-01&page=3"
    const href = buildAdminOrderHref("DG-2026-0001", list)
    const back = new URL(href, "http://localhost").searchParams.get("back") ?? undefined

    expect(parseAdminOrderBack(back)).toBe(list)
  })
})

describe("parseAdminOrderBack", () => {
  it.each([
    ["sama ścieżka listy", "/admin/orders"],
    ["lista z filtrami i stroną", "/admin/orders?status=PAID&from=2026-03-01&page=2"],
    ["lista z zakodowanym tekstem szukania", "/admin/orders?q=jan%20kowalski"],
    ["lista z pustym zapytaniem", "/admin/orders?"],
  ])("zwraca adres z back dla: %s", (_label, back) => {
    expect(parseAdminOrderBack(back)).toBe(back)
  })

  it("bierze pierwszą wartość powtórzonego parametru back", () => {
    expect(parseAdminOrderBack(["/admin/orders?page=2", "/admin/orders?page=3"])).toBe(
      "/admin/orders?page=2",
    )
    expect(parseAdminOrderBack(["//evil.example", "/admin/orders?page=3"])).toBe("/admin/orders")
  })

  it.each([
    ["brak parametru", undefined],
    ["pusty", ""],
    ["adres zewnętrzny", "https://evil.example/admin/orders"],
    ["adres względem protokołu", "//evil.example/admin/orders"],
    ["ukośnik i odwrotny ukośnik", "/\\evil.example/admin/orders"],
    ["schemat javascript", "javascript:alert(1)"],
    ["ścieżka bez ukośnika na początku", "admin/orders"],
    ["spacja przed ścieżką", " /admin/orders"],
    ["inna ścieżka panelu", "/admin"],
    ["szczegóły zamówienia", "/admin/orders/DG-2026-0001"],
    ["wyjście poza listę", "/admin/orders/../../evil"],
    ["ścieżka z dopiskiem", "/admin/ordersx"],
    ["fragment zamiast zapytania", "/admin/orders#page=2"],
    ["znak nowej linii", "/admin/orders?q=a\nb"],
    ["znak tabulacji", "/admin/orders?\tq=a"],
    ["znak NUL", "/admin/orders?q=\u0000"],
    ["znak DEL", "/admin/orders?q=\u007F"],
    ["zakodowany znak sterujący", "/admin/orders?q=%0A"],
    ["procent bez dwóch cyfr szesnastkowych", "/admin/orders?q=%ZZ"],
    ["urwany procent", "/admin/orders?q=50%"],
    ["niepełna sekwencja UTF-8", "/admin/orders?q=%E0%A4%A"],
  ])("zwraca listę bez filtrów dla: %s", (_label, back) => {
    expect(parseAdminOrderBack(back)).toBe("/admin/orders")
  })
})
