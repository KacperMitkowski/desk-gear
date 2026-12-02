import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/features/products/services/product.service", () => ({ getBySlug: vi.fn() }))

import * as productService from "@/features/products/services/product.service"
import ProductPage from "./page"

const mockGetBySlug = vi.mocked(productService.getBySlug)

async function renderPage(slug: string) {
  return render(await ProductPage({ params: Promise.resolve({ slug }) }))
}

describe("ProductPage", () => {
  beforeEach(() => mockGetBySlug.mockReset())

  it("pokazuje markę, nazwę jako h1 i opis produktu o slugu z adresu", async () => {
    mockGetBySlug.mockResolvedValue({
      slug: "mx-keys",
      name: "MX Keys",
      brand: "Logitech",
      description: "Klawiatura bezprzewodowa.",
    })

    await renderPage("mx-keys")

    expect(mockGetBySlug).toHaveBeenCalledWith("mx-keys")
    expect(screen.getByRole("heading", { level: 1, name: "MX Keys" })).toBeInTheDocument()
    expect(screen.getByText("Logitech")).toBeInTheDocument()
    expect(screen.getByText("Klawiatura bezprzewodowa.")).toBeInTheDocument()
  })

  it("nie pokazuje elementu marki dla produktu bez marki", async () => {
    mockGetBySlug.mockResolvedValue({
      slug: "cable",
      name: "Kabel USB",
      brand: null,
      description: "Kabel do ładowania.",
    })

    const { container } = await renderPage("cable")

    expect(screen.getByRole("heading", { level: 1, name: "Kabel USB" })).toBeInTheDocument()
    expect(container).toHaveTextContent(/^Kabel USBKabel do ładowania\.$/)
  })
})
