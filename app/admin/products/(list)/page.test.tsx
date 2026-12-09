import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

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

import AdminProductsPage from "./page"

const mockFindManyForAdmin = vi.mocked(productRepository.findManyForAdmin)

describe("AdminProductsPage", () => {
  it("przy braku produktów zostaje na stronie 1 bez przekierowania", async () => {
    mockFindManyForAdmin.mockResolvedValue({ items: [], total: 0 })
    vi.mocked(productRepository.findLeafCategories).mockResolvedValue([])

    expect(await listProductsForAdmin({ page: 1 })).toMatchObject({ page: 1, pageCount: 1 })
    render(await AdminProductsPage({ searchParams: Promise.resolve({}) }))

    expect(screen.getByRole("heading", { level: 1, name: "Produkty" })).toBeInTheDocument()
  })
})
