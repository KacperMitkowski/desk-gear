import { afterAll, describe, expect, it } from "vitest"

import { findBySlug } from "@/features/products/repositories/product.repository"
import { prisma } from "@/lib/db/prisma"

// Integration test na realnej bazie z seedem (prisma/seed.ts): zapytanie po slugu i jego mapowanie.
const TEMP_SLUGS = ["t4-inactive-product", "t4-no-variants-product"]

afterAll(async () => {
  await prisma.product.deleteMany({ where: { slug: { in: TEMP_SLUGS } } })
  await prisma.$disconnect()
})

describe("product.repository.findBySlug (real DB + seed)", () => {
  it("zwraca dane seedowanego produktu z aktywnością i wariantami (SKU, stan, cena jako Money bez Decimala), a dla nieistniejącego slugu null", async () => {
    const seeded = await prisma.product.findFirstOrThrow({
      where: { isActive: true, variants: { some: {} } },
      orderBy: { id: "asc" },
      include: {
        variants: { select: { id: true, sku: true, stockQuantity: true, priceGross: true } },
      },
    })

    const found = await findBySlug(seeded.slug)

    expect(found).toMatchObject({
      slug: seeded.slug,
      name: seeded.name,
      brand: seeded.brand,
      description: seeded.description,
      isActive: true,
    })
    expect(found?.variants).toHaveLength(seeded.variants.length)
    expect(found?.variants).toEqual(
      expect.arrayContaining(
        seeded.variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          stock: v.stockQuantity,
          price: v.priceGross.toFixed(2),
        })),
      ),
    )
    for (const variant of found?.variants ?? []) {
      expect(typeof variant.price).toBe("string")
    }
    await expect(findBySlug("nonexistent-slug-zzz")).resolves.toBeNull()
  })

  it("zwraca też produkt nieaktywny i produkt bez wariantów", async () => {
    const { categoryId } = await prisma.product.findFirstOrThrow({ select: { categoryId: true } })
    await prisma.product.create({
      data: {
        slug: "t4-inactive-product",
        name: "T4 nieaktywny",
        description: "Opis.",
        categoryId,
        isActive: false,
        variants: { create: { sku: "T4-INACTIVE-SKU", attributes: {}, priceGross: "10.00" } },
      },
    })
    await prisma.product.create({
      data: {
        slug: "t4-no-variants-product",
        name: "T4 bez wariantów",
        description: "Opis.",
        categoryId,
      },
    })

    await expect(findBySlug("t4-inactive-product")).resolves.toMatchObject({
      isActive: false,
      variants: [{ sku: "T4-INACTIVE-SKU" }],
    })
    await expect(findBySlug("t4-no-variants-product")).resolves.toMatchObject({
      isActive: true,
      variants: [],
    })
  })
})
