import { screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/uploadthing/delete-files", () => ({ deleteUploadThingFiles: vi.fn() }))

// Filtry to komponent kliencki z useRouter; render strony nie ma zamontowanego routera.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ replace: vi.fn() }),
}))

// Repozytorium to granica z bazą; serwis listy i strona działają naprawdę.
vi.mock("@/features/products/repositories/product.repository", () => ({
  findManyForAdmin: vi.fn(),
  findLeafCategories: vi.fn(),
}))

import * as productRepository from "@/features/products/repositories/product.repository"
import { listProductsForAdmin } from "@/features/products/services/product.service"

import { renderWithIntl } from "@/tests/intl"

import AdminProductsPage from "./page"

const mockFindManyForAdmin = vi.mocked(productRepository.findManyForAdmin)

const product = {
  id: "p1",
  name: "Klawiatura Alfa",
  category: "Klawiatury",
  brand: null,
  variantCount: 1,
  priceFrom: "99.00",
  priceTo: "99.00",
  stock: 5,
  isActive: true,
  createdAt: new Date("2099-03-05T12:00:00Z"),
} as never

describe("AdminProductsPage", () => {
  it("przy braku produktów zostaje na stronie 1 bez przekierowania", async () => {
    mockFindManyForAdmin.mockResolvedValue({ items: [], total: 0 })
    vi.mocked(productRepository.findLeafCategories).mockResolvedValue([])

    expect(await listProductsForAdmin({ page: 1 })).toMatchObject({ page: 1, pageCount: 1 })
    renderWithIntl(await AdminProductsPage({ searchParams: Promise.resolve({}) }))

    expect(screen.getByRole("heading", { level: 1, name: "Produkty" })).toBeInTheDocument()
  })

  it("pokazuje przycisk „Dodaj produkt” do strony dodawania bez back dla listy bez filtra na stronie 1", async () => {
    mockFindManyForAdmin.mockResolvedValue({ items: [product], total: 1 })
    vi.mocked(productRepository.findLeafCategories).mockResolvedValue([])

    renderWithIntl(await AdminProductsPage({ searchParams: Promise.resolve({}) }))

    expect(screen.getByRole("link", { name: "Dodaj produkt" })).toHaveAttribute(
      "href",
      "/admin/products/new",
    )
    expect(screen.getByRole("link", { name: "Klawiatura Alfa" })).toHaveAttribute(
      "href",
      "/admin/products/p1",
    )
  })

  it("niesie adres bieżącej listy z filtrem i stroną w back przycisku i linku nazwy", async () => {
    mockFindManyForAdmin.mockResolvedValue({ items: [product], total: 40 })
    vi.mocked(productRepository.findLeafCategories).mockResolvedValue([])

    renderWithIntl(
      await AdminProductsPage({
        searchParams: Promise.resolve({ status: "active", sort: "name-asc", page: "2" }),
      }),
    )

    const back = "%2Fadmin%2Fproducts%3Fstatus%3Dactive%26sort%3Dname-asc%26page%3D2"
    expect(screen.getByRole("link", { name: "Dodaj produkt" })).toHaveAttribute(
      "href",
      `/admin/products/new?back=${back}`,
    )
    expect(screen.getByRole("link", { name: "Klawiatura Alfa" })).toHaveAttribute(
      "href",
      `/admin/products/p1?back=${back}`,
    )
  })

  it("pokazuje przycisk „Dodaj produkt” także na pustej liście", async () => {
    mockFindManyForAdmin.mockResolvedValue({ items: [], total: 0 })
    vi.mocked(productRepository.findLeafCategories).mockResolvedValue([])

    renderWithIntl(await AdminProductsPage({ searchParams: Promise.resolve({ q: "mysz" }) }))

    expect(screen.getByRole("link", { name: "Dodaj produkt" })).toHaveAttribute(
      "href",
      "/admin/products/new?back=%2Fadmin%2Fproducts%3Fq%3Dmysz",
    )
  })
})
