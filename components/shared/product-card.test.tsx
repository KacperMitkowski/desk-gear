import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

// next/image i next/link sprowadzamy do prostych elementów DOM (jsdom nie ma routera/optymalizacji obrazów).
vi.mock("next/image", () => ({
  default: (props: Record<string, unknown>) => {
    // `fill` nie jest poprawnym atrybutem <img> (React by ostrzegał) — odrzucamy go.
    const imgProps = { ...props }
    delete imgProps.fill
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    return <img {...imgProps} />
  },
}))
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: unknown; children: React.ReactNode }) => (
    <a href={typeof href === "string" ? href : "#"} {...rest}>
      {children}
    </a>
  ),
}))
// Serce karty to WishlistHeart: akcje to granica z bazą i cookies, a router i adres bieżącej strony to otoczenie Next.js.
vi.mock("@/features/wishlist/actions/add-to-wishlist.action", () => ({
  addToWishlistAction: vi.fn(),
}))
vi.mock("@/features/wishlist/actions/remove-from-wishlist.action", () => ({
  removeFromWishlistAction: vi.fn(),
}))
const navigation = vi.hoisted(() => ({ push: vi.fn<(href: string) => void>() }))
vi.mock("next/navigation", () => ({
  usePathname: () => "/products",
  useSearchParams: () => new URLSearchParams("category=keyboards&page=2"),
  useRouter: () => ({ push: navigation.push }),
}))

import type { ProductListItem } from "@/features/products/repositories/product.repository"
import { toMoney } from "@/lib/money/types"

import { renderWithIntl } from "@/tests/intl"

import { ProductCard } from "./product-card"

function makeProduct(overrides: Partial<ProductListItem> = {}): ProductListItem {
  return {
    id: "p1",
    slug: "keyboard-1",
    name: "Mechaniczna Klawiatura 1",
    brand: "Keychron",
    isFeatured: false,
    primaryImage: { path: "/products/keyboards-1.jpg", alt: "Zdjęcie główne" },
    priceFrom: toMoney("249.00"),
    inStock: true,
    rating: null,
    ...overrides,
  }
}

// Domyślnie gość i produkt poza listą życzeń; test podaje tylko to, co go interesuje.
function renderCard(props: Partial<React.ComponentProps<typeof ProductCard>> = {}) {
  return renderWithIntl(
    <ProductCard product={makeProduct()} inWishlist={false} isAuthenticated={false} {...props} />,
  )
}

