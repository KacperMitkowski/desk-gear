import { screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { messagesEn } from "@/i18n/messages"
import { renderWithIntl } from "@/tests/intl"

import type { ReviewListItem } from "../repositories/review.repository"
import { ReviewItem } from "./review-item"

// 2026-03-05 23:30 UTC to już 6 marca w Europe/Warsaw (formatDate liczy w czasie sklepu).
const REVIEW: ReviewListItem = {
  id: "r-1",
  rating: 4,
  text: "Świetna klawiatura, klawisze cichutkie.",
  createdAt: new Date("2026-03-05T23:30:00Z"),
}

describe("ReviewItem", () => {
  it("po polsku pokazuje ocenę, datę, tekst i „Zweryfikowany zakup”", () => {
    const { container } = renderWithIntl(<ReviewItem review={REVIEW} />)

    expect(screen.getByRole("img", { name: "Ocena: 4 z 5" })).toBeInTheDocument()
    expect(screen.getByText("06.03.2026")).toBeInTheDocument()
    expect(container).toHaveTextContent("Świetna klawiatura, klawisze cichutkie.")
    expect(screen.getByText("Zweryfikowany zakup")).toBeInTheDocument()
  })

  it("po angielsku pokazuje ocenę, datę w formacie EN i „Verified purchase”", () => {
    renderWithIntl(<ReviewItem review={REVIEW} />, { locale: "en", messages: messagesEn })

    expect(screen.getByRole("img", { name: "Rating: 4 out of 5" })).toBeInTheDocument()
    expect(screen.getByText("06/03/2026")).toBeInTheDocument()
    expect(screen.getByText("Verified purchase")).toBeInTheDocument()
  })

  it("pokazuje tekst dokładnie tak, jak go zapisano, bez zmian, obcięć i interpretacji znaczników", () => {
    const text = "  Dobra mysz & <b>tania</b>.\nPolecam!  "
    const { container } = renderWithIntl(<ReviewItem review={{ ...REVIEW, text }} />)

    expect(container.textContent).toContain(text)
    expect(container.querySelector("b")).toBeNull()
  })
})
