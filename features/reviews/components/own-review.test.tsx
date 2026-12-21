import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import "@/lib/validation/zod-error-map"

import type { ActionResult } from "@/lib/actions/action-result"

// Server Action to granica z bazą i sesją (sprawdzona testem integracyjnym), więc mockowana.
const updateReviewAction = vi.hoisted(() =>
  vi.fn<(input: unknown) => Promise<ActionResult<null>>>(),
)
vi.mock("@/features/reviews/actions/update-review.action", () => ({ updateReviewAction }))
const deleteReviewAction = vi.hoisted(() =>
  vi.fn<(input: unknown) => Promise<ActionResult<null>>>(),
)
vi.mock("@/features/reviews/actions/delete-review.action", () => ({ deleteReviewAction }))
vi.mock("@/features/reviews/actions/create-review.action", () => ({ createReviewAction: vi.fn() }))

import { renderWithIntl } from "@/tests/intl"

import type { OwnReviewItem } from "../repositories/review.repository"
import { OwnReview } from "./own-review"

const SLUG = "klawiatura-tkl"
const REVIEW: OwnReviewItem = {
  id: "r-own",
  rating: 4,
  text: "Moja własna opinia o produkcie.",
  createdAt: new Date("2026-03-05T10:00:00Z"),
  hiddenAt: null,
}
const HIDDEN_MARK = "Ukryta przez moderację, niewidoczna dla innych"

beforeEach(() => {
  updateReviewAction.mockReset()
  deleteReviewAction.mockReset()
})

function renderBlock(review: OwnReviewItem = REVIEW) {
  return renderWithIntl(<OwnReview review={review} productSlug={SLUG} />)
}

describe("OwnReview", () => {
  it("pokazuje opinię autora z przyciskami „Edytuj” i „Usuń” (R2)", () => {
    renderBlock()

    expect(screen.getByRole("heading", { name: "Twoja opinia" })).toBeInTheDocument()
    expect(screen.getByText("Moja własna opinia o produkcie.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Edytuj" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Usuń" })).toBeInTheDocument()
  })

  it("„Edytuj” zamienia opinię w formularz wypełniony oceną i tekstem z „Zapisz zmiany” i „Anuluj” (R3)", async () => {
    const user = userEvent.setup()
    renderBlock()

    await user.click(screen.getByRole("button", { name: "Edytuj" }))

    expect(screen.getByRole("heading", { name: "Twoja opinia" })).toBeInTheDocument()
    expect(screen.getByRole("radio", { name: "4 z 5" })).toBeChecked()
    expect(screen.getByRole("textbox", { name: /Treść opinii/ })).toHaveValue(REVIEW.text)
    expect(screen.getByRole("button", { name: "Zapisz zmiany" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Anuluj" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Edytuj" })).not.toBeInTheDocument()
  })

  it("po udanym zapisie blok znów pokazuje opinię (R4)", async () => {
    updateReviewAction.mockResolvedValue({ status: "success", data: null })
    const user = userEvent.setup()
    renderBlock()

    await user.click(screen.getByRole("button", { name: "Edytuj" }))
    await user.click(screen.getByRole("button", { name: "Zapisz zmiany" }))

    expect(updateReviewAction).toHaveBeenCalledWith({
      productSlug: SLUG,
      rating: 4,
      text: REVIEW.text,
    })
    expect(await screen.findByRole("button", { name: "Edytuj" })).toBeInTheDocument()
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
  })

  it("„Anuluj” wraca do opinii bez zmian i bez wywołania akcji (R5)", async () => {
    const user = userEvent.setup()
    renderBlock()

    await user.click(screen.getByRole("button", { name: "Edytuj" }))
    await user.click(screen.getByRole("textbox", { name: /Treść opinii/ }))
    await user.paste(" dopisek")
    await user.click(screen.getByRole("button", { name: "Anuluj" }))

    expect(screen.getByText("Moja własna opinia o produkcie.")).toBeInTheDocument()
    expect(screen.queryByText(/dopisek/)).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Edytuj" })).toBeInTheDocument()
    expect(updateReviewAction).not.toHaveBeenCalled()
  })

  it("„Usuń” otwiera potwierdzenie i dopiero jego potwierdzenie woła akcję usunięcia (R6)", async () => {
    deleteReviewAction.mockResolvedValue({ status: "success", data: null })
    const user = userEvent.setup()
    renderBlock()

    await user.click(screen.getByRole("button", { name: "Usuń" }))

    const dialog = await screen.findByRole("alertdialog")
    expect(deleteReviewAction).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole("button", { name: "Usuń opinię" }))

    expect(deleteReviewAction).toHaveBeenCalledWith({ productSlug: SLUG })
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument())
  })

  it("anulowanie potwierdzenia zostawia opinię i nie woła akcji usunięcia (R6)", async () => {
    const user = userEvent.setup()
    renderBlock()

    await user.click(screen.getByRole("button", { name: "Usuń" }))
    const dialog = await screen.findByRole("alertdialog")
    await user.click(within(dialog).getByRole("button", { name: "Anuluj" }))

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument())
    expect(deleteReviewAction).not.toHaveBeenCalled()
    expect(screen.getByText("Moja własna opinia o produkcie.")).toBeInTheDocument()
  })

  it("odrzucone usunięcie zostawia opinię i pokazuje czytelny błąd (R14)", async () => {
    deleteReviewAction.mockResolvedValue({
      status: "error",
      error: { type: "business", message: "errors.REVIEW_NOT_FOUND" },
    })
    const user = userEvent.setup()
    renderBlock()

    await user.click(screen.getByRole("button", { name: "Usuń" }))
    const dialog = await screen.findByRole("alertdialog")
    await user.click(within(dialog).getByRole("button", { name: "Usuń opinię" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Nie masz opinii o tym produkcie")
    expect(screen.getByText("Moja własna opinia o produkcie.")).toBeInTheDocument()
  })

  it("opinia widoczna nie ma znaku moderacji (R13)", () => {
    renderBlock()

    expect(screen.queryByText(HIDDEN_MARK)).not.toBeInTheDocument()
  })

  it("ukryta opinia ma pod tytułem znak moderacji i tylko „Edytuj”, bez „Usuń” (R13, R16)", () => {
    renderBlock({ ...REVIEW, hiddenAt: new Date("2026-03-06T08:00:00Z") })

    expect(screen.getByRole("heading", { name: "Twoja opinia" })).toBeInTheDocument()
    expect(screen.getByText(HIDDEN_MARK)).toBeInTheDocument()
    expect(screen.getByText("Moja własna opinia o produkcie.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Edytuj" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Usuń" })).not.toBeInTheDocument()
  })
})
