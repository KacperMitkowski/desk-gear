import { createElement, type ReactElement } from "react"
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer"

import type { Locale } from "@/i18n/locale"

import { InvoicePdfDocument } from "../components/invoice-pdf-document"
import { calculateInvoice } from "../invoice-vat"
import { findInvoiceByOrderId, findOrderByNumber } from "../repositories/order.repository"
import type { InvoicePdf, InvoiceViewer, OrderView } from "../types"

const FILE_NAME_PREFIX: Record<Locale, string> = { pl: "faktura", en: "invoice" }

// Nazwa pliku w języku zamówienia (R13): `FV/2027/0001` -> `faktura-FV-2027-0001.pdf` w „pl”, `invoice-FV-2027-0001.pdf` w „en”.
function invoiceFileName(invoiceNumber: string, locale: Locale): string {
  return `${FILE_NAME_PREFIX[locale]}-${invoiceNumber.replaceAll("/", "-")}.pdf`
}

// PDF faktury zamówienia dla widza (R16-R18), albo null, gdy widz go nie dostaje. Dostęp jak strony zamówienia
// (R17): admin każde zamówienie, zalogowany tylko swoje (po `userId`, cookie zamówienia nic mu nie daje), gość tylko
// zamówienie z numerem z cookie `__dg_order`. Każdy inny przypadek, nieznany numer i zamówienie bez rekordu faktury
// dają to samo null (R18), więc odpowiedź nie zdradza, czy zamówienie istnieje. Status zamówienia nie ma znaczenia:
// anulowane po PAID ma swoją fakturę dalej (R22). PDF powstaje przy każdym wywołaniu z niezmiennych danych
// zamówienia i rekordu faktury i nigdzie nie jest zapisywany (R5, D2). Język faktury to język zamówienia, nie
// żądania, więc nie zależy od widza ani od tego, jak faktura trafia do klienta (R10, R27).
export async function getInvoicePdf(
  orderNumber: string,
  viewer: InvoiceViewer,
): Promise<InvoicePdf | null> {
  if (viewer.kind === "guest" && viewer.cookieOrderNumber !== orderNumber) return null
  const order = await findOrderByNumber(orderNumber)
  if (!order) return null
  if (viewer.kind === "user" && order.userId !== viewer.userId) return null
  return buildInvoicePdf(order)
}

// PDF faktury zamówienia bez kontroli dostępu widza (D1): wspólne budowanie dokumentu dla pobrania (`getInvoicePdf`,
// po kontroli dostępu) i dla maila z potwierdzeniem (zamówienie z jego własnego odczytu). Zamówienie bez rekordu
// faktury daje null. Te same dane dają te same bajty (R2).
export async function buildInvoicePdf(order: OrderView): Promise<InvoicePdf | null> {
  if (!order.invoice) return null
  const invoice = await findInvoiceByOrderId(order.id)
  if (!invoice) return null

  // Komponent zwraca <Document>, ale TypeScript widzi element z propsami komponentu, nie DocumentProps.
  const document = createElement(InvoicePdfDocument, {
    locale: order.locale,
    invoice,
    orderNumber: order.orderNumber,
    buyer: order.invoice,
    shippingMethod: order.shippingMethod,
    calculation: calculateInvoice(order),
  }) as unknown as ReactElement<DocumentProps>
  return {
    fileName: invoiceFileName(invoice.number, order.locale),
    content: await renderToBuffer(document),
  }
}
