import { beforeEach, describe, expect, it, vi } from "vitest"

const product = vi.hoisted(() => ({ findFirst: vi.fn() }))
vi.mock("@/lib/db/prisma", () => ({ prisma: { product } }))

import { Prisma } from "@/lib/generated/prisma"

import { findBySlug } from "./product.repository"

describe("findBySlug", () => {
  beforeEach(() => product.findFirst.mockReset())

  it("zwraca slug, nazwę, markę, opis, aktywność i warianty (SKU, stan, cena jako Money) produktu o danym slugu", async () => {
    product.findFirst.mockResolvedValue({
      id: "p1",
      slug: "mx-keys",
      name: "MX Keys",
      brand: "Logitech",
      description: "Klawiatura bezprzewodowa.",
      isActive: true,
      variants: [
        { id: "v1", sku: "MX-KEYS-TKL", stockQuantity: 3, priceGross: new Prisma.Decimal("249") },
        { id: "v2", sku: "MX-KEYS-FULL", stockQuantity: 0, priceGross: new Prisma.Decimal("99.9") },
      ],
    })

    await expect(findBySlug("mx-keys")).resolves.toEqual({
      slug: "mx-keys",
      name: "MX Keys",
      brand: "Logitech",
      description: "Klawiatura bezprzewodowa.",
      isActive: true,
      variants: [
        { id: "v1", sku: "MX-KEYS-TKL", stock: 3, price: "249.00" },
        { id: "v2", sku: "MX-KEYS-FULL", stock: 0, price: "99.90" },
      ],
    })
  })

  it("zwraca też produkt nieaktywny i produkt bez wariantów (o widoczności decyduje serwis)", async () => {
    product.findFirst.mockResolvedValue({
      id: "p2",
      slug: "old",
      name: "Stary",
      brand: null,
      description: "Opis.",
      isActive: false,
      variants: [],
    })

    await expect(findBySlug("old")).resolves.toMatchObject({ isActive: false, variants: [] })
  })

  it("zwraca null, gdy nie ma produktu o takim slugu", async () => {
    product.findFirst.mockResolvedValue(null)

    await expect(findBySlug("nonexistent")).resolves.toBeNull()
  })
})
