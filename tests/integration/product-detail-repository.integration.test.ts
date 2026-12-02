import { afterAll, describe, expect, it } from "vitest"

import { findBySlug } from "@/features/products/repositories/product.repository"
import { prisma } from "@/lib/db/prisma"

// Integration test na realnej bazie z seedem (prisma/seed.ts): zapytanie po slugu i jego mapowanie.
afterAll(async () => {
  await prisma.$disconnect()
})

describe("product.repository.findBySlug (real DB + seed)", () => {
  it("zwraca dane seedowanego produktu, a dla nieistniejącego slugu null", async () => {
    const seeded = await prisma.product.findFirstOrThrow({
      where: { isActive: true, variants: { some: {} } },
      orderBy: { id: "asc" },
    })

    await expect(findBySlug(seeded.slug)).resolves.toEqual({
      slug: seeded.slug,
      name: seeded.name,
      brand: seeded.brand,
      description: seeded.description,
    })
    await expect(findBySlug("nonexistent-slug-zzz")).resolves.toBeNull()
  })
})
