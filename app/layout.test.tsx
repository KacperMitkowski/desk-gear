import { describe, expect, it, vi } from "vitest"

// Układ ciągnie czcionkę Google i komponenty chrome'u sklepu (sesja, koszyk, baza); test dotyka tylko metadanych.
vi.mock("next/font/google", () => ({ Manrope: () => ({ variable: "--font-manrope" }) }))
vi.mock("@/components/layout/site-header", () => ({ SiteHeader: () => null }))
vi.mock("@/components/layout/site-footer", () => ({ SiteFooter: () => null }))
vi.mock("@/components/theme/theme-provider", () => ({ ThemeProvider: () => null }))
vi.mock("@/components/ui/sonner", () => ({ Toaster: () => null }))

// Język żądania pochodzi z cookies i nagłówków; test ustawia go sam i podaje tłumacza z prawdziwych komunikatów.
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

describe("generateMetadata głównego layoutu", () => {
  it.each([
    ["pl", "DeskGear — sklep z akcesoriami biurkowymi"],
    ["en", "DeskGear: desk accessories shop"],
  ] as const)("w języku %s zwraca opis tego języka", async (locale, description) => {
    request.locale = locale

    const metadata = await generateMetadata()

    expect(metadata.description).toBe(description)
  })

  it.each(["pl", "en"] as const)("w języku %s zostawia tytuł „DeskGear”", async (locale) => {
    request.locale = locale

    const metadata = await generateMetadata()

    expect(metadata.title).toBe("DeskGear")
  })
})
