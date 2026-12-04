import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

// Kontekst i serwis koszyka oraz sesja to granica z cookies i bazą; formularz działa naprawdę.
vi.mock("@/features/cart/context", () => ({ getCartContext: vi.fn() }))
vi.mock("@/features/cart/services/cart.service", () => ({ getCart: vi.fn() }))
vi.mock("@/lib/auth/auth", () => ({ auth: vi.fn() }))
// Prawdziwy redirect przerywa renderowanie wyjątkiem; mock robi to samo i zapamiętuje cel.
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`)
  }),
}))

import * as cartService from "@/features/cart/services/cart.service"
import type { Cart, CartItemView } from "@/features/cart/types"
import { auth } from "@/lib/auth/auth"
import { toMoney } from "@/lib/money/types"

import CheckoutPage, { metadata } from "./page"

const mockGetCart = vi.mocked(cartService.getCart)
const mockAuth = vi.mocked(auth) as unknown as ReturnType<typeof vi.fn>

function makeItem(id: string, available: boolean): CartItemView {
  return {
    id,
    variantId: `variant-${id}`,
    sku: `SKU-${id}`,
    productName: `Produkt ${id}`,
    productSlug: `produkt-${id}`,
    image: null,
    attributes: { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "czarny" },
    quantity: 1,
    unitPrice: toMoney("100.00"),
    stock: available ? 5 : 0,
    productActive: true,
    available,
    lineTotal: toMoney("100.00"),
  }
}

function setCart(items: CartItemView[]) {
  const cart: Cart = {
    id: items.length ? "cart-1" : null,
    items,
    itemCount: items.filter((item) => item.available).length,
    total: toMoney("100.00"),
  }
  mockGetCart.mockResolvedValue(cart)
}

describe("CheckoutPage", () => {
  beforeEach(() => {
    mockGetCart.mockReset()
    mockAuth.mockReset()
    mockAuth.mockResolvedValue(null)
  })

  it("przekierowuje na /cart przy pustym koszyku", async () => {
    setCart([])

    await expect(CheckoutPage()).rejects.toThrow("NEXT_REDIRECT:/cart")
  })

  it("przekierowuje na /cart, gdy którakolwiek pozycja jest niedostępna", async () => {
    setCart([makeItem("a", true), makeItem("b", false)])

    await expect(CheckoutPage()).rejects.toThrow("NEXT_REDIRECT:/cart")
  })

  it("przy dostępnych pozycjach pokazuje nagłówek „Zamówienie” nad formularzem z krokiem Kontakt", async () => {
    setCart([makeItem("a", true)])

    render(await CheckoutPage())

    const heading = screen.getByRole("heading", { level: 1, name: "Zamówienie" })
    const form = screen.getByLabelText("E-mail").closest("form")
    expect(heading.compareDocumentPosition(form!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(screen.getByRole("heading", { name: "Kontakt" })).toBeInTheDocument()
    expect(metadata.title).toBe("Zamówienie | DeskGear")
  })

  it("wypełnia „E-mail” e-mailem konta zalogowanego, a dla gościa zostawia puste", async () => {
    setCart([makeItem("a", true)])
    mockAuth.mockResolvedValue({ user: { id: "u1", email: "jan@example.com" } })
    const { unmount } = render(await CheckoutPage())
    expect(screen.getByLabelText("E-mail")).toHaveValue("jan@example.com")
    unmount()

    mockAuth.mockResolvedValue(null)
    render(await CheckoutPage())
    expect(screen.getByLabelText("E-mail")).toHaveValue("")
  })
})
