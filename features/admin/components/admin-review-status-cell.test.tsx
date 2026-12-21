import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { ActionResult } from "@/lib/actions/action-result"

const router = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => router }))

// Server Action to granica z bazą i sesją (przetestowana osobno), więc mockowana.
const setReviewVisibilityAction = vi.hoisted(() =>
  vi.fn<(input: unknown) => Promise<ActionResult<null>>>(),
)
vi.mock("@/features/admin/actions/set-review-visibility.action", () => ({
  setReviewVisibilityAction,
}))

import { Toaster } from "@/components/ui/sonner"
import { messages } from "@/i18n/messages"

import { AdminReviewStatusCell } from "./admin-review-status-cell"

const REVIEW_ID = "6f1c1c1e-2d0e-4c1f-9d57-0d3a4f6c8a11"

// Sonner sprawdza matchMedia przy montowaniu; jsdom go nie ma.
beforeEach(() => {
  setReviewVisibilityAction.mockReset()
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

function renderCell(hiddenAt: Date | null) {
  return render(
    <NextIntlClientProvider locale="pl" messages={messages as unknown as AbstractIntlMessages}>
      <AdminReviewStatusCell reviewId={REVIEW_ID} hiddenAt={hiddenAt} />
      <Toaster />
    </NextIntlClientProvider>,
  )
}

const HIDDEN_AT = new Date("2026-03-05T22:30:00Z")

describe("AdminReviewStatusCell", () => {
  it("pokazuje widoczną opinię jako „Widoczna”, bez daty ukrycia, z przyciskiem „Ukryj” (R5.1, R8.1)", () => {
    renderCell(null)

    expect(screen.getByText("Widoczna")).toBeInTheDocument()
    expect(screen.queryByText("Ukryta")).not.toBeInTheDocument()
    expect(screen.queryByText(/^od /)).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Ukryj" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Przywróć" })).not.toBeInTheDocument()
  })

  it("pokazuje ukrytą opinię jako „Ukryta” z datą i godziną ukrycia w czasie Europe/Warsaw pod spodem i przyciskiem „Przywróć” (R5.2, R8.2)", () => {
    renderCell(HIDDEN_AT)

    expect(screen.getByText("Ukryta")).toBeInTheDocument()
    expect(screen.getByText("od 05.03.2026, 23:30")).toBeInTheDocument()
    expect(screen.queryByText("Widoczna")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Przywróć" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Ukryj" })).not.toBeInTheDocument()
  })

  it("klik „Ukryj” woła akcję od razu, bez potwierdzenia, zmienia status i przycisk przed odpowiedzią, a po niej odświeża trasę (R8, R9, D6)", async () => {
    let resolveAction!: (result: ActionResult<null>) => void
    setReviewVisibilityAction.mockReturnValue(
      new Promise<ActionResult<null>>((resolve) => {
        resolveAction = resolve
      }),
    )
    renderCell(null)

    await userEvent.click(screen.getByRole("button", { name: "Ukryj" }))

    expect(setReviewVisibilityAction).toHaveBeenCalledWith({ reviewId: REVIEW_ID, hidden: true })
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(screen.getByText("Ukryta")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Przywróć" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Ukryj" })).not.toBeInTheDocument()
    expect(router.refresh).not.toHaveBeenCalled()

    resolveAction({ status: "success", data: null })

    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(1))
    expect(screen.getByText("Ukryta")).toBeInTheDocument()
  })

  it("klik „Przywróć” woła akcję od razu i pokazuje „Widoczna” z przyciskiem „Ukryj” (R8.2, R9)", async () => {
    setReviewVisibilityAction.mockResolvedValue({ status: "success", data: null })
    renderCell(HIDDEN_AT)

    await userEvent.click(screen.getByRole("button", { name: "Przywróć" }))

    expect(setReviewVisibilityAction).toHaveBeenCalledWith({ reviewId: REVIEW_ID, hidden: false })
    expect(screen.getByText("Widoczna")).toBeInTheDocument()
    expect(screen.queryByText(/^od /)).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Ukryj" })).toBeInTheDocument()
    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(1))
  })

  it("nieudane ukrycie pokazuje komunikat błędu z akcji w toaście i przywraca poprzedni status (R10)", async () => {
    setReviewVisibilityAction.mockResolvedValue({
      status: "error",
      error: { type: "auth", message: "errors.FORBIDDEN" },
    })
    renderCell(null)

    await userEvent.click(screen.getByRole("button", { name: "Ukryj" }))

    expect(await screen.findByText("Nie masz uprawnień do tej operacji.")).toBeInTheDocument()
    expect(screen.getByText("Widoczna")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Ukryj" })).toBeInTheDocument()
    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(1))
  })

  it("nieoczekiwany błąd serwera pokazuje ogólny toast z identyfikatorem błędu (R10)", async () => {
    setReviewVisibilityAction.mockResolvedValue({
      status: "error",
      error: { type: "server", message: "errors.unexpected", traceId: "trace-1" },
    })
    renderCell(HIDDEN_AT)

    await userEvent.click(screen.getByRole("button", { name: "Przywróć" }))

    expect(await screen.findByText("Wystąpił nieoczekiwany błąd")).toBeInTheDocument()
    expect(screen.getByText("ID błędu: trace-1")).toBeInTheDocument()
    expect(screen.getByText("Ukryta")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Przywróć" })).toBeInTheDocument()
  })
})
