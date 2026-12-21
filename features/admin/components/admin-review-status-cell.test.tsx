import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { AdminReviewStatusCell } from "./admin-review-status-cell"

describe("AdminReviewStatusCell", () => {
  it("pokazuje widoczną opinię jako „Widoczna”, bez daty ukrycia (R5.1)", () => {
    render(<AdminReviewStatusCell hiddenAt={null} />)

    expect(screen.getByText("Widoczna")).toBeInTheDocument()
    expect(screen.queryByText("Ukryta")).not.toBeInTheDocument()
    expect(screen.queryByText(/^od /)).not.toBeInTheDocument()
  })

  it("pokazuje ukrytą opinię jako „Ukryta” z datą i godziną ukrycia w czasie Europe/Warsaw pod spodem (R5.2)", () => {
    render(<AdminReviewStatusCell hiddenAt={new Date("2026-03-05T22:30:00Z")} />)

    expect(screen.getByText("Ukryta")).toBeInTheDocument()
    expect(screen.getByText("od 05.03.2026, 23:30")).toBeInTheDocument()
    expect(screen.queryByText("Widoczna")).not.toBeInTheDocument()
  })
})
