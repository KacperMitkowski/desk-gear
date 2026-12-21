import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

// Strony biorą teksty z getTranslations, które wymaga konfiguracji żądania (cookies, headers); test podaje tłumacza PL z tych samych komunikatów.
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl")
  const { messages } = await import("@/i18n/messages")
  return {
    getTranslations: async (namespace?: string) =>
      createTranslator({
        locale: "pl",
        messages: messages as never,
        namespace: namespace as never,
      }),
  }
})
vi.mock("next/image", () => ({
  default: (props: Record<string, unknown>) => {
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
// Router i adres bieżącej strony to otoczenie Next.js; serca kart czytają je w kliknięciu gościa.
const navigation = vi.hoisted(() => ({ push: vi.fn<(href: string) => void>() }))
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  usePathname: () => "/products",
  useSearchParams: () => new URLSearchParams("category=keyboards"),
  useRouter: () => ({ push: navigation.push }),
}))
// Filtry i sortowanie nie są przedmiotem testu (Radix Select/formularz), a nie wpływają na serca.
vi.mock("@/features/products/components/filter-sidebar", () => ({ FilterSidebar: () => null }))
vi.mock("@/features/products/components/products-sort", () => ({ ProductsSort: () => null }))
// Serwis produktów i sesja to granica z bazą; akcje serc to granica z bazą i cookies.
vi.mock("@/features/products/services/product.service", () => ({
  listProducts: vi.fn(),
  getProductFilterOptions: vi.fn(),
}))
vi.mock("@/features/wishlist/services/wishlist.service", () => ({
  getWishlistedProductIds: vi.fn(),
}))
vi.mock("@/lib/auth/auth", () => ({ auth: vi.fn() }))
vi.mock("@/features/wishlist/actions/add-to-wishlist.action", () => ({
  addToWishlistAction: vi.fn(),
}))
vi.mock("@/features/wishlist/actions/remove-from-wishlist.action", () => ({
  removeFromWishlistAction: vi.fn(),
}))

import * as productService from "@/features/products/services/product.service"
import type { ProductListItem } from "@/features/products/repositories/product.repository"
import * as wishlistService from "@/features/wishlist/services/wishlist.service"
import { auth } from "@/lib/auth/auth"
import { toMoney } from "@/lib/money/types"
import { renderWithIntl } from "@/tests/intl"
import "@/lib/validation/zod-error-map"

import ProductsPage from "./page"

const mockListProducts = vi.mocked(productService.listProducts)
const mockFilterOptions = vi.mocked(productService.getProductFilterOptions)
const mockWishlisted = vi.mocked(wishlistService.getWishlistedProductIds)
// auth() ma przeciążenia (middleware), więc typ zwrotny zawężamy do sesji.
const mockAuth = auth as unknown as ReturnType<typeof vi.fn<() => Promise<unknown>>>

const ADD_LABEL = "Dodaj do listy życzeń"
const REMOVE_LABEL = "Usuń z listy życzeń"

function makeProduct(id: string, rating: ProductListItem["rating"] = null): ProductListItem {
  return {
    id,
    slug: `product-${id}`,
    name: `Produkt ${id}`,
    brand: null,
    isFeatured: false,
    primaryImage: null,
    priceFrom: toMoney("100.00"),
    inStock: true,
    rating,
  }
}

async function renderPage() {
  return renderWithIntl(await ProductsPage({ searchParams: Promise.resolve({}) }))
}

// Serce karty produktu o danej nazwie: przycisk w tym samym kafelku co link do produktu.
function heartOf(productName: string) {
  const link = screen.getByRole("link", { name: new RegExp(productName) })
  return within(link.parentElement as HTMLElement).getByRole("button")
}

describe("ProductsPage", () => {
  beforeEach(() => {
    navigation.push.mockReset()
    mockWishlisted.mockReset()
    mockAuth.mockReset()
    mockListProducts.mockResolvedValue({
      items: [makeProduct("a"), makeProduct("b"), makeProduct("c")],
      total: 3,
      page: 1,
      pageCount: 1,
    })
    mockFilterOptions.mockResolvedValue({ categories: [], brands: [] })
  })

  it("wypełnia serca tylko na kartach produktów z listy życzeń zalogowanego klienta", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } })
    mockWishlisted.mockResolvedValue(["a", "c"])

    await renderPage()

    expect(mockWishlisted).toHaveBeenCalledWith("user-1", ["a", "b", "c"])
    expect(heartOf("Produkt a")).toHaveAccessibleName(REMOVE_LABEL)
    expect(heartOf("Produkt b")).toHaveAccessibleName(ADD_LABEL)
    expect(heartOf("Produkt c")).toHaveAccessibleName(REMOVE_LABEL)
  })

  it("przekazuje karcie średnią i liczbę opinii produktu, a produkt bez opinii nie pokazuje żadnej (R9.3, R10)", async () => {
    mockAuth.mockResolvedValue(null)
    mockListProducts.mockResolvedValue({
      items: [makeProduct("a", { average: 4.5, count: 3 }), makeProduct("b")],
      total: 2,
      page: 1,
      pageCount: 1,
    })

    await renderPage()

    expect(screen.getByText("4,5")).toBeInTheDocument()
    expect(screen.getAllByText(/opini/)).toHaveLength(1)
    expect(screen.getByText("3 opinie")).toBeInTheDocument()
  })

  it("bez sesji pokazuje serca gościa na każdej karcie i nie czyta listy życzeń", async () => {
    mockAuth.mockResolvedValue(null)

    await renderPage()

    expect(mockWishlisted).not.toHaveBeenCalled()
    await userEvent.click(heartOf("Produkt b"))
    expect(navigation.push).toHaveBeenCalledWith(
      `/login?callbackUrl=${encodeURIComponent("/products?category=keyboards")}`,
    )
    expect(screen.getAllByRole("button", { name: ADD_LABEL })).toHaveLength(3)
  })
})
