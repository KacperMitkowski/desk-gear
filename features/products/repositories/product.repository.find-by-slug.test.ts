import { beforeEach, describe, expect, it, vi } from "vitest"

const product = vi.hoisted(() => ({ findFirst: vi.fn() }))
vi.mock("@/lib/db/prisma", () => ({ prisma: { product } }))

import { Prisma } from "@/lib/generated/prisma"

import { findBySlug } from "./product.repository"

describe("findBySlug", () => {
  beforeEach(() => product.findFirst.mockReset())

  it("zwraca slug, nazwę, markę, opis, aktywność, warianty (SKU, stan, cena jako Money) i zdjęcia produktu o danym slugu", async () => {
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
      images: [
        { id: "i1", path: "/products/mx-keys.jpg", alt: "Główne", position: 0, isPrimary: true },
        {
          id: "i2",
          path: "/products/mx-keys-1.jpg",
          alt: "Dodatkowe",
          position: 1,
          isPrimary: false,
        },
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
      images: [
        { path: "/products/mx-keys.jpg", alt: "Główne" },
        { path: "/products/mx-keys-1.jpg", alt: "Dodatkowe" },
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
      images: [],
    })

    await expect(findBySlug("old")).resolves.toMatchObject({
      isActive: false,
      variants: [],
      images: [],
    })
  })

  it("zwraca null, gdy nie ma produktu o takim slugu", async () => {
    product.findFirst.mockResolvedValue(null)

    await expect(findBySlug("nonexistent")).resolves.toBeNull()
  })
})
