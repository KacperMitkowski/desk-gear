import { screen } from "@testing-library/react"
import type { AbstractIntlMessages } from "next-intl"
import { describe, expect, it } from "vitest"

import { messagesEn } from "@/i18n/messages"
import { renderWithIntl } from "@/tests/intl"

import { OAuthButtons } from "./oauth-buttons"

const messagesForEn = messagesEn as unknown as AbstractIntlMessages

describe("OAuthButtons", () => {
  it.each([
    ["pl", "Zaloguj się przez Google", "Zaloguj się przez Facebook", undefined],
    ["en", "Sign in with Google", "Sign in with Facebook", messagesForEn],
  ] as const)(
    "w „%s” przyciski mają nazwy dostępności „%s” i „%s” z plików tłumaczeń",
    (locale, google, facebook, messages) => {
      renderWithIntl(<OAuthButtons />, { locale, messages })

      expect(screen.getByRole("link", { name: google })).toHaveAttribute("href", "/auth/google")
      expect(screen.getByRole("link", { name: facebook })).toHaveAttribute("href", "/auth/facebook")
    },
  )
})
