import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

// Repozytorium to granica z bazą; serwis listy i strona działają naprawdę.
vi.mock("@/features/products/repositories/product.repository", () => ({
  findManyForAdmin: vi.fn(),
}))

import * as productRepository from "@/features/products/repositories/product.repository"
import { listProductsForAdmin } from "@/features/products/services/product.service"

import AdminProductsPage from "./page"

const mockFindManyForAdmin = vi.mocked(productRepository.findManyForAdmin)

describe("AdminProductsPage", () => {
  it("przy braku produktów zostaje na stronie 1 bez przekierowania", async () => {
    mockFindManyForAdmin.mockResolvedValue({ items: [], total: 0 })

    expect(await listProductsForAdmin({ page: 1 })).toMatchObject({ page: 1, pageCount: 1 })
    render(await AdminProductsPage({ searchParams: Promise.resolve({}) }))

    expect(screen.getByRole("heading", { level: 1, name: "Produkty" })).toBeInTheDocument()
  })
})
