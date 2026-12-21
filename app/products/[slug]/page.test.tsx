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
// Sekcja opinii czyta bazę przez serwis opinii (granica z bazą); tu go podajemy.
vi.mock("@/features/reviews/services/review.service", () => ({ getReviewsSectionData: vi.fn() }))
const navigation = vi.hoisted(() => ({ push: vi.fn<(href: string) => void>() }))
vi.mock("next/navigation", () => ({
  usePathname: () => "/products/desk",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: navigation.push }),
}))

import * as productService from "@/features/products/services/product.service"
import { toMoney } from "@/lib/money/types"
import * as reviewService from "@/features/reviews/services/review.service"
import * as wishlistService from "@/features/wishlist/services/wishlist.service"
import { auth } from "@/lib/auth/auth"
import { renderWithIntl } from "@/tests/intl"
import type { SearchParams } from "@/lib/url/search-params"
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

const mockReviews = vi.mocked(reviewService.getReviewsSectionData)
const NO_REVIEWS = {
  items: [],
  total: 0,
  page: 1,
  pageCount: 1,
  viewer: { status: "guest" as const },
  rating: null,
}

// Domyślnie produkt bez opinii: testy poza sekcją opinii jej nie dotyczą.
beforeEach(() => {
  mockReviews.mockReset()
  mockReviews.mockResolvedValue(NO_REVIEWS)
})

async function renderPage(slug: string, searchParams: SearchParams = {}) {
  return renderWithIntl(
    await ProductPage({
      params: Promise.resolve({ slug }),
      searchParams: Promise.resolve(searchParams),
    }),
  )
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

describe("ProductPage: sekcja opinii", () => {
  beforeEach(() => {
    mockGetBySlug.mockReset()
    mockAuth.mockResolvedValue(null)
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

  it("pod dwukolumnową siatką produktu pokazuje sekcję „Opinie”, a siatka zostaje bez zmian", async () => {
    const { container } = await renderPage("desk")

    const heading = screen.getByRole("heading", { level: 2, name: "Opinie" })
    const grid = container.firstElementChild
    expect(grid).toContainElement(screen.getByRole("heading", { level: 1, name: "Biurko" }))
    expect(grid).toContainElement(screen.getByRole("button", { name: "Dodaj do koszyka" }))
    expect(grid).toContainElement(screen.getByRole("button", { name: "Dodaj do listy życzeń" }))
    expect(grid).toHaveTextContent("899,00 zł")
    expect(grid).not.toContainElement(heading)
    expect(heading.closest("section")).toBe(grid?.nextElementSibling)
  })

  it("dla produktu bez opinii pokazuje „Brak opinii” i nie pokazuje paginacji", async () => {
    await renderPage("desk")

    expect(screen.getByText("Brak opinii")).toBeInTheDocument()
    expect(screen.queryByRole("navigation", { name: "Paginacja" })).not.toBeInTheDocument()
  })

  it("czyta opinie produktu o id z bazy, ze stroną z parametru reviewsPage", async () => {
    await renderPage("desk", { reviewsPage: "2" })

    expect(mockReviews).toHaveBeenCalledWith("p-1", "2", null)
  })

  it("pokazuje opinie ze strony i linki paginacji z parametrem reviewsPage", async () => {
    mockReviews.mockResolvedValue({
      items: [
        {
          id: "r-1",
          rating: 5,
          text: "Pierwsza opinia o biurku.",
          createdAt: new Date("2026-03-05T10:00:00Z"),
        },
        {
          id: "r-2",
          rating: 2,
          text: "Druga opinia o biurku.",
          createdAt: new Date("2026-03-04T10:00:00Z"),
        },
      ],
      total: 25,
      page: 2,
      pageCount: 3,
      viewer: { status: "guest" },
      rating: null,
    })

    await renderPage("desk", { reviewsPage: "2" })

    expect(screen.queryByText("Brak opinii")).not.toBeInTheDocument()
    const items = screen.getAllByRole("listitem")
    expect(items).toHaveLength(2)
    expect(items[0]).toHaveTextContent("Pierwsza opinia o biurku.")
    expect(items[1]).toHaveTextContent("Druga opinia o biurku.")
    expect(screen.getByRole("link", { name: "Poprzednia" })).toHaveAttribute(
      "href",
      "/products/desk?reviewsPage=1#reviews",
    )
    expect(screen.getByRole("link", { name: "Następna" })).toHaveAttribute(
      "href",
      "/products/desk?reviewsPage=3#reviews",
    )
  })
})

describe("ProductPage: średnia ocena", () => {
  beforeEach(() => {
    mockGetBySlug.mockReset()
    mockAuth.mockResolvedValue(null)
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

  it("pod ceną pokazuje średnią i liczbę opinii jako link do sekcji opinii, a to samo w nagłówku sekcji obok tytułu (R9.1, R9.2, D5)", async () => {
    mockReviews.mockResolvedValue({ ...NO_REVIEWS, rating: { average: 4.25, count: 3 } })

    const { container } = await renderPage("desk")

    const grid = container.firstElementChild
    const price = screen.getByText("899,00 zł")
    const link = screen.getByRole("link", { name: /^Ocena: 4,3 z 5,? 3 opinie$/ })
    expect(link).toHaveAttribute("href", "#reviews")
    expect(grid).toContainElement(link)
    expect(price.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    const section = screen.getByRole("heading", { level: 2, name: "Opinie" }).closest("section")
    expect(section).toHaveTextContent("4,3")
    expect(section).toHaveTextContent("3 opinie")
    expect(section?.querySelector("a[href='#reviews']")).toBeNull()
  })

  it("dla produktu bez opinii nie pokazuje średniej ani liczby, a sekcja mówi „Brak opinii” (R10)", async () => {
    const { container } = await renderPage("desk")

    expect(screen.queryByRole("link", { name: /Ocena/ })).not.toBeInTheDocument()
    expect(container).not.toHaveTextContent(/\d+ opini/)
    expect(container.querySelector("[data-star-fill]")).toBeNull()
    expect(screen.getByText("Brak opinii")).toBeInTheDocument()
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
