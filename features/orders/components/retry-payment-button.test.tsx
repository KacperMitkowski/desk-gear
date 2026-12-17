import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { renderWithIntl } from "@/tests/intl"

const mocks = vi.hoisted(() => ({
  assign: vi.fn(),
  retryPaymentAction: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock("@/features/orders/actions/retry-payment.action", () => ({
  retryPaymentAction: mocks.retryPaymentAction,
}))
vi.mock("sonner", () => ({ toast: { error: mocks.toastError } }))

import { RetryPaymentButton } from "./retry-payment-button"

const STRIPE_URL = "https://checkout.stripe.com/c/pay/cs_test_retry"

// jsdom nie nawiguje: pełną nawigację (window.location.assign) podmieniamy na mock.
beforeEach(() => {
  vi.stubGlobal("location", { assign: mocks.assign })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe("RetryPaymentButton", () => {
  it("woła akcję z numerem zamówienia, przechodzi pełną nawigacją na URL ze Stripe i zostaje zablokowany", async () => {
    mocks.retryPaymentAction.mockResolvedValue({ status: "success", data: STRIPE_URL })
    const user = userEvent.setup()
    renderWithIntl(<RetryPaymentButton orderNumber="DG-2026-0001" />)

    await user.click(screen.getByRole("button", { name: "Zapłać ponownie" }))

    await waitFor(() => expect(mocks.assign).toHaveBeenCalledWith(STRIPE_URL))
    expect(mocks.retryPaymentAction).toHaveBeenCalledWith("DG-2026-0001")
    expect(screen.getByRole("button", { name: "Zapłać ponownie" })).toBeDisabled()
    expect(mocks.toastError).not.toHaveBeenCalled()
  })

  it("jest zablokowany, gdy akcja jeszcze nie odpowiedziała, i nie wywołuje jej drugi raz", async () => {
    mocks.retryPaymentAction.mockReturnValue(new Promise(() => {}))
    const user = userEvent.setup()
    renderWithIntl(<RetryPaymentButton orderNumber="DG-2026-0001" />)

    await user.click(screen.getByRole("button", { name: "Zapłać ponownie" }))
    await user.click(screen.getByRole("button", { name: "Zapłać ponownie" }))

    expect(screen.getByRole("button", { name: "Zapłać ponownie" })).toBeDisabled()
    expect(mocks.retryPaymentAction).toHaveBeenCalledTimes(1)
    expect(mocks.assign).not.toHaveBeenCalled()
  })

  it("przy błędzie pokazuje toast z ID błędu, nie nawiguje i odblokowuje przycisk", async () => {
    mocks.retryPaymentAction.mockResolvedValue({
      status: "error",
      error: { type: "server", message: "errors.unexpected", traceId: "trace-456" },
    })
    const user = userEvent.setup()
    renderWithIntl(<RetryPaymentButton orderNumber="DG-2026-0001" />)

    await user.click(screen.getByRole("button", { name: "Zapłać ponownie" }))

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith("Coś poszło nie tak. Spróbuj ponownie.", {
        description: "ID błędu: trace-456",
      }),
    )
    expect(mocks.assign).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: "Zapłać ponownie" })).toBeEnabled()
  })

  it("gdy akcja odrzuca obietnicę (np. zerwane połączenie), pokazuje toast błędu i odblokowuje przycisk", async () => {
    mocks.retryPaymentAction.mockRejectedValue(new Error("network"))
    const user = userEvent.setup()
    renderWithIntl(<RetryPaymentButton orderNumber="DG-2026-0001" />)

    await user.click(screen.getByRole("button", { name: "Zapłać ponownie" }))

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith("Coś poszło nie tak. Spróbuj ponownie."),
    )
    expect(mocks.assign).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: "Zapłać ponownie" })).toBeEnabled()
  })

  it("w „en” z komunikatem EN pokazuje przycisk po angielsku", () => {
    renderWithIntl(<RetryPaymentButton orderNumber="DG-2026-0001" />, {
      locale: "en",
      messages: { checkout: { payment: { retry: "Pay again" } } },
    })

    expect(screen.getByRole("button", { name: "Pay again" })).toBeInTheDocument()
  })
})
