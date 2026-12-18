import { isValidElement, type ReactNode } from "react"
import { describe, expect, it } from "vitest"

import type { Locale } from "@/i18n/locale"
import { toMoney } from "@/lib/money/types"

import { calculateInvoice } from "../invoice-vat"
import { InvoicePdfDocument } from "./invoice-pdf-document"

const address = {
  fullName: "Firma sp. z o.o.",
  line1: "ul. Fakturowa 5",
  city: "Kraków",
  postalCode: "30-001",
  country: "Polska",
}

// Wszystkie teksty dokumentu w kolejności; twarde spacje z Intl zamienione na zwykłe.
function documentTexts(locale: Locale): string[] {
  const texts: string[] = []
  const collect = (node: ReactNode) => {
    if (typeof node === "string" || typeof node === "number")
      texts.push(String(node).replace(/\s/g, " "))
    else if (Array.isArray(node)) node.forEach(collect)
    else if (isValidElement<{ children?: ReactNode }>(node)) collect(node.props.children)
  }
  collect(
    InvoicePdfDocument({
      locale,
      invoice: {
        number: "FV/2026/1",
        issuedAt: new Date("2026-12-16T10:00:00Z"),
        saleDate: new Date("2026-12-16T00:00:00Z"),
      },
      orderNumber: "DG-2026-0001",
      buyer: { number: null, vatId: "1234563218", billingAddress: address },
      shippingMethod: "COURIER",
      calculation: calculateInvoice({
        items: [],
        shipping: toMoney("123000.00"),
        total: toMoney("123000.00"),
      }),
    }),
  )
  return texts
}

describe("InvoicePdfDocument: kwoty w tabeli pozycji", () => {
  it("w „en” komórki mają same kwoty, waluta jest w nagłówkach kolumn i w podsumowaniu", () => {
    const texts = documentTexts("en")

    expect(texts).toEqual(
      expect.arrayContaining([
        "Unit price, net (PLN)",
        "Net value (PLN)",
        "VAT amount (PLN)",
        "Gross value (PLN)",
      ]),
    )
    const row = texts.indexOf("Delivery: Courier")
    expect(texts.slice(row + 1, row + 8)).toEqual([
      "1",
      "pcs",
      "100,000.00",
      "100,000.00",
      "23%",
      "23,000.00",
      "123,000.00",
    ])
    expect(texts).toContain("PLN 123,000.00")
  })

  it("w „pl” komórki zostają z walutą", () => {
    const texts = documentTexts("pl")

    const row = texts.indexOf("Dostawa: Kurier")
    expect(texts.slice(row + 3, row + 8)).toEqual([
      "100 000,00 zł",
      "100 000,00 zł",
      "23%",
      "23 000,00 zł",
      "123 000,00 zł",
    ])
  })
})
