import { afterAll, beforeAll, describe, expect, it } from "vitest"

// Realna baza (Prisma → DATABASE_URL): odczyt koszyka z danymi strony /cart. Serwis wołany wprost z kontekstem gościa.
import { getCart } from "@/features/cart/services/cart.service"
import { prisma } from "@/lib/db/prisma"

const PRODUCT_SLUGS = ["cart-read-keyboard", "cart-read-mouse"]
const GUEST_TOKEN = "cart-read-guest-main"
const EMPTY_GUEST_TOKEN = "cart-read-guest-empty"
const GUEST_TOKENS = [GUEST_TOKEN, EMPTY_GUEST_TOKEN]
const FIXED_UPDATED_AT = new Date("2026-11-01T10:00:00.000Z")
const FIXED_EXPIRES_AT = new Date("2026-12-01T10:00:00.000Z")

const KEYBOARD_ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }
const MOUSE_ATTRS = { categoryType: "mouse", connectivity: "wireless", dpi: "1600", color: "Biały" }

const variantIds: Record<string, string> = {}

async function purgeTestData() {
  await prisma.cart.deleteMany({ where: { guestToken: { in: GUEST_TOKENS } } })
  await prisma.product.deleteMany({ where: { slug: { in: PRODUCT_SLUGS } } })
}

const pause = () => new Promise((resolve) => setTimeout(resolve, 15))

beforeAll(async () => {
  await purgeTestData()
  const category = await prisma.category.findFirstOrThrow()

  const keyboard = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUGS[0]!,
      name: "Cart read klawiatura",
      description: "Opis.",
      categoryId: category.id,
      isActive: true,
      images: {
        create: [
          { path: "/img/secondary.jpg", alt: "Drugie", position: 0, isPrimary: false },
          { path: "/img/primary.jpg", alt: "Główne", position: 1, isPrimary: true },
        ],
      },
      variants: {
        create: [
          {
            sku: "CART-READ-KB",
            attributes: KEYBOARD_ATTRS,
            priceGross: "249.9",
            stockQuantity: 10,
          },
          {
            sku: "CART-READ-KB-OUT",
            attributes: KEYBOARD_ATTRS,
            priceGross: "10",
            stockQuantity: 0,
          },
        ],
      },
    },
    include: { variants: true },
  })
  const mouse = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUGS[1]!,
      name: "Cart read mysz",
      description: "Opis.",
      categoryId: category.id,
      isActive: true,
      variants: {
        create: [
          { sku: "CART-READ-MS", attributes: MOUSE_ATTRS, priceGross: "33.33", stockQuantity: 2 },
        ],
      },
    },
    include: { variants: true },
  })
  for (const v of [...keyboard.variants, ...mouse.variants]) variantIds[v.sku] = v.id
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

describe("getCart: dane strony /cart", () => {
  it("pozycje po kolei dodania ze slugiem, głównym zdjęciem, atrybutami i wartością pozycji; suma tylko z dostępnych pełną ilością; odczyt niczego nie zapisuje", async () => {
    const cart = await prisma.cart.create({
      data: { guestToken: GUEST_TOKEN, updatedAt: FIXED_UPDATED_AT, expiresAt: FIXED_EXPIRES_AT },
    })
    // Kolejność dodania = kolejność tworzenia pozycji (id UUIDv7), więc tworzymy je osobno z przerwą.
    for (const [sku, quantity] of [
      ["CART-READ-MS", 5], // ilość ponad stan 2: wchodzi do sumy pełną ilością (D2)
      ["CART-READ-KB-OUT", 4], // niedostępna: wartość pozycji liczona, poza sumą
      ["CART-READ-KB", 3],
    ] as const) {
      await prisma.cartItem.create({
        data: { cartId: cart.id, variantId: variantIds[sku]!, quantity },
      })
      await pause()
    }

    const result = await getCart({ kind: "guest", guestToken: GUEST_TOKEN })

    expect(result.itemCount).toBe(8)
    expect(
      result.items.map((i) => ({
        sku: i.sku,
        productSlug: i.productSlug,
        image: i.image,
        attributes: i.attributes,
        quantity: i.quantity,
        available: i.available,
        lineTotal: i.lineTotal,
      })),
    ).toEqual([
      {
        sku: "CART-READ-MS",
        productSlug: "cart-read-mouse",
        image: null,
        attributes: MOUSE_ATTRS,
        quantity: 5,
        available: true,
        lineTotal: "166.65",
      },
      {
        sku: "CART-READ-KB-OUT",
        productSlug: "cart-read-keyboard",
        image: { path: "/img/primary.jpg", alt: "Główne" },
        attributes: KEYBOARD_ATTRS,
        quantity: 4,
        available: false,
        lineTotal: "40.00",
      },
      {
        sku: "CART-READ-KB",
        productSlug: "cart-read-keyboard",
        image: { path: "/img/primary.jpg", alt: "Główne" },
        attributes: KEYBOARD_ATTRS,
        quantity: 3,
        available: true,
        lineTotal: "749.70",
      },
    ])
    expect(result.total).toBe("916.35")

    const after = await prisma.cart.findUniqueOrThrow({
      where: { id: cart.id },
      include: { items: true },
    })
    expect(after.updatedAt).toEqual(FIXED_UPDATED_AT)
    expect(after.expiresAt).toEqual(FIXED_EXPIRES_AT)
    expect(after.items.map((i) => i.quantity).sort()).toEqual([3, 4, 5])
  })

  it("pusty koszyk ma sumę zerową", async () => {
    await prisma.cart.create({ data: { guestToken: EMPTY_GUEST_TOKEN } })

    const result = await getCart({ kind: "guest", guestToken: EMPTY_GUEST_TOKEN })

    expect(result.items).toEqual([])
    expect(result.itemCount).toBe(0)
    expect(result.total).toBe("0.00")
  })
})
