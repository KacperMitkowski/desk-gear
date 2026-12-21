import { render } from "@react-email/render"
import { createElement, Fragment, type ReactElement } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// Zewnętrzny świat (baza, Resend, Sentry) mockowany factory-em; env mutowalny, bez walidacji procesu.
// Szablon maila zastąpiony, by sprawdzić, z jakim adresem przycisku wysyłka go buduje (R9).
const envMock = vi.hoisted(() => ({
  NODE_ENV: "test" as string,
  AUTH_URL: "https://deskgear.test",
}))
vi.mock("@/env", () => ({ env: envMock }))
vi.mock("../repositories/order.repository", () => ({ findOrderById: vi.fn() }))
vi.mock("@/lib/email/resend", () => ({ isEmailEnabled: vi.fn(), sendEmail: vi.fn() }))
vi.mock("@/lib/email/templates/order-status", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/email/templates/order-status")>()),
  OrderStatusEmail: vi.fn(() => null),
}))
vi.mock("@/lib/observability/report-error", () => ({ reportError: vi.fn() }))

import { isEmailEnabled, sendEmail } from "@/lib/email/resend"
import { OrderStatusEmail } from "@/lib/email/templates/order-status"
import { reportError } from "@/lib/observability/report-error"

import { findOrderById } from "../repositories/order.repository"
import { sendOrderStatusEmail } from "./order-status-email.service"

type FoundOrder = NonNullable<Awaited<ReturnType<typeof findOrderById>>>

const mockFind = vi.mocked(findOrderById)
const mockSend = vi.mocked(sendEmail)
const mockTemplate = vi.mocked(OrderStatusEmail)

function order(userId: string | null): FoundOrder {
  return {
    orderNumber: "DG-2026-0007",
    email: "klient@desk-gear.test",
    userId,
    locale: "pl",
  } as FoundOrder
}

// Zamówienie w „en” z kompletem danych, które mail pokazuje: pozycja z atrybutami i adres z krajem „Polska”.
function englishOrder(): FoundOrder {
  return {
    id: "o-en",
    orderNumber: "DG-EN-7",
    email: "customer@desk-gear.test",
    userId: null,
    locale: "en",
    shippingAddress: {
      fullName: "Jan Kowalski",
      line1: "ul. Testowa 1",
      city: "Warszawa",
      postalCode: "00-001",
      country: "Polska",
    },
    items: [
      {
        id: "i-1",
        productName: "Klawiatura",
        attributes: { categoryType: "keyboard", layout: "TKL", switch: "Brown" },
        quantity: 2,
        unitPrice: "124.50",
      },
    ],
  } as unknown as FoundOrder
}

