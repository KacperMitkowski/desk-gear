import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import "@/lib/validation/zod-error-map"

import type { ActionResult } from "@/lib/actions/action-result"

// Server Action to granica z bazą i sesją (sprawdzona testem integracyjnym), więc mockowana.
const updateReviewAction = vi.hoisted(() =>
  vi.fn<(input: unknown) => Promise<ActionResult<null>>>(),
)
vi.mock("@/features/reviews/actions/update-review.action", () => ({ updateReviewAction }))
vi.mock("@/features/reviews/actions/create-review.action", () => ({ createReviewAction: vi.fn() }))

import { renderWithIntl } from "@/tests/intl"

import type { ReviewListItem } from "../repositories/review.repository"
import { OwnReview } from "./own-review"

const SLUG = "klawiatura-tkl"
const REVIEW: ReviewListItem = {
  id: "r-own",
  rating: 4,
  text: "Moja własna opinia o produkcie.",
  createdAt: new Date("2026-03-05T10:00:00Z"),
}

beforeEach(() => {
  updateReviewAction.mockReset()
})

function renderBlock() {
  return renderWithIntl(<OwnReview review={REVIEW} productSlug={SLUG} />)
}

describe("OwnReview", () => {
  it("pokazuje opinię autora z przyciskiem „Edytuj” (R2)", () => {
    renderBlock()

    expect(screen.getByRole("heading", { name: "Twoja opinia" })).toBeInTheDocument()
    expect(screen.getByText("Moja własna opinia o produkcie.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Edytuj" })).toBeInTheDocument()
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
})
