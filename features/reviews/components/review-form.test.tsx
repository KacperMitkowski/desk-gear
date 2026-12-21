import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import "@/lib/validation/zod-error-map"

import type { ActionResult, ApiErrorResponse } from "@/lib/actions/action-result"

// Server Action to granica z bazą i sesją (sprawdzona testem integracyjnym), więc mockowana.
const createReviewAction = vi.hoisted(() =>
  vi.fn<(input: unknown) => Promise<ActionResult<null>>>(),
)
vi.mock("@/features/reviews/actions/create-review.action", () => ({ createReviewAction }))
const updateReviewAction = vi.hoisted(() =>
  vi.fn<(input: unknown) => Promise<ActionResult<null>>>(),
)
vi.mock("@/features/reviews/actions/update-review.action", () => ({ updateReviewAction }))

import { messagesEn } from "@/i18n/messages"
import { renderWithIntl } from "@/tests/intl"

import { ReviewForm } from "./review-form"

const SLUG = "klawiatura-tkl"
const VALID_TEXT = "Świetna klawiatura, polecam."

beforeEach(() => {
  createReviewAction.mockReset()
  updateReviewAction.mockReset()
})

function renderForm(options?: Parameters<typeof renderWithIntl>[1]) {
  return renderWithIntl(<ReviewForm productSlug={SLUG} />, options)
}

function textField() {
  return screen.getByRole("textbox", { name: /Treść opinii/ })
}

async function fillAndSubmit(rating: number | null, text: string) {
  const user = userEvent.setup()
  if (rating !== null) await user.click(screen.getByRole("radio", { name: `${rating} z 5` }))
  if (text) {
    await user.click(textField())
    await user.paste(text)
  }
  await user.click(screen.getByRole("button", { name: "Dodaj opinię" }))
}

describe("ReviewForm", () => {
  it("wysyła wybraną ocenę i tekst bez odstępów na brzegach razem ze slugiem produktu", async () => {
    createReviewAction.mockResolvedValue({ status: "success", data: null })
    renderForm()

    await fillAndSubmit(4, `   ${VALID_TEXT}  `)

    expect(createReviewAction).toHaveBeenCalledWith({
      productSlug: SLUG,
      rating: 4,
      text: VALID_TEXT,
    })
  })

  it.each([
    ["brak oceny", null, VALID_TEXT, "Wybierz ocenę od 1 do 5 gwiazdek"],
    [
      "tekst krótszy niż 10 znaków po przycięciu",
      5,
      "   za mało    ",
      "Opinia musi mieć co najmniej 10 znaków",
    ],
    [
      "9 znaków emoji (18 jednostek UTF-16)",
      5,
      "👍".repeat(9),
      "Opinia musi mieć co najmniej 10 znaków",
    ],
    ["tekst dłuższy niż 2000 znaków", 5, "a".repeat(2001), "Opinia może mieć najwyżej 2000 znaków"],
  ])(
    "%s: pokazuje komunikat przy polu i nie wywołuje akcji",
    async (_case, rating, text, message) => {
      renderForm()

      await fillAndSubmit(rating, text)

      expect(await screen.findByText(message)).toBeInTheDocument()
      expect(createReviewAction).not.toHaveBeenCalled()
    },
  )

  it("w „en” pokazuje angielskie komunikaty o braku oceny i za krótkim tekście", async () => {
    const user = userEvent.setup()
    renderForm({ locale: "en", messages: messagesEn })

    await user.click(screen.getByRole("button", { name: "Add review" }))

    expect(await screen.findByText("Choose a rating from 1 to 5 stars")).toBeInTheDocument()
    expect(screen.getByText("Your review must be at least 10 characters long")).toBeInTheDocument()
    expect(createReviewAction).not.toHaveBeenCalled()
  })

  it("pokazuje przy polach czytelne komunikaty z błędów pól zwróconych przez serwer", async () => {
    createReviewAction.mockResolvedValue({
      status: "error",
      error: {
        type: "validation",
        message: "errors.validation.failed",
        fieldErrors: [
          {
            code: "too_big",
            message: JSON.stringify({ code: "too_big", params: { maximum: 5 } }),
            params: { maximum: 5 },
            path: ["rating"],
          },
          {
            code: "too_big",
            message: JSON.stringify({ code: "too_big", params: { maximum: 2000 } }),
            params: { maximum: 2000 },
            path: ["text"],
          },
        ],
      },
    })
    renderForm()

    await fillAndSubmit(5, VALID_TEXT)

    expect(await screen.findByText("Wybierz ocenę od 1 do 5 gwiazdek")).toBeInTheDocument()
    expect(screen.getByText("Opinia może mieć najwyżej 2000 znaków")).toBeInTheDocument()
  })

  it.each([
    [
      { type: "business", message: "errors.REVIEW_ALREADY_EXISTS" },
      "Masz już opinię o tym produkcie. Możesz dodać tylko jedną.",
    ],
    [
      { type: "business", message: "errors.REVIEW_NOT_ELIGIBLE" },
      "Opinię może dodać tylko klient, który otrzymał ten produkt.",
    ],
    [
      { type: "business", message: "errors.REVIEW_PRODUCT_UNAVAILABLE" },
      "Nie można dodać opinii, bo ten produkt jest niedostępny.",
    ],
    [{ type: "auth", message: "errors.UNAUTHORIZED" }, "Sesja wygasła. Zaloguj się ponownie."],
  ] satisfies [ApiErrorResponse, string][])(
    "po odrzuceniu %o pokazuje czytelny komunikat i zostawia wpisane dane",
    async (error, message) => {
      createReviewAction.mockResolvedValue({ status: "error", error })
      renderForm()

      await fillAndSubmit(3, VALID_TEXT)

      expect(await screen.findByRole("alert")).toHaveTextContent(message)
      expect(textField()).toHaveValue(VALID_TEXT)
    },
  )
})

