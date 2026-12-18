import { screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// Język i komunikaty tłumacza stron; domyślnie PL, test EN podmienia je na własne.
const intl = vi.hoisted(() => ({ locale: "pl", messages: undefined as unknown }))

// Kontekst i serwis koszyka to granica z cookies i bazą; wiersz pozycji testowany osobno (cart-item-row.test.tsx).
vi.mock("@/features/cart/context", () => ({ getCartContext: vi.fn() }))
vi.mock("@/features/cart/services/cart.service", () => ({ getCart: vi.fn() }))
vi.mock("@/features/cart/components/cart-item-row", () => ({
  CartItemRow: ({ item }: { item: { productName: string } }) => <li>{item.productName}</li>,
}))
// Strony biorą teksty z getTranslations, które wymaga konfiguracji żądania (cookies, headers); test podaje tłumacza z komunikatów `intl`.
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl")
  const { messages } = await import("@/i18n/messages")
  return {
    getLocale: async () => intl.locale,
    getTranslations: async (namespace?: string) =>
      createTranslator({
        locale: intl.locale,
        messages: (intl.messages ?? messages) as never,
        namespace: namespace as never,
      }),
  }
})
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: unknown; children: React.ReactNode }) => (
    <a href={typeof href === "string" ? href : "#"} {...rest}>
      {children}
    </a>
  ),
}))

import * as cartService from "@/features/cart/services/cart.service"
import type { Cart, CartItemView } from "@/features/cart/types"
import { toMoney } from "@/lib/money/types"
import { renderWithIntl } from "@/tests/intl"

import CartPage from "./page"

const mockGetCart = vi.mocked(cartService.getCart)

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

async function renderWith(items: CartItemView[]) {
  const cart: Cart = {
    id: items.length ? "cart-1" : null,
    items,
    itemCount: items.filter((item) => item.available).length,
    total: toMoney(items.some((item) => item.available) ? "100.00" : "0.00"),
  }
  mockGetCart.mockResolvedValue(cart)
  renderWithIntl(await CartPage())
}

// Domyślny normalizator zamienia twardą spację na zwykłą; R1 wymaga U+00A0, więc tekst czytamy bez normalizacji.
const exact = (text: string) => text

const UNAVAILABLE_TEXT = "Usuń z koszyka niedostępne produkty, aby przejść do kasy."

describe("CartPage: „Do kasy”", () => {
  beforeEach(() => {
    mockGetCart.mockReset()
    intl.locale = "pl"
    intl.messages = undefined
  })

  it("przy pustym koszyku nie pokazuje „Do kasy”", async () => {
    await renderWith([])

    expect(screen.queryByText("Do kasy")).not.toBeInTheDocument()
  })

  it("przy wszystkich pozycjach dostępnych pokazuje link „Do kasy” na /checkout", async () => {
    await renderWith([makeItem("a", true), makeItem("b", true)])

    expect(screen.getByRole("link", { name: "Do kasy" })).toHaveAttribute("href", "/checkout")
  })

  it("przy mieszance pozycji dostępnych i niedostępnych pokazuje nieaktywny przycisk z wyjaśnieniem", async () => {
    await renderWith([makeItem("a", false), makeItem("b", true)])

    const button = screen.getByRole("button", { name: "Do kasy" })
    expect(button).toBeDisabled()
    expect(button).toHaveAccessibleDescription(UNAVAILABLE_TEXT)
    expect(screen.queryByRole("link", { name: "Do kasy" })).not.toBeInTheDocument()
  })

  it("przy samych niedostępnych pozycjach pokazuje nieaktywny przycisk z wyjaśnieniem", async () => {
    await renderWith([makeItem("a", false)])

    const button = screen.getByRole("button", { name: "Do kasy" })
    expect(button).toBeDisabled()
    expect(button).toHaveAccessibleDescription(UNAVAILABLE_TEXT)
    expect(screen.queryByRole("link", { name: "Do kasy" })).not.toBeInTheDocument()
  })
})

describe("CartPage: język żądania", () => {
  afterEach(() => {
    intl.locale = "pl"
    intl.messages = undefined
  })

  it("w „en” z komunikatem EN pokazuje teksty EN zamiast polskich", async () => {
    intl.locale = "en"
    intl.messages = {
      cart: {
        page: {
          title: "Basket",
          checkout: "Checkout",
          total: "Total: {total}",
          empty: { title: "Your basket is empty", browseProducts: "Browse products" },
        },
      },
    }
    mockGetCart.mockResolvedValue({ id: null, items: [], itemCount: 0, total: toMoney("0.00") })

    renderWithIntl(await CartPage(), { locale: "en", messages: intl.messages as never })

    expect(screen.getByRole("heading", { level: 1, name: "Basket" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Browse products" })).toBeInTheDocument()
    expect(screen.queryByText("Koszyk")).not.toBeInTheDocument()
  })

  it("w „en” pokazuje sumę koszyka w formacie en-GB z walutą PLN", async () => {
    intl.locale = "en"
    intl.messages = {
      cart: { page: { title: "Basket", total: "Total: {total}", checkout: "Checkout" } },
    }
    mockGetCart.mockResolvedValue({
      id: "cart-1",
      items: [makeItem("a", true)],
      itemCount: 1,
      total: toMoney("1234.00"),
    })

    renderWithIntl(await CartPage(), { locale: "en", messages: intl.messages as never })

    expect(screen.getByText("Total: PLN\u00a01,234.00", { normalizer: exact })).toBeInTheDocument()
  })

  it("w „pl” zostawia polski format sumy koszyka", async () => {
    mockGetCart.mockResolvedValue({
      id: "cart-1",
      items: [makeItem("a", true)],
      itemCount: 1,
      total: toMoney("1234.00"),
    })

    renderWithIntl(await CartPage())

    expect(screen.getByText("Razem: 1234,00 zł")).toBeInTheDocument()
  })
})
