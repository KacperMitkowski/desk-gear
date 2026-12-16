import { describe, expect, it } from "vitest"

import { toOrderInvoice } from "./order-invoice"

const COMPANY_ADDRESS = {
  fullName: "Acme Sp. z o.o.",
  line1: "ul. Firmowa 5",
  city: "Gdańsk",
  postalCode: "80-001",
  country: "Polska",
}

describe("toOrderInvoice", () => {
  it("zwraca NIP i adres do faktury z nazwą firmy jako fullName, a bez rekordu faktury numer null", () => {
    expect(
      toOrderInvoice({
        invoiceRequired: true,
        vatId: "1234563218",
        billingAddress: COMPANY_ADDRESS,
        invoiceNumber: null,
      }),
    ).toEqual({ vatId: "1234563218", billingAddress: COMPANY_ADDRESS, number: null })
  })

  it("zwraca numer z rekordu faktury obok NIP-u i adresu", () => {
    expect(
      toOrderInvoice({
        invoiceRequired: true,
        vatId: "1234563218",
        billingAddress: COMPANY_ADDRESS,
        invoiceNumber: "FV/2026/0007",
      }),
    ).toEqual({ vatId: "1234563218", billingAddress: COMPANY_ADDRESS, number: "FV/2026/0007" })
  })

  it("zwraca null, gdy faktura nie jest wymagana, także przy zapisanych NIP i adresie", () => {
    expect(
      toOrderInvoice({
        invoiceRequired: false,
        vatId: "1234563218",
        billingAddress: COMPANY_ADDRESS,
        invoiceNumber: null,
      }),
    ).toBeNull()
  })

  it("zwraca null, gdy faktura jest wymagana, ale brakuje NIP-u", () => {
    expect(
      toOrderInvoice({
        invoiceRequired: true,
        vatId: null,
        billingAddress: COMPANY_ADDRESS,
        invoiceNumber: null,
      }),
    ).toBeNull()
  })

  it("zwraca null, gdy faktura jest wymagana, ale brakuje adresu do faktury", () => {
    expect(
      toOrderInvoice({
        invoiceRequired: true,
        vatId: "1234563218",
        billingAddress: null,
        invoiceNumber: null,
      }),
    ).toBeNull()
  })
})