describe("ReviewForm w trybie edycji", () => {
  const REVIEW = { rating: 4, text: "Poprzednia opinia o klawiaturze." }

  function renderEdit() {
    const onSaved = vi.fn()
    const onCancel = vi.fn()
    renderWithIntl(
      <ReviewForm productSlug={SLUG} review={REVIEW} onSaved={onSaved} onCancel={onCancel} />,
    )
    return { onSaved, onCancel }
  }

  it("jest wypełniony obecną oceną i tekstem i ma przyciski „Zapisz zmiany” i „Anuluj” (R3)", () => {
    renderEdit()

    expect(screen.getByRole("radio", { name: "4 z 5" })).toBeChecked()
    expect(textField()).toHaveValue(REVIEW.text)
    expect(screen.getByRole("button", { name: "Zapisz zmiany" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Anuluj" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Dodaj opinię" })).not.toBeInTheDocument()
  })

  it("zapisuje zmienioną ocenę i tekst bez odstępów na brzegach razem ze slugiem przez akcję edycji i zgłasza zapis (R4)", async () => {
    updateReviewAction.mockResolvedValue({ status: "success", data: null })
    const { onSaved } = renderEdit()
    const user = userEvent.setup()

    await user.click(screen.getByRole("radio", { name: "2 z 5" }))
    await user.clear(textField())
    await user.paste(`  ${VALID_TEXT} `)
    await user.click(screen.getByRole("button", { name: "Zapisz zmiany" }))

    expect(updateReviewAction).toHaveBeenCalledWith({
      productSlug: SLUG,
      rating: 2,
      text: VALID_TEXT,
    })
    expect(createReviewAction).not.toHaveBeenCalled()
    expect(onSaved).toHaveBeenCalledTimes(1)
  })

  it.each([
    [
      "tekst krótszy niż 10 znaków po przycięciu",
      "   za mało    ",
      "Opinia musi mieć co najmniej 10 znaków",
    ],
    ["tekst dłuższy niż 2000 znaków", "a".repeat(2001), "Opinia może mieć najwyżej 2000 znaków"],
  ])(
    "%s: pokazuje komunikat przy polu, nie wywołuje akcji i nie zgłasza zapisu (R1)",
    async (_case, text, message) => {
      const { onSaved } = renderEdit()
      const user = userEvent.setup()

      await user.clear(textField())
      await user.paste(text)
      await user.click(screen.getByRole("button", { name: "Zapisz zmiany" }))

      expect(await screen.findByText(message)).toBeInTheDocument()
      expect(updateReviewAction).not.toHaveBeenCalled()
      expect(onSaved).not.toHaveBeenCalled()
    },
  )

  it("po odrzuceniu przez serwer pokazuje czytelny komunikat, zostawia wpisane dane i nie zgłasza zapisu (R14)", async () => {
    updateReviewAction.mockResolvedValue({
      status: "error",
      error: { type: "business", message: "errors.REVIEW_NOT_FOUND" },
    })
    const { onSaved } = renderEdit()
    const user = userEvent.setup()

    await user.click(screen.getByRole("button", { name: "Zapisz zmiany" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Nie masz opinii o tym produkcie")
    expect(textField()).toHaveValue(REVIEW.text)
    expect(onSaved).not.toHaveBeenCalled()
  })

  it("w trakcie zapisu „Anuluj” jest zablokowane, a po zapisie znów działa", async () => {
    let finish: (value: ActionResult<null>) => void = () => {}
    updateReviewAction.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    renderEdit()
    const user = userEvent.setup()

    await user.click(screen.getByRole("button", { name: "Zapisz zmiany" }))

    expect(screen.getByRole("button", { name: "Anuluj" })).toBeDisabled()
    finish({ status: "error", error: { type: "business", message: "errors.REVIEW_NOT_FOUND" } })
    expect(await screen.findByRole("alert")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Anuluj" })).toBeEnabled()
  })

  it("„Anuluj” zgłasza anulowanie i nie wywołuje żadnej akcji (R5)", async () => {
    const { onCancel, onSaved } = renderEdit()
    const user = userEvent.setup()

    await user.click(textField())
    await user.paste(" zmiana")
    await user.click(screen.getByRole("button", { name: "Anuluj" }))

    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onSaved).not.toHaveBeenCalled()
    expect(updateReviewAction).not.toHaveBeenCalled()
    expect(createReviewAction).not.toHaveBeenCalled()
  })
})
