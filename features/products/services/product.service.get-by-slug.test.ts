import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("../repositories/product.repository", () => ({ findBySlug: vi.fn() }))

import * as productRepository from "../repositories/product.repository"
import { getBySlug } from "./product.service"

const mockFindBySlug = vi.mocked(productRepository.findBySlug)

describe("getBySlug", () => {
  beforeEach(() => mockFindBySlug.mockReset())

  it("zwraca produkt, który daje repozytorium", async () => {
    const product = { slug: "mx-keys", name: "MX Keys", brand: null, description: "Opis." }
    mockFindBySlug.mockResolvedValue(product)

    await expect(getBySlug("mx-keys")).resolves.toEqual(product)
    expect(mockFindBySlug).toHaveBeenCalledWith("mx-keys")
  })

  it("rzuca błąd not-found Next.js (404), gdy repozytorium nie znajduje produktu", async () => {
    mockFindBySlug.mockResolvedValue(null)

    await expect(getBySlug("nonexistent")).rejects.toMatchObject({
      digest: "NEXT_HTTP_ERROR_FALLBACK;404",
    })
  })
})
