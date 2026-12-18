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
})
