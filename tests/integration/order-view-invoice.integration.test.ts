import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { prisma } from "@/lib/db/prisma"
import { getOrderForViewer } from "@/features/orders/services/order.service"

// Realna baza (Prisma → DATABASE_URL), bez mockowania. Zamówienie zapisane wprost przez Prismę,
// odczyt przez prawdziwy `getOrderForViewer` (R8, D1).
const ORDER_EMAIL = "order-view-invoice@desk-gear.test"
const PRODUCT_SLUG = "order-view-invoice-product"
const ORDER_NUMBER = "DG-9002-0001"
const NUMBERED_ORDER_NUMBER = "DG-9002-0002"
const ADDRESS = {
  fullName: "Jan Kowalski",
  line1: "ul. Testowa 1",
  city: "Warszawa",
  postalCode: "00-001",
  country: "Polska",
}
const COMPANY_ADDRESS = {
  fullName: "Acme Sp. z o.o.",
  line1: "ul. Firmowa 5",
  line2: "lok. 3",
  city: "Gdańsk",
  postalCode: "80-001",
  country: "Polska",
}

async function purgeTestData() {
  await prisma.order.deleteMany({ where: { email: ORDER_EMAIL } })
  await prisma.product.deleteMany({ where: { slug: PRODUCT_SLUG } })
}

beforeAll(async () => {
  await purgeTestData()
  const category = await prisma.category.findFirstOrThrow()
  const product = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUG,
      name: "Produkt do widoku faktury",
      description: "Opis.",
      categoryId: category.id,
      variants: {
        create: [
          {
            sku: "OVI-A",
            attributes: {
              categoryType: "keyboard",
              layout: "TKL",
              switch: "Brown",
              color: "Czarny",
            },
            priceGross: "10.00",
            stockQuantity: 10,
          },
        ],
      },
    },
    include: { variants: true },
  })
  const items = {
    create: [
      {
        variantId: product.variants[0]!.id,
        quantity: 1,
        unitPrice: "10.00",
        productNameSnapshot: "Produkt ze snapshotu",
        variantAttributesSnapshot: { categoryType: "keyboard" },
      },
    ],
  }
  await prisma.order.create({
    data: {
      orderNumber: NUMBERED_ORDER_NUMBER,
      userId: null,
      email: ORDER_EMAIL,
      status: "PAID",
      subtotal: "10.00",
      shipping: "0.00",
      total: "10.00",
      shippingMethod: "COURIER",
      shippingAddress: ADDRESS,
      billingAddress: COMPANY_ADDRESS,
      invoiceRequired: true,
      vatId: "1234563218",
      invoice: {
        create: {
          number: "FV/9002/0001",
          issuedAt: new Date("2026-07-02T08:30:00Z"),
          saleDate: new Date("2026-07-02"),
        },
      },
      items,
    },
  })
  await prisma.order.create({
    data: {
      orderNumber: ORDER_NUMBER,
      userId: null,
      email: ORDER_EMAIL,
      status: "PAID",
      subtotal: "10.00",
      shipping: "0.00",
      total: "10.00",
      shippingMethod: "COURIER",
      shippingAddress: ADDRESS,
      billingAddress: COMPANY_ADDRESS,
      invoiceRequired: true,
      vatId: "1234563218",
      items: {
        create: [
          {
            variantId: product.variants[0]!.id,
            quantity: 1,
            unitPrice: "10.00",
            productNameSnapshot: "Produkt ze snapshotu",
            variantAttributesSnapshot: { categoryType: "keyboard" },
          },
        ],
      },
    },
  })
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

describe("getOrderForViewer: faktura w widoku zamówienia", () => {
  it("zwraca w polu invoice zapisany NIP i adres do faktury z nazwą firmy jako fullName", async () => {
    const order = await getOrderForViewer(ORDER_NUMBER, {
      kind: "guest",
      cookieOrderNumber: ORDER_NUMBER,
    })

    expect(order.invoice).toEqual({
      vatId: "1234563218",
      billingAddress: COMPANY_ADDRESS,
      number: null,
    })
  })

  it("zwraca w polu invoice numer z rekordu faktury zamówienia", async () => {
    const order = await getOrderForViewer(NUMBERED_ORDER_NUMBER, {
      kind: "guest",
      cookieOrderNumber: NUMBERED_ORDER_NUMBER,
    })

    expect(order.invoice).toEqual({
      vatId: "1234563218",
      billingAddress: COMPANY_ADDRESS,
      number: "FV/9002/0001",
    })
  })
})
