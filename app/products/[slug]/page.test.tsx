import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

// Strony biorą język i teksty z getLocale i getTranslations, które wymagają konfiguracji żądania (cookies, headers); test podaje język żądania (domyślnie PL) i tłumacza z tych samych komunikatów.
const request = vi.hoisted(() => ({ locale: "pl" }))
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl")
  const { messages } = await import("@/i18n/messages")
  return {
    getLocale: async () => request.locale,
    getTranslations: async (namespace?: string) =>
      createTranslator({
        locale: "pl",
        messages: messages as never,
        namespace: namespace as never,
      }),
  }
})
// next/image sprowadzamy do prostego <img> (jsdom nie optymalizuje obrazów); `fill`/`priority` nie są atrybutami <img>.
vi.mock("next/image", () => ({
  default: (props: Record<string, unknown>) => {
    const imgProps = { ...props }
    delete imgProps.fill
    delete imgProps.priority
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    return <img {...imgProps} />
  },
}))
vi.mock("@/features/products/services/product.service", () => ({ getBySlug: vi.fn() }))
// Server Action koszyka to granica z bazą i cookies; formularz dodawania woła ją tylko po kliknięciu.
const addToCartAction = vi.hoisted(() => vi.fn())
vi.mock("@/features/cart/actions/add-to-cart.action", () => ({ addToCartAction }))

// Serce listy życzeń: akcje to granica z bazą (klik w tych testach tylko u gościa), sesja i serwis listy są mockowane.
vi.mock("@/features/wishlist/actions/add-to-wishlist.action", () => ({
  addToWishlistAction: vi.fn(),
}))
vi.mock("@/features/wishlist/actions/remove-from-wishlist.action", () => ({
  removeFromWishlistAction: vi.fn(),
}))
vi.mock("@/features/wishlist/services/wishlist.service", () => ({
  getWishlistedProductIds: vi.fn(),
}))
vi.mock("@/lib/auth/auth", () => ({ auth: vi.fn() }))
const navigation = vi.hoisted(() => ({ push: vi.fn<(href: string) => void>() }))
vi.mock("next/navigation", () => ({
  usePathname: () => "/products/desk",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: navigation.push }),
}))

import * as productService from "@/features/products/services/product.service"
import { toMoney } from "@/lib/money/types"
import * as wishlistService from "@/features/wishlist/services/wishlist.service"
import { auth } from "@/lib/auth/auth"
import { renderWithIntl } from "@/tests/intl"
import "@/lib/validation/zod-error-map"
import ProductPage, { generateMetadata } from "./page"

const ATTRS = {
  categoryType: "keyboard",
  layout: "TKL",
  switch: "Brown",
  color: "Czarny",
} as const

const mockGetBySlug = vi.mocked(productService.getBySlug)
const mockAuth = vi.mocked(auth) as unknown as { mockResolvedValue: (value: unknown) => void }
const mockWishlisted = vi.mocked(wishlistService.getWishlistedProductIds)

async function renderPage(slug: string) {
  return renderWithIntl(await ProductPage({ params: Promise.resolve({ slug }) }))
}

