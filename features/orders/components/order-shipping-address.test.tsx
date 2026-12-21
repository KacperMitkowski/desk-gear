import { screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import type { AbstractIntlMessages } from "next-intl"

import { messagesEn } from "@/i18n/messages"
import { renderWithIntl } from "@/tests/intl"

import type { OrderAddress } from "../types"
import { OrderShippingAddress } from "./order-shipping-address"

const ADDRESS: OrderAddress = {
  fullName: "Jan Kowalski",
  line1: "Długa 1",
  line2: "m. 4",
  city: "Gdańsk",
  postalCode: "80-001",
  country: "Polska",
}

function lines() {
  return screen.getAllByRole("paragraph").map((p) => p.textContent)
}

describe("OrderShippingAddress", () => {
  it("w „pl” pokazuje etykietę „Adres dostawy” i adres z kodem pocztowym przed miastem", () => {
    renderWithIntl(
      <dl>
        <OrderShippingAddress address={ADDRESS} />
      </dl>,
    )

    expect(screen.getByText("Adres dostawy").tagName).toBe("DT")
    expect(lines()).toEqual(["Jan Kowalski", "Długa 1", "m. 4", "80-001 Gdańsk", "Polska"])
  })

  it("pomija wiersz mieszkania bez pustej linii na jego miejscu", () => {
    const { fullName, line1, city, postalCode, country } = ADDRESS
    renderWithIntl(
      <dl>
        <OrderShippingAddress address={{ fullName, line1, city, postalCode, country }} />
      </dl>,
    )

    expect(lines()).toEqual(["Jan Kowalski", "Długa 1", "80-001 Gdańsk", "Polska"])
  })

  it("w „en” z komunikatem EN pokazuje etykietę po angielsku", () => {
    renderWithIntl(
      <dl>
        <OrderShippingAddress address={ADDRESS} />
      </dl>,
      {
        locale: "en",
        messages: {
          orders: {
            details: {
              shippingAddress: "Delivery address",
              address: { postalCity: "{postalCode} {city}" },
            },
          },
        },
      },
    )

    expect(screen.getByText("Delivery address").tagName).toBe("DT")
    expect(screen.getByText("80-001 Gdańsk")).toBeInTheDocument()
  })

  it("w „en” pokazuje zapisany kraj „Polska” jako „Poland”", () => {
    renderWithIntl(
      <dl>
        <OrderShippingAddress address={ADDRESS} />
      </dl>,
      { locale: "en", messages: messagesEn as unknown as AbstractIntlMessages },
    )

    expect(lines().at(-1)).toBe("Poland")
  })
})