describe("sendOrderStatusEmail", () => {
  let consoleError: ReturnType<typeof vi.spyOn>
  let consoleInfo: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    envMock.NODE_ENV = "test"
    mockFind.mockReset()
    mockSend.mockReset().mockResolvedValue(undefined)
    mockTemplate.mockReset().mockImplementation(() => createElement(Fragment))
    vi.mocked(isEmailEnabled).mockReset().mockReturnValue(true)
    vi.mocked(reportError).mockReset().mockResolvedValue(undefined)
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    consoleInfo = vi.spyOn(console, "info").mockImplementation(() => {})
  })

  afterEach(() => {
    consoleError.mockRestore()
    consoleInfo.mockRestore()
  })

  it.each([
    [
      "z kontem dostaje przycisk do strony zamówienia",
      "user-1",
      "https://deskgear.test/account/orders/DG-2026-0007",
    ],
    ["gościa nie dostaje przycisku", null, null],
  ])("mail zamówienia %s (R9)", async (_, userId, orderUrl) => {
    mockFind.mockResolvedValue(order(userId))

    await sendOrderStatusEmail("order-1", "DELIVERED")

    expect(mockTemplate).toHaveBeenCalledWith(
      expect.objectContaining({ status: "DELIVERED", orderUrl }),
    )
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "klient@desk-gear.test",
        subject: "Zamówienie DG-2026-0007 zostało doręczone",
      }),
    )
  })

  it("dla nieznanego id nie wysyła maila, loguje i raportuje błąd z tagiem źródła, bez wyjątku (R5.2)", async () => {
    mockFind.mockResolvedValue(null)

    await expect(sendOrderStatusEmail("missing-id", "SHIPPED")).resolves.toBeUndefined()

    expect(mockSend).not.toHaveBeenCalled()
    expect(consoleError.mock.calls.flat().map(String).join("\n")).toContain("missing-id")
    expect(reportError).toHaveBeenCalledWith(expect.any(Error), { source: "order-status-email" })
  })

  it.each([
    ["poza produkcją loguje numer i adresata", "development", true],
    ["na produkcji nic nie loguje", "production", false],
  ])("bez konfiguracji Resend nie wysyła maila i %s (R6)", async (_, nodeEnv, logs) => {
    envMock.NODE_ENV = nodeEnv
    vi.mocked(isEmailEnabled).mockReturnValue(false)
    mockFind.mockResolvedValue(order(null))

    await sendOrderStatusEmail("order-1", "SHIPPED")

    expect(mockSend).not.toHaveBeenCalled()
    if (logs) {
      const logged = consoleInfo.mock.calls.flat().map(String).join("\n")
      expect(logged).toContain("DG-2026-0007")
      expect(logged).toContain("klient@desk-gear.test")
    } else {
      expect(consoleInfo).not.toHaveBeenCalled()
    }
    expect(reportError).not.toHaveBeenCalled()
  })

  it("gdy wysyłka przez Resend zawodzi, kończy się bez wyjątku, loguje i raportuje błąd z tagiem źródła (R5.1)", async () => {
    const boom = new Error("Resend: application_error: boom")
    mockFind.mockResolvedValue(order("user-1"))
    mockSend.mockRejectedValue(boom)

    await expect(sendOrderStatusEmail("order-1", "SHIPPED")).resolves.toBeUndefined()

    expect(consoleError).toHaveBeenCalledWith("[order-status-email] Nie udało się wysłać maila", {
      orderId: "order-1",
      status: "SHIPPED",
      error: boom,
    })
    expect(reportError).toHaveBeenCalledWith(boom, { source: "order-status-email" })
  })

  it.each([
    ["SHIPPED", "Order DG-EN-7 has been shipped"],
    ["DELIVERED", "Order DG-EN-7 has been delivered"],
  ] as const)(
    "nadaje mailowi %s zamówienia w „en” temat po angielsku (R8.1, R8.4)",
    async (status, subject) => {
      mockFind.mockResolvedValue(englishOrder())

      await sendOrderStatusEmail("order-en", status)

      expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({ subject }))
    },
  )

  it.each([
    [
      "SHIPPED",
      [
        "Your order is on its way",
        "We have handed your order over to the courier. It will arrive shortly at the address shown below.",
      ],
      "Dziękujemy",
    ],
    [
      "DELIVERED",
      [
        "Your order has been delivered",
        "Your order has arrived at the address shown below. Thank you for shopping at Desk Gear!",
      ],
      "doręczone",
    ],
  ] as const)(
    "buduje treść maila %s zamówienia w „en” po angielsku: lang, etykiety atrybutów i kraj w adresie (R8.2, R8.3, R8.5, R8.6, R16.1)",
    async (status, sentences, polishWord) => {
      const actual = await vi.importActual<typeof import("@/lib/email/templates/order-status")>(
        "@/lib/email/templates/order-status",
      )
      mockTemplate.mockImplementation(actual.OrderStatusEmail)
      mockFind.mockResolvedValue(englishOrder())

      await sendOrderStatusEmail("order-en", status)

      const html = await render(mockSend.mock.calls[0]![0].react as ReactElement)
      const text = html.replace(/<[^>]+>/g, "\n").replace(/&nbsp;|\u00a0/g, " ")
      expect(html).toContain('lang="en"')
      for (const sentence of sentences) expect(text).toContain(sentence)
      expect(text).toContain("Order number: DG-EN-7")
      expect(text).toContain("Ordered products")
      expect(text).toContain("Layout: TKL · Switch: Brown")
      expect(text).toContain("Quantity: 2")
      expect(text).toContain("Delivery address")
      expect(text).toContain("00-001 Warszawa")
      expect(text).toContain("Poland")
      expect(text).not.toContain("Polska")
      expect(text).not.toContain(polishWord)
      expect(text).not.toContain("Układ")
    },
  )
})
