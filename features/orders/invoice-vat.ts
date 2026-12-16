import { toMoney, type Money } from "@/lib/money/types"

import type { InvoiceCalculation, InvoiceLine, OrderItemView } from "./types"

// Jedna stawka VAT dla wszystkich produktów i dostawy (R8, D4): stała w kodzie, nie pole produktu w bazie.
export const VAT_RATE_PERCENT = 23

const VAT_DIVISOR_PERCENT = 100 + VAT_RATE_PERCENT

// Kwoty liczymy w groszach jako liczby całkowite, żeby zaokrąglenia były dokładne, a nie zależne od liczb zmiennoprzecinkowych.
function toGrosze(value: Money): number {
  const [zloty, grosze = "0"] = value.split(".")
  return Number(zloty) * 100 + Number(grosze.padEnd(2, "0"))
}

function fromGrosze(value: number): Money {
  return toMoney(`${Math.floor(value / 100)}.${String(value % 100).padStart(2, "0")}`)
}

// Netto z brutto: brutto / 1,23 zaokrąglone do grosza (połówki w górę), w liczbach całkowitych.
function netFromGross(grossGrosze: number): number {
  return Math.floor((grossGrosze * 100 * 2 + VAT_DIVISOR_PERCENT) / (VAT_DIVISOR_PERCENT * 2))
}

function buildLine(
  unitGrossGrosze: number,
  quantity: number,
): Pick<InvoiceLine, "quantity" | "unitNet" | "net" | "vat" | "gross"> {
  const gross = unitGrossGrosze * quantity
  const net = netFromGross(gross)
  return {
    quantity,
    unitNet: fromGrosze(netFromGross(unitGrossGrosze)),
    net: fromGrosze(net),
    vat: fromGrosze(gross - net),
    gross: fromGrosze(gross),
  }
}

// Pozycje i sumy faktury ze snapshotu zamówienia (R8, R9, R14). Dla pozycji: brutto = cena jednostkowa brutto × ilość,
// netto = brutto / 1,23, VAT = brutto - netto, cena jednostkowa netto = cena jednostkowa brutto / 1,23. Dostawa jest
// pozycją tylko przy koszcie powyżej 0,00 zł. Razem netto i VAT to sumy pozycji, razem brutto to `total` zamówienia.
export function calculateInvoice(order: {
  items: OrderItemView[]
  shipping: Money
  total: Money
}): InvoiceCalculation {
  const lines: InvoiceLine[] = order.items.map((item) => ({
    kind: "product",
    productName: item.productName,
    attributes: item.attributes,
    ...buildLine(toGrosze(item.unitPrice), item.quantity),
  }))
  const shipping = toGrosze(order.shipping)
  if (shipping > 0) lines.push({ kind: "shipping", ...buildLine(shipping, 1) })

  const sum = (pick: (line: InvoiceLine) => Money) =>
    fromGrosze(lines.reduce((acc, line) => acc + toGrosze(pick(line)), 0))
  return {
    lines,
    totalNet: sum((line) => line.net),
    totalVat: sum((line) => line.vat),
    totalGross: order.total,
  }
}
