import { beforeEach, describe, expect, it, vi } from "vitest"

const product = vi.hoisted(() => ({ findFirst: vi.fn() }))
vi.mock("@/lib/db/prisma", () => ({ prisma: { product } }))

import { Prisma } from "@/lib/generated/prisma"

import { findBySlug } from "./product.repository"

const KEYBOARD_ATTRS = {
  categoryType: "keyboard",
  layout: "TKL",
  switch: "Brown",
  color: "Czarny",
} as const

describe("findBySlug", () => {
  beforeEach(() => product.findFirst.mockReset())

  it("zwraca id, slug, nazwę, markę, opis, aktywność, warianty (SKU, stan, cena jako Money) i zdjęcia produktu o danym slugu", async () => {
    product.findFirst.mockResolvedValue({
      id: "p1",
      slug: "mx-keys",
      name: "MX Keys",
      brand: "Logitech",
      description: "Klawiatura bezprzewodowa.",
      isActive: true,
      variants: [
        {
          id: "v1",
          sku: "MX-KEYS-TKL",
          stockQuantity: 3,
          priceGross: new Prisma.Decimal("249"),
          // Nadmiarowe pole `legacy` znika po parsowaniu przez `variantAttributesSchema`.
          attributes: { ...KEYBOARD_ATTRS, legacy: "x" },
        },
        {
          id: "v2",
          sku: "MX-KEYS-FULL",
          stockQuantity: 0,
          priceGross: new Prisma.Decimal("99.9"),
          attributes: { ...KEYBOARD_ATTRS, layout: "Full" },
        },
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
      id: "p1",
      slug: "mx-keys",
      name: "MX Keys",
      brand: "Logitech",
      description: "Klawiatura bezprzewodowa.",
      isActive: true,
      variants: [
        { id: "v1", sku: "MX-KEYS-TKL", stock: 3, price: "249.00", attributes: KEYBOARD_ATTRS },
        {
          id: "v2",
          sku: "MX-KEYS-FULL",
          stock: 0,
          price: "99.90",
          attributes: { ...KEYBOARD_ATTRS, layout: "Full" },
        },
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
    // Bez filtra widoczności (isActive, warianty) w zapytaniu: tylko slug.
    expect(product.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { slug: "old" } }),
    )
  })

  it("odrzuca, gdy `attributes` jednego z wariantów nie pasuje do variantAttributesSchema", async () => {
    product.findFirst.mockResolvedValue({
      id: "p3",
      slug: "broken",
      name: "Zepsuty",
      brand: null,
      description: "Opis.",
      isActive: true,
      variants: [
        {
          id: "v1",
          sku: "OK",
          stockQuantity: 1,
          priceGross: new Prisma.Decimal("10"),
          attributes: KEYBOARD_ATTRS,
        },
        {
          id: "v2",
          sku: "BAD",
          stockQuantity: 1,
          priceGross: new Prisma.Decimal("10"),
          attributes: { ...KEYBOARD_ATTRS, layout: "nieznany" },
        },
      ],
      images: [],
    })

    await expect(findBySlug("broken")).rejects.toThrow()
  })

  it("nie parsuje wariantów nieaktywnego produktu, więc błędne `attributes` nie rzucają (404, nie error)", async () => {
    product.findFirst.mockResolvedValue({
      id: "p4",
      slug: "hidden-broken",
      name: "Ukryty",
      brand: null,
      description: "Opis.",
      isActive: false,
      variants: [
        {
          id: "v1",
          sku: "BAD",
          stockQuantity: 1,
          priceGross: new Prisma.Decimal("10"),
          attributes: { ...KEYBOARD_ATTRS, layout: "nieznany" },
        },
      ],
      images: [],
    })

    await expect(findBySlug("hidden-broken")).resolves.toMatchObject({
      isActive: false,
      variants: [],
    })
  })

  it("zwraca null, gdy nie ma produktu o takim slugu", async () => {
    product.findFirst.mockResolvedValue(null)

    await expect(findBySlug("nonexistent")).resolves.toBeNull()
  })
})
