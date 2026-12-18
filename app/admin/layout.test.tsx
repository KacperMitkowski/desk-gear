import { describe, expect, it, vi } from "vitest"

// Układ ciągnie sesję, nagłówki i nawigację panelu (baza, przekierowania); test dotyka tylko metadanych.
vi.mock("next/headers", () => ({ headers: async () => new Headers() }))
vi.mock("next/navigation", () => ({ notFound: vi.fn(), redirect: vi.fn() }))
vi.mock("@/lib/auth/auth", () => ({ auth: vi.fn() }))
vi.mock("@/features/admin/components/admin-nav", () => ({ AdminNav: () => null }))

// Język żądania pochodzi z cookies i nagłówków; test ustawia go sam i podaje tłumacza z prawdziwych komunikatów,
// więc opis w języku żądania wyszedłby po angielsku, gdyby layout panelu czytał go z `getTranslations()`.
const request = vi.hoisted(() => ({ locale: "pl" as "pl" | "en" }))
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl")
  const { messages, messagesEn } = await import("@/i18n/messages")
  return {
    getLocale: async () => request.locale,
    getTranslations: async (namespace?: string) =>
      createTranslator({
        locale: request.locale,
        messages: (request.locale === "pl" ? messages : messagesEn) as never,
        namespace: namespace as never,
      }),
  }
})

import { generateMetadata } from "./layout"

describe("generateMetadata layoutu panelu admina", () => {
  it.each(["pl", "en"] as const)("w języku żądania %s zwraca polski opis", async (locale) => {
    request.locale = locale

    const metadata = await generateMetadata()

    expect(metadata.description).toBe("DeskGear — sklep z akcesoriami biurkowymi")
  })
})
