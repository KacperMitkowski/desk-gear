import { screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/uploadthing/delete-files", () => ({ deleteUploadThingFiles: vi.fn() }))

const mocks = vi.hoisted(() => ({
  findByIdForAdmin: vi.fn(),
  findLeafCategories: vi.fn(),
}))
// Formularz to komponent kliencki z useRouter i akcją zapisu; render strony nie ma routera ani serwera.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ push: vi.fn() }),
}))
vi.mock("@/features/admin/actions/create-product.action", () => ({
  createProductAction: vi.fn(),
}))
vi.mock("@/features/admin/actions/update-product.action", () => ({
  updateProductAction: vi.fn(),
}))
// Repozytorium to granica z bazą; serwis, strona i formularz działają naprawdę.
vi.mock("@/features/products/repositories/product.repository", () => ({
  findByIdForAdmin: mocks.findByIdForAdmin,
  findLeafCategories: mocks.findLeafCategories,
}))

import { toMoney } from "@/lib/money/types"
import type { AdminProductDetail } from "@/features/products/repositories/product.repository"
import { renderWithIntl } from "@/tests/intl"

import AdminProductEditPage from "./page"

const PRODUCT_ID = "0a1b2c3d-0000-4000-8000-0000000000b1"
const CATEGORY_ID = "0a1b2c3d-0000-4000-8000-000000000001"
const VARIANT: AdminProductDetail["variants"][number] = {
  id: "0a1b2c3d-0000-4000-8000-0000000000c1",
  sku: "KB-1",
  price: toMoney("99.99"),
  stock: 5,
  attributes: { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" },
}
const PRODUCT: AdminProductDetail = {
  id: PRODUCT_ID,
  slug: "klawiatura-edycja",
  name: "Klawiatura Edycja",
  brand: null,
  description: "Opis klawiatury testowej do zapisu.",
  isActive: true,
  category: { id: CATEGORY_ID, name: "Klawiatury" },
  images: [{ id: "0a1b2c3d-0000-4000-8000-0000000000d1", path: "/images/products/klawiatura.jpg" }],
  variants: [VARIANT],
}

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset())
  mocks.findLeafCategories.mockResolvedValue([
    {
      id: CATEGORY_ID,
      name: "Klawiatury",
      slug: "keyboards",
      parent: { id: "0a1b2c3d-0000-4000-8000-0000000000a1", name: "Peryferia" },
    },
  ])
})

function renderPage(id: string, back?: string) {
  return AdminProductEditPage({
    params: Promise.resolve({ id }),
    searchParams: Promise.resolve(back ? { back } : {}),
  })
}

describe("AdminProductEditPage", () => {
  it("pokazuje nazwę produktu jako tytuł i formularz z zapisanymi wartościami", async () => {
    mocks.findByIdForAdmin.mockResolvedValue(PRODUCT)

    renderWithIntl(await renderPage(PRODUCT_ID))

    expect(screen.getByRole("heading", { level: 1, name: "Klawiatura Edycja" })).toBeInTheDocument()
    expect(screen.getByLabelText(/^Slug/)).toHaveValue("klawiatura-edycja")
    expect(mocks.findByIdForAdmin).toHaveBeenCalledWith(PRODUCT_ID)
  })

  it("„Wróć do produktów” prowadzi na adres z parametru back, a bez niego na listę", async () => {
    mocks.findByIdForAdmin.mockResolvedValue(PRODUCT)

    const { unmount } = renderWithIntl(
      await renderPage(PRODUCT_ID, "/admin/products?status=active&page=2"),
    )
    expect(screen.getByRole("link", { name: "Wróć do produktów" })).toHaveAttribute(
      "href",
      "/admin/products?status=active&page=2",
    )
    unmount()

    renderWithIntl(await renderPage(PRODUCT_ID, "https://evil.example/"))
    expect(screen.getByRole("link", { name: "Wróć do produktów" })).toHaveAttribute(
      "href",
      "/admin/products",
    )
  })

  it("aktywny produkt z wariantem ma link „Zobacz w sklepie” do strony produktu w nowej karcie", async () => {
    mocks.findByIdForAdmin.mockResolvedValue(PRODUCT)

    renderWithIntl(await renderPage(PRODUCT_ID))

    const link = screen.getByRole("link", { name: /Zobacz w sklepie/ })
    expect(link).toHaveAttribute("href", "/products/klawiatura-edycja")
    expect(link).toHaveAttribute("target", "_blank")
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"))
  })

  it.each([
    ["nieaktywny produkt", { ...PRODUCT, isActive: false }],
    ["produkt bez wariantu", { ...PRODUCT, variants: [] }],
  ])("%s nie ma linku „Zobacz w sklepie”", async (_name, product) => {
    mocks.findByIdForAdmin.mockResolvedValue(product)

    renderWithIntl(await renderPage(PRODUCT_ID))

    expect(screen.queryByRole("link", { name: /Zobacz w sklepie/ })).not.toBeInTheDocument()
  })

  it("nieznany id odpowiada 404", async () => {
    mocks.findByIdForAdmin.mockResolvedValue(null)

    await expect(renderPage("0a1b2c3d-0000-4000-8000-0000000000ff")).rejects.toMatchObject({
      digest: expect.stringContaining("NEXT_HTTP_ERROR_FALLBACK;404"),
    })
  })

  it("źle sformułowany id odpowiada 404 bez zapytania do bazy", async () => {
    await expect(renderPage("nie-uuid")).rejects.toMatchObject({
      digest: expect.stringContaining("NEXT_HTTP_ERROR_FALLBACK;404"),
    })
    expect(mocks.findByIdForAdmin).not.toHaveBeenCalled()
  })
})
