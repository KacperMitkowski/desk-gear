import { afterAll, describe, expect, it } from "vitest"

import { findBySlug } from "@/features/products/repositories/product.repository"
import { variantAttributesSchema } from "@/features/products/schemas"
import { prisma } from "@/lib/db/prisma"

// Integration test na realnej bazie z seedem (prisma/seed.ts): zapytanie po slugu i jego mapowanie.
const KEYBOARD_ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }
const TEMP_SLUGS = [
  "t4-inactive-product",
  "t4-no-variants-product",
  "t7-images-product",
  "t8-faulty-attributes-product",
]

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
        variants: {
          select: {
            id: true,
            sku: true,
            stockQuantity: true,
            priceGross: true,
            attributes: true,
          },
        },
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
          attributes: variantAttributesSchema.parse(v.attributes),
        })),
      ),
    )
    for (const variant of found?.variants ?? []) {
      expect(typeof variant.price).toBe("string")
    }
    await expect(findBySlug("nonexistent-slug-zzz")).resolves.toBeNull()
  })

  it("zwraca zdjęcia produktu: główne pierwsze, reszta wg position, także gdy główne ma wyższy position", async () => {
    const seeded = await prisma.product.findFirstOrThrow({
      where: { isActive: true, variants: { some: {} }, images: { some: { isPrimary: true } } },
      orderBy: { id: "asc" },
      include: { images: true },
    })
    const expected = [...seeded.images]
      .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.position - b.position)
      .map((i) => ({ path: i.path, alt: i.alt }))

    const found = await findBySlug(seeded.slug)

    expect(found?.images).toEqual(expected)
    expect(found?.images[0]?.path).toBe(seeded.images.find((i) => i.isPrimary)?.path)

    const { categoryId } = await prisma.product.findFirstOrThrow({ select: { categoryId: true } })
    await prisma.product.create({
      data: {
        slug: "t7-images-product",
        name: "T7 zdjęcia",
        description: "Opis.",
        categoryId,
        images: {
          create: [
            { path: "/t7/b.jpg", alt: "B", position: 2, isPrimary: false },
            { path: "/t7/main.jpg", alt: "Główne", position: 3, isPrimary: true },
            { path: "/t7/a.jpg", alt: "A", position: 1, isPrimary: false },
          ],
        },
      },
    })

    await expect(findBySlug("t7-images-product")).resolves.toMatchObject({
      images: [
        { path: "/t7/main.jpg", alt: "Główne" },
        { path: "/t7/a.jpg", alt: "A" },
        { path: "/t7/b.jpg", alt: "B" },
      ],
    })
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
        variants: {
          create: { sku: "T4-INACTIVE-SKU", attributes: KEYBOARD_ATTRS, priceGross: "10.00" },
        },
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

    // Wariantów nieaktywnego produktu repozytorium nie parsuje ani nie zwraca (R9 przed R13).
    await expect(findBySlug("t4-inactive-product")).resolves.toMatchObject({
      isActive: false,
      variants: [],
    })
    await expect(findBySlug("t4-no-variants-product")).resolves.toMatchObject({
      isActive: true,
      variants: [],
      images: [],
    })
  })

  it("rozwiązuje się dla każdego produktu z listy w zaseedowanej bazie, a odrzuca produkt z wariantem o wadliwych atrybutach", async () => {
    const listed = await prisma.product.findMany({
      // Tymczasowe produkty z tego pliku (np. po przerwanym przebiegu) nie należą do seedu.
      where: { isActive: true, variants: { some: {} }, slug: { notIn: TEMP_SLUGS } },
      select: { slug: true },
    })
    expect(listed.length).toBeGreaterThan(0)

    // Partiami, żeby nie otworzyć naraz więcej połączeń niż pula.
    for (let i = 0; i < listed.length; i += 10) {
      const batch = listed.slice(i, i + 10)
      const found = await Promise.all(batch.map(({ slug }) => findBySlug(slug)))
      expect(found.every((product) => product !== null)).toBe(true)
    }

    const { categoryId } = await prisma.product.findFirstOrThrow({ select: { categoryId: true } })
    await prisma.product.create({
      data: {
        slug: "t8-faulty-attributes-product",
        name: "T8 wadliwe atrybuty",
        description: "Opis.",
        categoryId,
        variants: {
          create: [
            { sku: "T8-OK-SKU", attributes: KEYBOARD_ATTRS, priceGross: "10.00" },
            { sku: "T8-FAULTY-SKU", attributes: { categoryType: "keyboard" }, priceGross: "10.00" },
          ],
        },
      },
    })

    await expect(findBySlug("t8-faulty-attributes-product")).rejects.toThrow()
  }, 30_000)
})
