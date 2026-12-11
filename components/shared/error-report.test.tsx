import * as Sentry from "@sentry/nextjs"
import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ErrorReport } from "./error-report"

vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }))

function digestError(digest?: string): Error & { digest?: string } {
  return Object.assign(new Error("boom"), digest === undefined ? {} : { digest })
}

describe("ErrorReport", () => {
  beforeEach(() => {
    vi.mocked(Sentry.captureException).mockClear()
  })

  it("zgłasza błąd z digestem do Sentry z tagiem digest i bez użytkownika", () => {
    const error = digestError("abc123")

    render(<ErrorReport error={error} />)

    expect(Sentry.captureException).toHaveBeenCalledTimes(1)
    const [sentError, hint] = vi.mocked(Sentry.captureException).mock.calls[0]!
    expect(sentError).toBe(error)
    expect(hint).toMatchObject({ tags: { digest: "abc123" } })
    expect(hint).not.toHaveProperty("user")
  })

  it("pokazuje linię z ID błędu, gdy błąd ma digest", () => {
    render(<ErrorReport error={digestError("abc123")} />)

    expect(screen.getByText("ID błędu: abc123")).toBeInTheDocument()
  })

  it("zgłasza błąd bez digestu bez tagu digest i nie pokazuje linii z ID", () => {
    const error = digestError()

    render(<ErrorReport error={error} />)

    expect(Sentry.captureException).toHaveBeenCalledTimes(1)
    const [sentError, hint] = vi.mocked(Sentry.captureException).mock.calls[0]!
    expect(sentError).toBe(error)
    expect((hint as { tags?: Record<string, unknown> } | undefined)?.tags ?? {}).not.toHaveProperty(
      "digest",
    )
    expect(screen.queryByText(/ID błędu/)).toBeNull()
  })

  it("nie zgłasza tego samego błędu drugi raz przy ponownym renderze", () => {
    const error = digestError("abc123")

    const { rerender } = render(<ErrorReport error={error} />)
    rerender(<ErrorReport error={error} />)

    expect(Sentry.captureException).toHaveBeenCalledTimes(1)
  })
})
