import { describe, expect, it } from "vitest"

import { toMoney } from "@/lib/money/types"

import { calculateInvoice } from "./invoice-vat"
import type { OrderItemView } from "./types"

function item(id: string, unitPrice: string, quantity: number): OrderItemView {
  return {
    id,
    productName: `Produkt ${id}`,
    attributes: {},
    quantity,
    unitPrice: toMoney(unitPrice),
  }
}

describe("calculateInvoice", () => {
  it("liczy dla pozycji brutto z ilości, netto z brutto dzielonego przez 1,23 i VAT jako różnicę", () => {
    const invoice = calculateInvoice({
      items: [item("a", "123.00", 2)],
      shipping: toMoney("0.00"),
      total: toMoney("246.00"),
    })

    expect(invoice.lines).toEqual([
      expect.objectContaining({
        kind: "product",
        quantity: 2,
        gross: "246.00",
        net: "200.00",
        vat: "46.00",
        unitNet: "100.00",
      }),
    ])
  })

  it("zaokrągla netto pozycji z jej brutto, a cenę jednostkową netto z ceny jednostkowej brutto", () => {
    const invoice = calculateInvoice({
      items: [item("a", "249.00", 3)],
      shipping: toMoney("0.00"),
      total: toMoney("747.00"),
    })

    // 747,00 / 1,23 = 607,317... zł; 249,00 / 1,23 = 202,439... zł (3 x 202,44 dałoby 607,32 przez przypadek).
    expect(invoice.lines[0]).toMatchObject({
      gross: "747.00",
      net: "607.32",
      vat: "139.68",
      unitNet: "202.44",
    })
  })

  it("nie dodaje pozycji dostawy, gdy dostawa kosztuje 0,00 zł", () => {
    const invoice = calculateInvoice({
      items: [item("a", "123.00", 1)],
      shipping: toMoney("0.00"),
      total: toMoney("123.00"),
    })

    expect(invoice.lines.map((line) => line.kind)).toEqual(["product"])
  })

  it("dodaje na końcu pozycję dostawy z ilością 1, gdy dostawa kosztuje więcej niż 0,00 zł", () => {
    const invoice = calculateInvoice({
      items: [item("a", "123.00", 1)],
      shipping: toMoney("15.00"),
      total: toMoney("138.00"),
    })

    expect(invoice.lines.map((line) => line.kind)).toEqual(["product", "shipping"])
    expect(invoice.lines[1]).toMatchObject({
      quantity: 1,
      gross: "15.00",
      net: "12.20",
      vat: "2.80",
      unitNet: "12.20",
    })
  })

  it("podaje razem netto i VAT jako sumy pozycji, a razem brutto jako total zamówienia", () => {
    const invoice = calculateInvoice({
      items: [item("a", "249.00", 1), item("b", "123.00", 2)],
      shipping: toMoney("15.00"),
      total: toMoney("510.00"),
    })

    // netto: 202,44 + 200,00 + 12,20; VAT: 46,56 + 46,00 + 2,80.
    expect(invoice.totalNet).toBe("414.64")
    expect(invoice.totalVat).toBe("95.36")
    expect(invoice.totalGross).toBe("510.00")
  })
})
