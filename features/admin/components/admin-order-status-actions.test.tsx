import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { ActionResult } from "@/lib/actions/action-result"
import type { OrderStatus } from "@/lib/generated/prisma"

const router = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => router }))

// Server Action to granica z bazą i sesją (przetestowana osobno), więc mockowana.
const changeOrderStatusAction = vi.hoisted(() =>
  vi.fn<(input: unknown) => Promise<ActionResult<{ status: OrderStatus }>>>(),
)
vi.mock("@/features/admin/actions/change-order-status.action", () => ({ changeOrderStatusAction }))

import { Toaster } from "@/components/ui/sonner"
import { messages } from "@/i18n/messages"

import { AdminOrderStatusActions } from "./admin-order-status-actions"

const ORDER_ID = "6f1c1c1e-2d0e-4c1f-9d57-0d3a4f6c8a11"
const ORDER_NUMBER = "DG-20261209-0042"

// Sonner sprawdza matchMedia przy montowaniu; jsdom go nie ma.
beforeEach(() => {
  changeOrderStatusAction.mockReset()
  router.refresh.mockReset()
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
})

function renderActions(status: OrderStatus) {
  return render(
    <NextIntlClientProvider locale="pl" messages={messages as unknown as AbstractIntlMessages}>
      <AdminOrderStatusActions orderId={ORDER_ID} orderNumber={ORDER_NUMBER} status={status} />
      <Toaster />
    </NextIntlClientProvider>,
  )
}

const buttonNames = () => screen.queryAllByRole("button").map((button) => button.textContent)

