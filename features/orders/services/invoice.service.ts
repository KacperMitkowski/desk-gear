import { createElement, type ReactElement } from "react"
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer"

import { InvoicePdfDocument } from "../components/invoice-pdf-document"
import { calculateInvoice } from "../invoice-vat"
import { findInvoiceByOrderId, findOrderByNumber } from "../repositories/order.repository"
import type { InvoicePdf, InvoiceViewer } from "../types"

// Nazwa pliku załącznika (R16): `FV/2027/0001` -> `faktura-FV-2027-0001.pdf`.
function invoiceFileName(invoiceNumber: string): string {
  return `faktura-${invoiceNumber.replaceAll("/", "-")}.pdf`
}

// PDF faktury zamówienia dla widza (R16-R18), albo null, gdy widz go nie dostaje. Dostęp jak strony zamówienia
// (R17): admin każde zamówienie, zalogowany tylko swoje (po `userId`, cookie zamówienia nic mu nie daje), gość tylko
// zamówienie z numerem z cookie `__dg_order`. Każdy inny przypadek, nieznany numer i zamówienie bez rekordu faktury
// dają to samo null (R18), więc odpowiedź nie zdradza, czy zamówienie istnieje. Status zamówienia nie ma znaczenia:
// anulowane po PAID ma swoją fakturę dalej (R22). PDF powstaje przy każdym wywołaniu z niezmiennych danych
// zamówienia i rekordu faktury i nigdzie nie jest zapisywany (R5, D2).
export async function getInvoicePdf(
  orderNumber: string,
  viewer: InvoiceViewer,
): Promise<InvoicePdf | null> {
  if (viewer.kind === "guest" && viewer.cookieOrderNumber !== orderNumber) return null
  const order = await findOrderByNumber(orderNumber)
  if (!order) return null
  if (viewer.kind === "user" && order.userId !== viewer.userId) return null
  if (!order.invoice) return null
  const invoice = await findInvoiceByOrderId(order.id)
  if (!invoice) return null

  // Komponent zwraca <Document>, ale TypeScript widzi element z propsami komponentu, nie DocumentProps.
  const document = createElement(InvoicePdfDocument, {
    invoice,
    orderNumber: order.orderNumber,
    buyer: order.invoice,
    shippingMethod: order.shippingMethod,
    calculation: calculateInvoice(order),
  }) as unknown as ReactElement<DocumentProps>
  return { fileName: invoiceFileName(invoice.number), content: await renderToBuffer(document) }
}
