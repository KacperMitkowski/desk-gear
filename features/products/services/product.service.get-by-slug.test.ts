import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/uploadthing/delete-files", () => ({ deleteUploadThingFiles: vi.fn() }))

vi.mock("../repositories/product.repository", () => ({ findBySlug: vi.fn() }))

import { toMoney } from "@/lib/money/types"

import * as productRepository from "../repositories/product.repository"
import { getBySlug } from "./product.service"

const mockFindBySlug = vi.mocked(productRepository.findBySlug)

const product: productRepository.ProductDetail = {
  id: "p1",
  slug: "mx-keys",
  name: "MX Keys",
  brand: null,
  description: "Opis.",
  isActive: true,
  variants: [
    {
      id: "v1",
      sku: "MX-KEYS-TKL",
      stock: 1,
      price: toMoney("249.00"),
      attributes: { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" },
    },
  ],
  images: [],
}

describe("getBySlug", () => {
  beforeEach(() => mockFindBySlug.mockReset())

  it("zwraca produkt aktywny i z wariantem, który daje repozytorium", async () => {
    mockFindBySlug.mockResolvedValue(product)

    await expect(getBySlug("mx-keys")).resolves.toEqual(product)
    expect(mockFindBySlug).toHaveBeenCalledWith("mx-keys")
  })

  it.each([
    ["nie ma produktu o takim slugu", null],
    ["produkt jest nieaktywny", { ...product, isActive: false }],
    ["produkt nie ma wariantów", { ...product, variants: [] }],
  ])("rzuca błąd not-found Next.js (404), gdy %s", async (_case, found) => {
    mockFindBySlug.mockResolvedValue(found)

    await expect(getBySlug("mx-keys")).rejects.toMatchObject({
      digest: "NEXT_HTTP_ERROR_FALLBACK;404",
    })
  })

  it("przepuszcza błąd repozytorium (np. wadliwe atrybuty wariantu), a nie zamienia go w not-found", async () => {
    const failure = new Error("wadliwe atrybuty wariantu")
    mockFindBySlug.mockRejectedValueOnce(failure)

    await expect(getBySlug("mx-keys")).rejects.toBe(failure)
  })
})