describe("ProductPage", () => {
  beforeEach(() => {
    mockGetBySlug.mockReset()
    request.locale = "pl"
  })

  it.each([
    ["en", "PLN 1,234.00"],
    ["pl", "1234,00 zł"],
  ])(
    "przy języku żądania „%s” pokazuje cenę wariantu startowego w jego formacie",
    async (locale, price) => {
      request.locale = locale
      mockGetBySlug.mockResolvedValue({
        id: "p-1",
        slug: "desk",
        name: "Biurko",
        brand: null,
        description: "Opis.",
        isActive: true,
        variants: [
          { id: "v1", sku: "DESK", stock: 1, price: toMoney("1234.00"), attributes: ATTRS },
        ],
        images: [],
      })

      await renderPage("desk")

      expect(screen.getByText(price)).toBeInTheDocument()
    },
  )

  it("pokazuje markę, nazwę jako h1 i opis produktu o slugu z adresu", async () => {
    mockGetBySlug.mockResolvedValue({
      id: "p-1",

      slug: "mx-keys",
      name: "MX Keys",
      brand: "Logitech",
      description: "Klawiatura bezprzewodowa.",
      isActive: true,
      variants: [
        { id: "v1", sku: "MX-KEYS", stock: 5, price: toMoney("249.00"), attributes: ATTRS },
      ],
      images: [],
    })

    await renderPage("mx-keys")

    expect(mockGetBySlug).toHaveBeenCalledWith("mx-keys")
    expect(screen.getByRole("heading", { level: 1, name: "MX Keys" })).toBeInTheDocument()
    expect(screen.getByText("Logitech")).toBeInTheDocument()
    expect(screen.getByText("Klawiatura bezprzewodowa.")).toBeInTheDocument()
  })

  it("nie pokazuje elementu marki dla produktu bez marki", async () => {
    mockGetBySlug.mockResolvedValue({
      id: "p-1",

      slug: "cable",
      name: "Kabel USB",
      brand: null,
      description: "Kabel do ładowania.",
      isActive: true,
      variants: [
        { id: "v2", sku: "CABLE-1M", stock: 5, price: toMoney("19.00"), attributes: ATTRS },
      ],
      images: [],
    })

    const { container } = await renderPage("cable")

    expect(screen.getByRole("heading", { level: 1, name: "Kabel USB" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 1 }).previousElementSibling).toBeNull()
    expect(container).toHaveTextContent("Kabel do ładowania.")
  })

  it("pokazuje cenę wariantu startowego: najtańszego dostępnego, a nie najtańszego w ogóle", async () => {
    mockGetBySlug.mockResolvedValue({
      id: "p-1",

      slug: "chair",
      name: "Krzesło",
      brand: null,
      description: "Opis.",
      isActive: true,
      variants: [
        { id: "v1", sku: "A", stock: 0, price: toMoney("50.00"), attributes: ATTRS },
        { id: "v2", sku: "B", stock: 3, price: toMoney("120.00"), attributes: ATTRS },
        { id: "v3", sku: "C", stock: 1, price: toMoney("200.00"), attributes: ATTRS },
      ],
      images: [],
    })

    await renderPage("chair")

    expect(screen.getByText(/120,00\s*zł/)).toBeInTheDocument()
    expect(screen.queryByText(/50,00\s*zł/)).not.toBeInTheDocument()
  })

  it.each([
    ["stan > 0", 7, "W magazynie", "Brak w magazynie"],
    ["stan 0", 0, "Brak w magazynie", "W magazynie"],
  ])(
    "przy wariancie startowym ze stanem: %s pokazuje dostępność bez liczby sztuk",
    async (_case, stock, shown, hidden) => {
      mockGetBySlug.mockResolvedValue({
        id: "p-1",

        slug: "desk",
        name: "Biurko",
        brand: null,
        description: "Opis.",
        isActive: true,
        variants: [{ id: "v1", sku: "DESK", stock, price: toMoney("899.00"), attributes: ATTRS }],
        images: [],
      })

      const { container } = await renderPage("desk")

      expect(screen.getByText(shown)).toBeInTheDocument()
      expect(screen.queryByText(hidden)).not.toBeInTheDocument()
      expect(container).not.toHaveTextContent(/\b7\b/)
    },
  )

  it.each([
    ["stan > 0", 7, false],
    ["stan 0", 0, true],
  ])(
    "przycisk „Dodaj do koszyka” przy wariancie startowym ze stanem: %s jest wyłączony: %s",
    async (_case, stock, disabled) => {
      mockGetBySlug.mockResolvedValue({
        id: "p-1",

        slug: "desk",
        name: "Biurko",
        brand: null,
        description: "Opis.",
        isActive: true,
        variants: [{ id: "v1", sku: "DESK", stock, price: toMoney("899.00"), attributes: ATTRS }],
        images: [],
      })

      await renderPage("desk")

      const button = screen.getByRole("button", { name: "Dodaj do koszyka" })
      if (disabled) expect(button).toBeDisabled()
      else expect(button).toBeEnabled()
    },
  )

  it("„Dodaj do koszyka” dodaje wariant startowy, nie najtańszy w ogóle", async () => {
    addToCartAction.mockReset()
    addToCartAction.mockResolvedValue({ status: "success", data: null })
    mockGetBySlug.mockResolvedValue({
      id: "p-1",

      slug: "chair",
      name: "Krzesło",
      brand: null,
      description: "Opis.",
      isActive: true,
      variants: [
        { id: "v1", sku: "A", stock: 0, price: toMoney("50.00"), attributes: ATTRS },
        { id: "v2", sku: "B", stock: 3, price: toMoney("120.00"), attributes: ATTRS },
      ],
      images: [],
    })
    await renderPage("chair")

    await userEvent.setup().click(screen.getByRole("button", { name: "Dodaj do koszyka" }))

    expect(addToCartAction).toHaveBeenCalledWith({ variantId: "v2", quantity: 1 })
  })

  it("pozwala wpisać ilość najwyżej równą stanowi wariantu startowego", async () => {
    addToCartAction.mockReset()
    mockGetBySlug.mockResolvedValue({
      id: "p-1",

      slug: "desk",
      name: "Biurko",
      brand: null,
      description: "Opis.",
      isActive: true,
      variants: [{ id: "v1", sku: "DESK", stock: 3, price: toMoney("899.00"), attributes: ATTRS }],
      images: [],
    })
    await renderPage("desk")

    await userEvent.setup().type(screen.getByLabelText("Ilość"), "4", {
      initialSelectionStart: 0,
      initialSelectionEnd: 1,
    })
    await userEvent.setup().click(screen.getByRole("button", { name: "Dodaj do koszyka" }))

    expect(await screen.findByText("Wartość może wynosić najwyżej 3")).toBeInTheDocument()
    expect(addToCartAction).not.toHaveBeenCalled()
  })

  it("pokazuje galerię ze zdjęciami produktu: pierwsze duże i miniatury pod nim", async () => {
    mockGetBySlug.mockResolvedValue({
      id: "p-1",

      slug: "desk",
      name: "Biurko",
      brand: null,
      description: "Opis.",
      isActive: true,
      variants: [{ id: "v1", sku: "DESK", stock: 1, price: toMoney("899.00"), attributes: ATTRS }],
      images: [
        { path: "/products/desk.jpg", alt: "Biurko z przodu" },
        { path: "/products/desk-1.jpg", alt: "Biurko z boku" },
      ],
    })

    await renderPage("desk")

    expect(screen.getByRole("img", { name: "Biurko z przodu" })).toHaveAttribute(
      "src",
      "/products/desk.jpg",
    )
    expect(screen.getByRole("button", { name: "Pokaż zdjęcie 2 z 2" })).toBeInTheDocument()
  })

  it("dla produktu bez zdjęć pokazuje placeholder", async () => {
    mockGetBySlug.mockResolvedValue({
      id: "p-1",

      slug: "desk",
      name: "Biurko",
      brand: null,
      description: "Opis.",
      isActive: true,
      variants: [{ id: "v1", sku: "DESK", stock: 1, price: toMoney("899.00"), attributes: ATTRS }],
      images: [],
    })

    await renderPage("desk")

    expect(screen.getByRole("img", { name: "Brak zdjęcia" })).toBeInTheDocument()
  })

  it("odrzuca błąd serwisu zamiast go łapać, więc pokazuje się wspólny app/products/error.tsx", async () => {
    const failure = new Error("wadliwe atrybuty wariantu")
    mockGetBySlug.mockRejectedValueOnce(failure)

    await expect(renderPage("broken")).rejects.toBe(failure)
  })
})

