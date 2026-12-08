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
  it("zwraca NIP i adres do faktury z nazwą firmy jako fullName, gdy faktura jest wymagana i oba dane są zapisane", () => {
    expect(
      toOrderInvoice({
        invoiceRequired: true,
        vatId: "1234563218",
        billingAddress: COMPANY_ADDRESS,
      }),
    ).toEqual({ vatId: "1234563218", billingAddress: COMPANY_ADDRESS })
  })

  it("zwraca null, gdy faktura nie jest wymagana, także przy zapisanych NIP i adresie", () => {
    expect(
      toOrderInvoice({
        invoiceRequired: false,
        vatId: "1234563218",
        billingAddress: COMPANY_ADDRESS,
      }),
    ).toBeNull()
  })

  it("zwraca null, gdy faktura jest wymagana, ale brakuje NIP-u", () => {
    expect(
      toOrderInvoice({ invoiceRequired: true, vatId: null, billingAddress: COMPANY_ADDRESS }),
    ).toBeNull()
  })

  it("zwraca null, gdy faktura jest wymagana, ale brakuje adresu do faktury", () => {
    expect(
      toOrderInvoice({ invoiceRequired: true, vatId: "1234563218", billingAddress: null }),
    ).toBeNull()
  })
})
