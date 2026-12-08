import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import AdminError from "./error"

describe("AdminError", () => {
  it("calls unstable_retry once when the retry button is clicked", async () => {
    const retry = vi.fn()
    render(<AdminError error={new Error("boom")} unstable_retry={retry} />)

    await userEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }))

    expect(retry).toHaveBeenCalledTimes(1)
  })
})
