import { screen } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"

import { Toaster } from "@/components/ui/sonner"
import { messagesEn } from "@/i18n/messages"
import { renderWithIntl } from "@/tests/intl"

// Sonner sprawdza matchMedia przy montowaniu; jsdom go nie ma.
beforeEach(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
})

describe("Toaster", () => {
  it("pod providerem pl nazywa obszar powiadomień „Powiadomienia” (komunikat PL)", () => {
    renderWithIntl(<Toaster />)

    expect(screen.getByRole("region", { name: /^Powiadomienia\b/ })).toBeTruthy()
  })

  it("pod providerem en nazywa obszar powiadomień „Notifications” (komunikat EN)", () => {
    renderWithIntl(<Toaster />, { locale: "en", messages: messagesEn })

    expect(screen.getByRole("region", { name: /^Notifications\b/ })).toBeTruthy()
  })
})
