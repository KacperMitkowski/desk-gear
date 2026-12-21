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

import { messagesEn } from "@/i18n/messages"
import { renderWithIntl } from "@/tests/intl"

import { ReviewForm } from "./review-form"

const SLUG = "klawiatura-tkl"
const VALID_TEXT = "Świetna klawiatura, polecam."

beforeEach(() => {
  createReviewAction.mockReset()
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
