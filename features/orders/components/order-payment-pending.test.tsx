import { act, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { renderWithIntl } from "@/tests/intl"

const mocks = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }))

import { OrderPaymentPending } from "./order-payment-pending"

const CONFIRMING = "Potwierdzamy płatność…"
const STILL_PENDING =
  "Płatność jest jeszcze potwierdzana. Gdy ją otrzymamy, wyślemy potwierdzenie zamówienia na Twój adres e-mail."

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

describe("OrderPaymentPending", () => {
  it("pokazuje komunikat o potwierdzaniu płatności ze wskaźnikiem ładowania, bez komunikatu o e-mailu", () => {
    renderWithIntl(<OrderPaymentPending />)

    const status = screen.getByRole("status")
    expect(status).toHaveTextContent(CONFIRMING)
    expect(status.querySelector("svg.animate-spin")).not.toBeNull()
    expect(screen.queryByText(STILL_PENDING)).not.toBeInTheDocument()
  })

  it("odświeża stronę co 2 sekundy", () => {
    renderWithIntl(<OrderPaymentPending />)
    expect(mocks.refresh).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(1999)
    })
    expect(mocks.refresh).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(mocks.refresh).toHaveBeenCalledTimes(1)

    act(() => {
      vi.advanceTimersByTime(4000)
    })
    expect(mocks.refresh).toHaveBeenCalledTimes(3)
  })

  it("po 30 sekundach zastępuje komunikat informacją o e-mailu i przestaje odświeżać", () => {
    renderWithIntl(<OrderPaymentPending />)

    act(() => {
      vi.advanceTimersByTime(29_999)
    })
    expect(screen.getByRole("status")).toHaveTextContent(CONFIRMING)

    act(() => {
      vi.advanceTimersByTime(1)
    })
    const status = screen.getByRole("status")
    expect(status).toHaveTextContent(STILL_PENDING)
    expect(status).not.toHaveTextContent(CONFIRMING)
    expect(status.querySelector("svg.animate-spin")).toBeNull()

    const callsAtExpiry = mocks.refresh.mock.calls.length
    act(() => {
      vi.advanceTimersByTime(20_000)
    })
    expect(mocks.refresh).toHaveBeenCalledTimes(callsAtExpiry)
    expect(callsAtExpiry).toBeLessThanOrEqual(15)
  })

  it("po zniknięciu z widoku przestaje odświeżać", () => {
    const { unmount } = renderWithIntl(<OrderPaymentPending />)
    act(() => {
      vi.advanceTimersByTime(2000)
    })
    expect(mocks.refresh).toHaveBeenCalledTimes(1)

    unmount()
    act(() => {
      vi.advanceTimersByTime(40_000)
    })
    expect(mocks.refresh).toHaveBeenCalledTimes(1)
  })

  it("w „en” z komunikatem EN pokazuje komunikat o potwierdzaniu płatności po angielsku", () => {
    renderWithIntl(<OrderPaymentPending />, {
      locale: "en",
      messages: { checkout: { thankYou: { paymentPending: "Confirming your payment…" } } },
    })

    expect(screen.getByRole("status")).toHaveTextContent("Confirming your payment…")
  })
})
