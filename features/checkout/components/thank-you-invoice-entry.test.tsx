import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import type { OrderInvoice } from "@/features/orders/types"

import { ThankYouInvoiceEntry } from "./thank-you-invoice-entry"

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
}

function renderInList(value: OrderInvoice | null) {
  return render(
    <dl data-testid="list">
      <ThankYouInvoiceEntry invoice={value} />
    </dl>,
  )
}

function lines() {
  const lines = screen.getAllByRole("paragraph").map((p) => p.textContent)
  return lines
}

describe("ThankYouInvoiceEntry", () => {
  it("shows the Faktura term with company, NIP, street, flat, postal code with city and country in order", () => {
    renderInList(invoice)

    expect(screen.getByText("Faktura").tagName).toBe("DT")
    expect(lines()).toEqual([
      "Acme Sp. z o.o.",
      "NIP: 1234563218",
      "Firmowa 5",
      "lok. 7",
      "30-001 Kraków",
      "Polska",
    ])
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
})
