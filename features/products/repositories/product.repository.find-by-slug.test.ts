import { beforeEach, describe, expect, it, vi } from "vitest"

const product = vi.hoisted(() => ({ findFirst: vi.fn() }))
vi.mock("@/lib/db/prisma", () => ({ prisma: { product } }))

import { findBySlug } from "./product.repository"

describe("findBySlug", () => {
  beforeEach(() => product.findFirst.mockReset())

  it("zwraca slug, nazwę, markę, opis, aktywność i warianty produktu o danym slugu", async () => {
    product.findFirst.mockResolvedValue({
      id: "p1",
      slug: "mx-keys",
      name: "MX Keys",
      brand: "Logitech",
      description: "Klawiatura bezprzewodowa.",
      isActive: true,
      variants: [{ id: "v1", sku: "MX-KEYS-TKL" }],
    })

    await expect(findBySlug("mx-keys")).resolves.toEqual({
      slug: "mx-keys",
      name: "MX Keys",
      brand: "Logitech",
      description: "Klawiatura bezprzewodowa.",
      isActive: true,
      variants: [{ id: "v1", sku: "MX-KEYS-TKL" }],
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
