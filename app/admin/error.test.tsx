import * as Sentry from "@sentry/nextjs"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { AbstractIntlMessages } from "next-intl"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { messagesEn } from "@/i18n/messages"
import { renderWithIntl } from "@/tests/intl"

import AdminError from "./error"
import AdminLayout from "./layout"

vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }))
vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(async () => ({ user: { id: "u1", role: "ADMIN" } })),
}))
vi.mock("@/features/admin/components/admin-nav", () => ({ AdminNav: () => null }))
vi.mock("next/headers", () => ({ headers: vi.fn(async () => new Headers()) }))
vi.mock("next/navigation", () => ({ redirect: vi.fn(), notFound: vi.fn() }))

function digestError(digest?: string): Error & { digest?: string } {
  return Object.assign(new Error("boom"), digest === undefined ? {} : { digest })
}

describe("AdminError", () => {
  beforeEach(() => {
    vi.mocked(Sentry.captureException).mockClear()
  })

  it("calls unstable_retry once when the retry button is clicked", async () => {
    const retry = vi.fn()
    renderWithIntl(<AdminError error={new Error("boom")} unstable_retry={retry} />)

    await userEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }))

    expect(retry).toHaveBeenCalledTimes(1)
  })

  it("shows the error ID and reports the error with the digest tag when the error has a digest", () => {
    const error = digestError("abc123")

    renderWithIntl(<AdminError error={error} unstable_retry={vi.fn()} />)

    expect(screen.getByText("ID błędu: abc123")).toBeInTheDocument()
    expect(Sentry.captureException).toHaveBeenCalledTimes(1)
    const [sentError, hint] = vi.mocked(Sentry.captureException).mock.calls[0]!
    expect(sentError).toBe(error)
    expect(hint).toMatchObject({ tags: { digest: "abc123" } })
  })

  it("reports the error without the digest tag and shows no error ID when the error has no digest", () => {
    const error = digestError()

    renderWithIntl(<AdminError error={error} unstable_retry={vi.fn()} />)

    expect(screen.queryByText(/ID błędu/)).toBeNull()
    expect(Sentry.captureException).toHaveBeenCalledTimes(1)
    const [sentError, hint] = vi.mocked(Sentry.captureException).mock.calls[0]!
    expect(sentError).toBe(error)
    expect((hint as { tags?: Record<string, unknown> } | undefined)?.tags ?? {}).not.toHaveProperty(
      "digest",
    )
  })

  it("shows Polish texts under the admin layout even when the request language is en", async () => {
    const error = digestError("abc123")
    const layout = await AdminLayout({
      children: <AdminError error={error} unstable_retry={vi.fn()} />,
    })

    renderWithIntl(layout, {
      locale: "en",
      messages: messagesEn as unknown as AbstractIntlMessages,
    })

    expect(screen.getByText("Nie udało się wczytać danych panelu.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Spróbuj ponownie" })).toBeInTheDocument()
    expect(screen.getByText("ID błędu: abc123")).toBeInTheDocument()
  })
})