describe("ProductCard", () => {
  beforeEach(() => navigation.push.mockReset())

  it("renderuje nazwę, markę i cenę 'od'", () => {
    renderCard()

    expect(screen.getByText("Mechaniczna Klawiatura 1")).toBeInTheDocument()
    expect(screen.getByText("Keychron")).toBeInTheDocument()
    expect(screen.getByText(/249,00/)).toBeInTheDocument()
  })

  it("pokazuje badge 'Bestseller' gdy produkt jest wyróżniony", () => {
    renderCard({ product: makeProduct({ isFeatured: true }) })
    expect(screen.getByText("Bestseller")).toBeInTheDocument()
  })

  it("nie pokazuje badge gdy produkt nie jest wyróżniony", () => {
    renderCard({ product: makeProduct({ isFeatured: false }) })
    expect(screen.queryByText("Bestseller")).not.toBeInTheDocument()
  })

  it("linkuje do PDP po slug", () => {
    renderCard({ product: makeProduct({ slug: "mouse-3" }) })
    expect(screen.getByRole("link")).toHaveAttribute("href", "/products/mouse-3")
  })

  it("renderuje obrazek główny z alt", () => {
    renderCard()
    expect(screen.getByAltText("Zdjęcie główne")).toBeInTheDocument()
  })

  it("aboveFold ładuje obrazek od razu z wysokim priorytetem (kandydat na LCP)", () => {
    renderCard({ aboveFold: true })
    const img = screen.getByAltText("Zdjęcie główne")
    expect(img).toHaveAttribute("loading", "eager")
    expect(img).toHaveAttribute("fetchpriority", "high")
  })

  it("bez aboveFold zostawia domyślne leniwe ładowanie", () => {
    renderCard()
    const img = screen.getByAltText("Zdjęcie główne")
    expect(img).not.toHaveAttribute("loading")
    expect(img).not.toHaveAttribute("fetchpriority")
  })

  it("pokazuje placeholder zamiast obrazka gdy brak primaryImage", () => {
    renderCard({ product: makeProduct({ primaryImage: null }) })
    expect(screen.getByRole("img", { name: "Brak zdjęcia" })).toBeInTheDocument()
  })

  it("nie renderuje marki gdy brand jest null", () => {
    renderCard({ product: makeProduct({ brand: null }) })
    expect(screen.queryByText("Keychron")).not.toBeInTheDocument()
  })

  it("serce stoi obok linku karty, a nie w nim, więc kliknięcie serca nie otwiera produktu", () => {
    renderCard()

    const link = screen.getByRole("link")
    const heart = screen.getByRole("button", { name: "Dodaj do listy życzeń" })
    expect(link.contains(heart)).toBe(false)
    expect(heart.closest("a")).toBeNull()
  })

  it("link karty nadal obejmuje całą kartę i prowadzi do produktu", () => {
    renderCard({ product: makeProduct({ slug: "mouse-3" }) })

    const link = screen.getByRole("link")
    expect(link).toHaveAttribute("href", "/products/mouse-3")
    expect(link).toContainElement(screen.getByAltText("Zdjęcie główne"))
    expect(link).toContainElement(screen.getByText("Mechaniczna Klawiatura 1"))
    expect(link).toContainElement(screen.getByText(/249,00/))
  })

  it("serce produktu z listy życzeń oferuje usunięcie", () => {
    renderCard({ inWishlist: true, isAuthenticated: true })

    expect(screen.getByRole("button", { name: "Usuń z listy życzeń" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Dodaj do listy życzeń" })).not.toBeInTheDocument()
  })

  it("serce produktu spoza listy życzeń oferuje dodanie", () => {
    renderCard({ inWishlist: false, isAuthenticated: true })

    expect(screen.getByRole("button", { name: "Dodaj do listy życzeń" })).toBeInTheDocument()
  })

  it("serce niezalogowanego przenosi na logowanie z adresem bieżącej listy", async () => {
    renderCard({ isAuthenticated: false })

    await userEvent.click(screen.getByRole("button", { name: "Dodaj do listy życzeń" }))

    expect(navigation.push).toHaveBeenCalledWith(
      `/login?callbackUrl=${encodeURIComponent("/products?category=keyboards&page=2")}`,
    )
  })
})

describe("ProductCard: średnia ocena (R9.3, R10)", () => {
  it("pokazuje średnią i liczbę opinii między nazwą a ceną", () => {
    renderCard({ product: makeProduct({ rating: { average: 4.3, count: 12 } }) })

    const name = screen.getByText("Mechaniczna Klawiatura 1")
    const average = screen.getByText("4,3")
    const count = screen.getByText("12 opinii")
    const price = screen.getByText(/249,00/)
    const follows = (a: Node, b: Node) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(follows(name, average)).toBe(true)
    expect(follows(count, price)).toBe(true)
  })

  it("karta produktu bez opinii nie pokazuje średniej ani liczby opinii", () => {
    renderCard({ product: makeProduct({ rating: null }) })

    expect(screen.queryByText(/opini/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Ocena/)).not.toBeInTheDocument()
  })

  it("średnia nie jest osobnym linkiem w linku karty", () => {
    renderCard({ product: makeProduct({ rating: { average: 4.3, count: 12 } }) })

    expect(screen.getAllByRole("link")).toHaveLength(1)
  })
})

describe("ProductCard w języku EN", () => {
  it("pokazuje cenę 'from' i badge z komunikatu EN", () => {
    renderWithIntl(
      <ProductCard
        product={makeProduct({ isFeatured: true })}
        inWishlist={false}
        isAuthenticated={false}
      />,
      {
        locale: "en",
        messages: { products: { list: { bestseller: "Top seller", priceFrom: "from {price}" } } },
      },
    )

    expect(screen.getByText("Top seller")).toBeInTheDocument()
    expect(screen.getByText("from PLN 249.00")).toBeInTheDocument()
  })

  it("pokazuje placeholder z angielskim aria-label, gdy brak zdjęcia i komunikat EN jest w providerze", () => {
    renderWithIntl(
      <ProductCard
        product={makeProduct({ primaryImage: null })}
        inWishlist={false}
        isAuthenticated={false}
      />,
      {
        locale: "en",
        messages: { products: { list: { imagePlaceholder: "No image" } } },
      },
    )

    expect(screen.getByRole("img", { name: "No image" })).toBeInTheDocument()
  })
})
