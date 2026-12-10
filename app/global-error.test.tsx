import * as Sentry from "@sentry/nextjs"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import GlobalError from "./global-error"

vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }))
vi.mock("./globals.css", () => ({}))

function digestError(digest?: string): Error & { digest?: string } {
  return Object.assign(new Error("boom"), digest === undefined ? {} : { digest })
}

describe("GlobalError", () => {
  beforeEach(() => {
    vi.mocked(Sentry.captureException).mockClear()
  })

  it("pokazuje komunikat i linię z ID błędu, gdy błąd ma digest", () => {
    render(<GlobalError error={digestError("abc123")} unstable_retry={vi.fn()} />)

    expect(screen.getByText("Coś poszło nie tak. Spróbuj ponownie.")).toBeInTheDocument()
    expect(screen.getByText("ID błędu: abc123")).toBeInTheDocument()
  })

  it("zgłasza błąd bez digestu bez tagu digest i nie pokazuje linii z ID", () => {
    const error = digestError()

    render(<GlobalError error={error} unstable_retry={vi.fn()} />)

    expect(Sentry.captureException).toHaveBeenCalledTimes(1)
    const [sentError, hint] = vi.mocked(Sentry.captureException).mock.calls[0]!
    expect(sentError).toBe(error)
    expect((hint as { tags?: Record<string, unknown> } | undefined)?.tags ?? {}).not.toHaveProperty(
      "digest",
    )
    expect(screen.queryByText(/ID błędu/)).toBeNull()
  })

  it("wywołuje unstable_retry raz po kliknięciu „Spróbuj ponownie”", async () => {
    const retry = vi.fn()
    render(<GlobalError error={digestError("abc123")} unstable_retry={retry} />)

    await userEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }))

    expect(retry).toHaveBeenCalledTimes(1)
  })

  it("zgłasza błąd z digestem do Sentry z tagiem digest", () => {
    const error = digestError("abc123")

    render(<GlobalError error={error} unstable_retry={vi.fn()} />)

    expect(Sentry.captureException).toHaveBeenCalledTimes(1)
    const [sentError, hint] = vi.mocked(Sentry.captureException).mock.calls[0]!
    expect(sentError).toBe(error)
    expect(hint).toMatchObject({ tags: { digest: "abc123" } })
  })
})
