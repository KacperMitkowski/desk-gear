import { screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import type { AbstractIntlMessages } from "next-intl"

import { messagesEn } from "@/i18n/messages"
import { renderWithIntl } from "@/tests/intl"

import type { OrderStatus } from "@/lib/generated/prisma"
import type { OrderInvoice } from "@/features/orders/types"

import { OrderInvoiceEntry } from "./order-invoice-entry"

const invoice: OrderInvoice = {
  vatId: "1234563218",
  billingAddress: {
    fullName: "Acme Sp. z o.o.",
    line1: "Firmowa 5",
    line2: "lok. 7",
    city: "Kraków",
    postalCode: "30-001",
    country: "Polska",
  },
  number: null,
}

function renderInList(
  value: OrderInvoice | null,
  {
    orderNumber = "DG-2026-0001",
    status = "PAID",
  }: { orderNumber?: string; status?: OrderStatus } = {},
) {
  return renderWithIntl(
    <dl data-testid="list">
      <OrderInvoiceEntry invoice={value} orderNumber={orderNumber} status={status} />
    </dl>,
  )
}

function lines() {
  const lines = screen.getAllByRole("paragraph").map((p) => p.textContent)
  return lines
}

const BUYER_LINES = [
  "Acme Sp. z o.o.",
  "NIP: 1234563218",
  "Firmowa 5",
  "lok. 7",
  "30-001 Kraków",
  "Polska",
]

describe("OrderInvoiceEntry", () => {
  it("shows the Faktura term with company, NIP, street, flat, postal code with city and country in order", () => {
    renderInList(invoice)

    expect(screen.getByText("Faktura").tagName).toBe("DT")
    expect(lines()).toEqual(BUYER_LINES)
  })

  it("leaves out the flat line without an empty line in its place", () => {
    const { fullName, line1, city, postalCode, country } = invoice.billingAddress
    renderInList({
      ...invoice,
      billingAddress: { fullName, line1, city, postalCode, country },
    })

    expect(lines()).toEqual([
      "Acme Sp. z o.o.",
      "NIP: 1234563218",
      "Firmowa 5",
      "30-001 Kraków",
      "Polska",
    ])
  })

  it("renders nothing without an invoice", () => {
    renderInList(null)

    expect(screen.getByTestId("list")).toBeEmptyDOMElement()
  })

  it("shows the invoice number above the buyer data and a download link to the order's invoice route", () => {
    renderInList({ ...invoice, number: "FV/2026/0007" }, { orderNumber: "DG-2026-0042" })

    expect(lines()).toEqual(["Numer faktury: FV/2026/0007", ...BUYER_LINES])
    expect(screen.getByRole("link", { name: "Pobierz fakturę (PDF)" })).toHaveAttribute(
      "href",
      "/orders/DG-2026-0042/invoice",
    )
  })

  it("keeps the number and the download link for a cancelled order", () => {
    renderInList({ ...invoice, number: "FV/2026/0007" }, { status: "CANCELLED" })

    expect(screen.getByText("Numer faktury: FV/2026/0007")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Pobierz fakturę (PDF)" })).toBeInTheDocument()
  })

  it("tells a PENDING order that the invoice comes after payment, with no number and no link", () => {
    renderInList(invoice, { status: "PENDING" })

    expect(lines()).toEqual([
      "Faktura zostanie wystawiona po opłaceniu zamówienia.",
      ...BUYER_LINES,
    ])
    expect(screen.queryByText(/Numer faktury/)).not.toBeInTheDocument()
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
  })

  it("shows only the buyer data for a paid order that has invoice data but no invoice record", () => {
    renderInList(invoice, { status: "PAID" })

    expect(lines()).toEqual(BUYER_LINES)
    expect(screen.queryByText(/Numer faktury/)).not.toBeInTheDocument()
    expect(screen.queryByText(/zostanie wystawiona/)).not.toBeInTheDocument()
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
  })

  it("w „en” z komunikatem EN pokazuje etykietę faktury, numer, link i NIP po angielsku", () => {
    renderWithIntl(
      <dl>
        <OrderInvoiceEntry
          invoice={{ ...invoice, number: "FV/2026/0007" }}
          orderNumber="DG-2026-0042"
          status="PAID"
        />
      </dl>,
      {
        locale: "en",
        messages: {
          orders: {
            details: {
              invoice: "Invoice",
              invoiceNumber: "Invoice number: {number}",
              invoiceDownload: "Download invoice (PDF)",
              vatId: "VAT ID (NIP): {vatId}",
              address: { postalCity: "{postalCode} {city}" },
            },
          },
        },
      },
    )

    expect(screen.getByText("Invoice").tagName).toBe("DT")
    expect(screen.getByText("Invoice number: FV/2026/0007")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Download invoice (PDF)" })).toBeInTheDocument()
    expect(screen.getByText("VAT ID (NIP): 1234563218")).toBeInTheDocument()
  })

  it("w „en” pokazuje kraj adresu do faktury „Polska” jako „Poland”", () => {
    renderWithIntl(
      <dl>
        <OrderInvoiceEntry invoice={invoice} orderNumber="DG-2026-0042" status="PAID" />
      </dl>,
      { locale: "en", messages: messagesEn as unknown as AbstractIntlMessages },
    )

    expect(lines().at(-1)).toBe("Poland")
  })
})
