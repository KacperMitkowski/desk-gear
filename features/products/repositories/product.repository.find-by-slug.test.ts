import { beforeEach, describe, expect, it, vi } from "vitest"

const product = vi.hoisted(() => ({ findFirst: vi.fn() }))
vi.mock("@/lib/db/prisma", () => ({ prisma: { product } }))

import { findBySlug } from "./product.repository"

describe("findBySlug", () => {
  beforeEach(() => product.findFirst.mockReset())

  it("zwraca slug, nazwę, markę i opis produktu o danym slugu", async () => {
    product.findFirst.mockResolvedValue({
      id: "p1",
      slug: "mx-keys",
      name: "MX Keys",
      brand: "Logitech",
      description: "Klawiatura bezprzewodowa.",
      isActive: true,
    })

    await expect(findBySlug("mx-keys")).resolves.toEqual({
      slug: "mx-keys",
      name: "MX Keys",
      brand: "Logitech",
      description: "Klawiatura bezprzewodowa.",
    })
  })

  it("zwraca null, gdy nie ma produktu o takim slugu", async () => {
    product.findFirst.mockResolvedValue(null)

    await expect(findBySlug("nonexistent")).resolves.toBeNull()
  })

  // Seed nie gwarantuje produktu nieaktywnego ani bez wariantów, więc ten warunek sprawdzamy na zapytaniu.
  it("szuka tylko wśród produktów widocznych na liście: aktywnych i z wariantem", async () => {
    product.findFirst.mockResolvedValue(null)

    await findBySlug("mx-keys")

    expect(product.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { slug: "mx-keys", isActive: true, variants: { some: {} } },
      }),
    )
  })
})