describe("AdminOrderStatusActions", () => {
  it.each([
    ["PENDING", ["Opłacone", "Anuluj zamówienie"]],
    ["PAID", ["W realizacji", "Anuluj zamówienie"]],
    ["PROCESSING", ["Wysłane", "Anuluj zamówienie"]],
    ["SHIPPED", ["Dostarczone"]],
  ] as const)(
    "dla statusu %s pokazuje po jednym przycisku na przejście, a „Anuluj zamówienie” ostatni",
    (status, labels) => {
      renderActions(status)

      expect(screen.getByRole("heading", { name: "Zmień status" })).toBeInTheDocument()
      expect(buttonNames()).toEqual(labels)
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
      expect(screen.queryByText("Brak dostępnych zmian statusu")).not.toBeInTheDocument()
    },
  )

  it("oznacza „Anuluj zamówienie” jako destrukcyjny, a pozostałe jako zwykłe", () => {
    renderActions("PENDING")

    expect(screen.getByRole("button", { name: "Anuluj zamówienie" })).toHaveAttribute(
      "data-variant",
      "destructive",
    )
    expect(screen.getByRole("button", { name: "Opłacone" })).not.toHaveAttribute(
      "data-variant",
      "destructive",
    )
  })

  it.each(["DELIVERED", "CANCELLED"] as const)(
    "dla statusu końcowego %s pokazuje komunikat i żadnego przycisku",
    (status) => {
      renderActions(status)

      expect(screen.getByText("Brak dostępnych zmian statusu")).toBeInTheDocument()
      expect(screen.queryAllByRole("button")).toHaveLength(0)
    },
  )

  it("po kliknięciu woła akcję z id zamówienia i docelowym statusem", async () => {
    changeOrderStatusAction.mockResolvedValue({ status: "success", data: { status: "PAID" } })
    const user = userEvent.setup()
    renderActions("PENDING")

    await user.click(screen.getByRole("button", { name: "Opłacone" }))

    expect(changeOrderStatusAction).toHaveBeenCalledWith({ orderId: ORDER_ID, toStatus: "PAID" })
  })

  it("w trakcie zmiany blokuje wszystkie przyciski, a klikniętemu pokazuje spinner", async () => {
    let resolve!: (result: ActionResult<{ status: OrderStatus }>) => void
    changeOrderStatusAction.mockReturnValue(
      new Promise((r) => {
        resolve = r
      }),
    )
    const user = userEvent.setup()
    renderActions("PENDING")

    await user.click(screen.getByRole("button", { name: "Opłacone" }))

    const clicked = screen.getByRole("button", { name: "Opłacone" })
    const other = screen.getByRole("button", { name: "Anuluj zamówienie" })
    expect(clicked).toBeDisabled()
    expect(other).toBeDisabled()
    expect(clicked.querySelector("svg.animate-spin")).not.toBeNull()
    expect(other.querySelector("svg.animate-spin")).toBeNull()

    resolve({ status: "success", data: { status: "PAID" } })
    await waitFor(() => expect(clicked).toBeEnabled())
    expect(other).toBeEnabled()
    expect(clicked.querySelector("svg.animate-spin")).toBeNull()
  })

  it("po sukcesie pokazuje toast „Status zmieniony” i odświeża stronę", async () => {
    changeOrderStatusAction.mockResolvedValue({ status: "success", data: { status: "PAID" } })
    const user = userEvent.setup()
    renderActions("PENDING")

    await user.click(screen.getByRole("button", { name: "Opłacone" }))

    expect(await screen.findByText("Status zmieniony")).toBeInTheDocument()
    expect(router.refresh).toHaveBeenCalledTimes(1)
  })

  it.each([
    [
      "biznesowym",
      { type: "business", message: "errors.ORDER_INVALID_STATUS_TRANSITION" },
      "Ta zmiana statusu zamówienia jest niedozwolona",
      null,
    ],
    [
      "autoryzacji",
      { type: "auth", message: "errors.FORBIDDEN" },
      "Nie masz uprawnień do tej operacji.",
      null,
    ],
    [
      "nieoczekiwanym",
      { type: "server", message: "errors.unexpected", traceId: "abc-123" },
      "Wystąpił nieoczekiwany błąd",
      "ID błędu: abc-123",
    ],
  ] as const)(
    "po błędzie %s pokazuje toast z komunikatem i odświeża stronę",
    async (_case, error, title, description) => {
      changeOrderStatusAction.mockResolvedValue({ status: "error", error })
      const user = userEvent.setup()
      renderActions("PENDING")

      await user.click(screen.getByRole("button", { name: "Opłacone" }))

      expect(await screen.findByText(title)).toBeInTheDocument()
      if (description) expect(screen.getByText(description)).toBeInTheDocument()
      else expect(screen.queryByText(/ID błędu/)).not.toBeInTheDocument()
      expect(screen.queryByText("Status zmieniony")).not.toBeInTheDocument()
      expect(router.refresh).toHaveBeenCalledTimes(1)
      expect(screen.getByRole("button", { name: "Opłacone" })).toBeEnabled()
    },
  )

  it("po wyjątku z przeglądarki pokazuje toast bez id błędu i odświeża stronę", async () => {
    changeOrderStatusAction.mockRejectedValue(new Error("Failed to fetch"))
    const user = userEvent.setup()
    renderActions("PENDING")

    await user.click(screen.getByRole("button", { name: "Opłacone" }))

    expect(await screen.findByText("Wystąpił nieoczekiwany błąd")).toBeInTheDocument()
    expect(screen.queryByText(/ID błędu/)).not.toBeInTheDocument()
    expect(router.refresh).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("button", { name: "Opłacone" })).toBeEnabled()
  })

  describe("potwierdzenie anulowania", () => {
    async function openConfirmation() {
      const user = userEvent.setup()
      renderActions("PENDING")
      await user.click(screen.getByRole("button", { name: "Anuluj zamówienie" }))
      return { user, dialog: await screen.findByRole("alertdialog") }
    }

    it("po kliknięciu „Anuluj zamówienie” pyta o potwierdzenie z fokusem na „Wróć” i nie woła akcji", async () => {
      const { dialog } = await openConfirmation()

      expect(dialog).toHaveAccessibleName(`Anulować zamówienie ${ORDER_NUMBER}?`)
      expect(dialog).toHaveAccessibleDescription("Zamówione produkty wrócą na stan.")
      expect(
        within(dialog)
          .getAllByRole("button")
          .map((button) => button.textContent),
      ).toEqual(["Wróć", "Anuluj zamówienie"])
      expect(within(dialog).getByRole("button", { name: "Wróć" })).toHaveFocus()
      expect(changeOrderStatusAction).not.toHaveBeenCalled()
    })

    it.each([
      [
        "„Wróć”",
        async (user: ReturnType<typeof userEvent.setup>) =>
          user.click(screen.getByRole("button", { name: "Wróć" })),
      ],
      ["Escape", async (user: ReturnType<typeof userEvent.setup>) => user.keyboard("{Escape}")],
    ] as const)(
      "%s zamyka potwierdzenie bez wołania akcji i oddaje fokus „Anuluj zamówienie”",
      async (_name, close) => {
        const { user } = await openConfirmation()

        await close(user)

        await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument())
        expect(screen.getByRole("button", { name: "Anuluj zamówienie" })).toHaveFocus()
        expect(changeOrderStatusAction).not.toHaveBeenCalled()
        expect(router.refresh).not.toHaveBeenCalled()
      },
    )

    it("dopiero potwierdzające „Anuluj zamówienie” woła akcję ze statusem CANCELLED", async () => {
      changeOrderStatusAction.mockResolvedValue({
        status: "success",
        data: { status: "CANCELLED" },
      })
      const { user, dialog } = await openConfirmation()

      await user.click(within(dialog).getByRole("button", { name: "Anuluj zamówienie" }))

      expect(changeOrderStatusAction).toHaveBeenCalledTimes(1)
      expect(changeOrderStatusAction).toHaveBeenCalledWith({
        orderId: ORDER_ID,
        toStatus: "CANCELLED",
      })
      await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument())
      expect(await screen.findByText("Status zmieniony")).toBeInTheDocument()
    })
  })
})