describe("ProductPage: serce listy życzeń", () => {
  const HEART_ADD = "Dodaj do listy życzeń"
  const HEART_REMOVE = "Usuń z listy życzeń"

  beforeEach(() => {
    mockGetBySlug.mockReset()
    mockWishlisted.mockReset()
    mockAuth.mockResolvedValue(null)
    navigation.push.mockReset()
    mockGetBySlug.mockResolvedValue({
      id: "p-1",
      slug: "desk",
      name: "Biurko",
      brand: null,
      description: "Opis.",
      isActive: true,
      variants: [{ id: "v1", sku: "DESK", stock: 3, price: toMoney("899.00"), attributes: ATTRS }],
      images: [],
    })
  })

  it("dla zalogowanego z produktem na liście pokazuje wypełnione serce obok „Dodaj do koszyka”", async () => {
    mockAuth.mockResolvedValue({ user: { id: "u1", role: "CUSTOMER" } })
    mockWishlisted.mockResolvedValue(["p-1"])

    await renderPage("desk")

    const heart = screen.getByRole("button", { name: HEART_REMOVE })
    expect(mockWishlisted).toHaveBeenCalledWith("u1", ["p-1"])
    expect(heart.querySelector("svg")).toHaveClass("fill-current")
    expect(screen.getByRole("button", { name: "Dodaj do koszyka" }).closest("div.flex")).toBe(
      heart.parentElement,
    )
  })

  it("dla zalogowanego bez produktu na liście pokazuje puste serce", async () => {
    mockAuth.mockResolvedValue({ user: { id: "u1", role: "CUSTOMER" } })
    mockWishlisted.mockResolvedValue([])

    await renderPage("desk")

    const heart = screen.getByRole("button", { name: HEART_ADD })
    expect(heart.querySelector("svg")).not.toHaveClass("fill-current")
  })

  it("dla gościa pokazuje serce w stanie gościa: klik przenosi na logowanie z callbackUrl i nie czyta listy", async () => {
    await renderPage("desk")

    await userEvent.setup().click(screen.getByRole("button", { name: HEART_ADD }))

    expect(mockWishlisted).not.toHaveBeenCalled()
    expect(navigation.push).toHaveBeenCalledWith("/login?callbackUrl=%2Fproducts%2Fdesk")
  })
})

