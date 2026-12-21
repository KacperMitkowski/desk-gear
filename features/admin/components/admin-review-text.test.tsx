import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { renderWithIntl } from "@/tests/intl"

import { AdminReviewText } from "./admin-review-text"

const LONG_TEXT = "Bardzo długa opinia o produkcie, która nie mieści się w trzech liniach tabeli."

describe("AdminReviewText", () => {
  it("pokazuje tekst przycięty do 3 linii z przyciskiem „Pokaż całość” (R7)", () => {
    renderWithIntl(<AdminReviewText text={LONG_TEXT} />)

    expect(screen.getByText(LONG_TEXT)).toHaveClass("line-clamp-3")
    expect(screen.getByRole("button", { name: "Pokaż całość" })).toHaveAttribute(
      "aria-expanded",
      "false",
    )
  })

  it("po kliknięciu „Pokaż całość” pokazuje cały tekst w miejscu, bez przycięcia (R7)", async () => {
    const user = userEvent.setup()
    renderWithIntl(<AdminReviewText text={LONG_TEXT} />)

    await user.click(screen.getByRole("button", { name: "Pokaż całość" }))

    expect(screen.getByText(LONG_TEXT)).not.toHaveClass("line-clamp-3")
    expect(screen.queryByRole("button", { name: "Pokaż całość" })).not.toBeInTheDocument()
  })
})
