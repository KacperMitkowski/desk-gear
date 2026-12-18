import { render } from "@react-email/render"
import type { ReactElement } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

// Zewnętrzny świat (baza, Resend, Sentry) mockowany factory-em; env stały, bez walidacji procesu.
vi.mock("@/env", () => ({ env: { NODE_ENV: "test", AUTH_URL: "http://localhost:3000" } }))
vi.mock("../repositories/order.repository", () => ({ findOrderByNumber: vi.fn() }))
vi.mock("@/lib/email/resend", () => ({ isEmailEnabled: vi.fn(), sendEmail: vi.fn() }))
vi.mock("@/lib/email/templates/order-confirmation", () => ({ OrderConfirmationEmail: vi.fn() }))
vi.mock("@/lib/observability/report-error", () => ({ reportError: vi.fn() }))
vi.mock("./invoice.service", () => ({ buildInvoicePdf: vi.fn() }))

import { isEmailEnabled, sendEmail } from "@/lib/email/resend"
import { OrderConfirmationEmail } from "@/lib/email/templates/order-confirmation"
import { reportError } from "@/lib/observability/report-error"

import { findOrderByNumber } from "../repositories/order.repository"
import { buildInvoicePdf } from "./invoice.service"
import { sendOrderConfirmation } from "./order-confirmation.service"

const mockFind = vi.mocked(findOrderByNumber)
const mockSend = vi.mocked(sendEmail)

// Zamówienie z kompletem danych, które mail pokazuje: kwoty, data, atrybuty, kraj dostawy i faktury.
function orderIn(locale: "pl" | "en") {
  const address = {
    fullName: "Jan Kowalski",
    line1: "ul. Testowa 1",
    city: "Warszawa",
    postalCode: "00-001",
    country: "Polska",
  }
  return {
    id: "o-1",
    orderNumber: "DG-EN-1",
    email: "a@b.pl",
    userId: null,
    locale,
    createdAt: new Date("2026-07-01T10:05:00Z"),
    shippingMethod: "COURIER",
    shippingAddress: address,
    invoice: {
      vatId: "1234563218",
      number: null,
      billingAddress: { ...address, fullName: "Acme Sp. z o.o." },
    },
    subtotal: "249.00",
    shipping: "0.00",
    total: "249.00",
    items: [
      {
        id: "i-1",
        productName: "Klawiatura",
        attributes: { categoryType: "keyboard", layout: "TKL", switch: "Brown" },
        quantity: 2,
        unitPrice: "124.50",
      },
    ],
  } as unknown as Awaited<ReturnType<typeof findOrderByNumber>>
}

describe("sendOrderConfirmation", () => {
  let consoleError: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    mockFind.mockReset()
    mockSend.mockReset()
    vi.mocked(buildInvoicePdf).mockReset().mockResolvedValue(null)
    vi.mocked(OrderConfirmationEmail).mockReset()
    vi.mocked(isEmailEnabled).mockReset().mockReturnValue(true)
    vi.mocked(reportError).mockReset().mockResolvedValue(undefined)
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    consoleError.mockClear()
  })

  it("raportuje brak zamówienia do Sentry, loguje go i kończy się bez błędu", async () => {
    mockFind.mockResolvedValue(null)

    await expect(sendOrderConfirmation("DG-404")).resolves.toBeUndefined()

    expect(reportError).toHaveBeenCalledTimes(1)
    const [error] = vi.mocked(reportError).mock.calls[0] ?? []
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toContain("DG-404")
    expect(consoleError).toHaveBeenCalled()
    expect(mockSend).not.toHaveBeenCalled()
  })

  it("raportuje porażkę wysyłki maila do Sentry, loguje ją i kończy się bez błędu", async () => {
    const boom = new Error("resend down")
    mockFind.mockResolvedValue({
      orderNumber: "DG-1",
      email: "a@b.pl",
      userId: null,
      locale: "pl",
    } as unknown as Awaited<ReturnType<typeof findOrderByNumber>>)
    mockSend.mockRejectedValue(boom)

    await expect(sendOrderConfirmation("DG-1")).resolves.toBeUndefined()

    expect(reportError).toHaveBeenCalledTimes(1)
    expect(vi.mocked(reportError).mock.calls[0]?.[0]).toBe(boom)
    expect(consoleError).toHaveBeenCalled()
  })

  it("wysyła mail bez załącznika i bez numeru faktury, gdy PDF faktury się nie wygeneruje, a błąd loguje i raportuje", async () => {
    const pdfError = new Error("render failed")
    mockFind.mockResolvedValue({
      orderNumber: "DG-7",
      email: "a@b.pl",
      userId: null,
      locale: "pl",
      invoice: { number: "FV/2026/0001" },
    } as unknown as Awaited<ReturnType<typeof findOrderByNumber>>)
    vi.mocked(buildInvoicePdf).mockRejectedValue(pdfError)
    mockSend.mockResolvedValue(undefined as never)

    await expect(sendOrderConfirmation("DG-7")).resolves.toBeUndefined()

    expect(mockSend).toHaveBeenCalledTimes(1)
    expect(mockSend.mock.calls[0]?.[0]).not.toHaveProperty("attachments")
    expect(vi.mocked(OrderConfirmationEmail).mock.calls[0]?.[0]).toMatchObject({
      invoiceNumber: null,
    })
    expect(consoleError).toHaveBeenCalledTimes(1)
    expect(consoleError).toHaveBeenCalledWith(
      expect.stringMatching(/^\[order-confirmation\] Nie udało się wygenerować faktury PDF.*DG-7/),
      pdfError,
    )
    expect(reportError).toHaveBeenCalledTimes(1)
    expect(reportError).toHaveBeenCalledWith(pdfError, { source: "order-confirmation" })
  })

  it("nadaje mailowi temat w języku zamówienia", async () => {
    mockFind.mockResolvedValue(orderIn("en"))
    mockSend.mockResolvedValue(undefined as never)

    await sendOrderConfirmation("DG-EN-1")

    expect(mockSend.mock.calls[0]?.[0]).toMatchObject({ subject: "Order confirmation DG-EN-1" })
  })

  it("buduje treść maila zamówienia w „en” po angielsku: lang, kwoty, data, etykiety atrybutów i kraj obu adresów", async () => {
    const actual = await vi.importActual<typeof import("@/lib/email/templates/order-confirmation")>(
      "@/lib/email/templates/order-confirmation",
    )
    vi.mocked(OrderConfirmationEmail).mockImplementation(actual.OrderConfirmationEmail)
    mockFind.mockResolvedValue(orderIn("en"))
    mockSend.mockResolvedValue(undefined as never)

    await sendOrderConfirmation("DG-EN-1")

    const html = await render(mockSend.mock.calls[0]![0].react as ReactElement)
    const text = html.replace(/<[^>]+>/g, "\n").replace(/&nbsp;|\u00a0/g, " ")
    expect(html).toContain('lang="en"')
    expect(text).toContain("Thank you for your order")
    expect(text).toContain("Order number: DG-EN-1")
    expect(text).toContain("Date placed: 01/07/2026, 12:05")
    expect(text).toContain("Layout: TKL · Switch: Brown")
    expect(text).toContain("Quantity: 2")
    expect(text).toContain("Price: PLN 124.50 each")
    expect(text).toContain("Total PLN 249.00")
    expect(text).toContain("Delivery address")
    expect(text).toContain("VAT ID (NIP): 1234563218")
    expect(text.match(/Poland/g)).toHaveLength(2)
    expect(text).not.toContain("Polska")
    expect(text).not.toContain("Dziękujemy")
  })
})