describe("generateMetadata", () => {
  beforeEach(() => mockGetBySlug.mockReset())

  function productWith(description: string) {
    return {
      id: "p-1",

      slug: "desk",
      name: "Biurko",
      brand: null,
      description,
      isActive: true,
      variants: [{ id: "v1", sku: "DESK", stock: 1, price: toMoney("899.00"), attributes: ATTRS }],
      images: [],
    }
  }

  it("czyta produkt przez getBySlug i podaje tytuł „{nazwa} | DeskGear”", async () => {
    mockGetBySlug.mockResolvedValue(productWith("Opis."))

    const metadata = await generateMetadata({ params: Promise.resolve({ slug: "desk" }) })

    expect(mockGetBySlug).toHaveBeenCalledWith("desk")
    expect(metadata.title).toBe("Biurko | DeskGear")
  })

  it("dla opisu dłuższego niż 160 znaków podaje dokładnie pierwsze 160 znaków", async () => {
    const description = "a".repeat(100) + "b".repeat(100)
    mockGetBySlug.mockResolvedValue(productWith(description))

    const metadata = await generateMetadata({ params: Promise.resolve({ slug: "desk" }) })

    expect(metadata.description).toBe(description.slice(0, 160))
    expect(metadata.description).toHaveLength(160)
  })

  it("nie rozcina emoji na granicy 160 znaków", async () => {
    mockGetBySlug.mockResolvedValue(productWith("a".repeat(159) + "😀" + "b"))

    const metadata = await generateMetadata({ params: Promise.resolve({ slug: "desk" }) })

    expect(metadata.description).toBe("a".repeat(159) + "😀")
  })

  it.each([
    ["krótszego niż 160 znaków", "Krótki opis."],
    ["równego 160 znakom", "x".repeat(160)],
  ])("dla opisu %s podaje cały opis", async (_case, description) => {
    mockGetBySlug.mockResolvedValue(productWith(description))

    const metadata = await generateMetadata({ params: Promise.resolve({ slug: "desk" }) })

    expect(metadata.description).toBe(description)
  })
})
