import { createTranslator } from "next-intl"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { t } from "./translate"

describe("t (i18n helper)", () => {
  it("podstawia wartości z params w miejsce placeholderów {param}", () => {
    expect(t("errors.too_small.string", { minimum: 8 })).toBe("Wymagane co najmniej 8 znaków")
  })

  it("zwraca gotowe tłumaczenie, gdy nie podano params", () => {
    expect(t("errors.invalid_email")).toBe("Nieprawidłowy adres email")
  })

  it("gdy brak tłumaczenia dla klucza, zwraca sam klucz (fallback)", () => {
    expect(t("nonexistent.key")).toBe("nonexistent.key")
  })

  it("rozwiązuje zagnieżdżony klucz i podstawia params", () => {
    expect(t("errors.too_big.string", { maximum: 20 })).toBe("Dozwolone najwyżej 20 znaków")
  })

  it("znajduje klucz scalony z innego pliku tłumaczeń (nav.json)", () => {
    expect(t("nav.dashboard")).toBe("Panel")
  })

  it("pozostawia nietknięty placeholder, dla którego brakuje wartości w params", () => {
    expect(t("errors.too_small.string")).toBe("Wymagane co najmniej {minimum} znaków")
  })

  it("zwraca sam klucz, gdy wskazuje on na obiekt, a nie na pojedynczy tekst", () => {
    expect(t("errors.too_small")).toBe("errors.too_small")
  })
})

type TranslatorConfig = Pick<
  Parameters<typeof createTranslator>[0],
  "locale" | "messages" | "getMessageFallback" | "onError"
>
type RequestConfigFn = (args: {
  requestLocale: Promise<string | undefined>
}) => Promise<TranslatorConfig>

// Konfiguracja żądania next-intl (i18n/request.ts): język z ciasteczka/nagłówka, EN nałożone na PL (R9, R10, D9).
describe("konfiguracja żądania next-intl", () => {
  const cookieGet = vi.fn()
  const cookieSet = vi.fn()
  const headerGet = vi.fn()

  async function loadConfig(plMessages: object, enMessages: object, requestLocale?: string) {
    vi.resetModules()
    vi.doMock("next/headers", () => ({
      cookies: async () => ({ get: cookieGet, set: cookieSet }),
      headers: async () => ({ get: headerGet }),
    }))
    // W vitest nie ma warunku react-server, więc prawdziwe `getRequestConfig` odmawia pracy; w next-intl to tożsamość.
    vi.doMock("next-intl/server", () => ({ getRequestConfig: (config: unknown) => config }))
    vi.doMock("./messages", () => ({ messages: plMessages, messagesEn: enMessages }))
    const { default: requestConfig } = await import("./request")
    return (requestConfig as unknown as RequestConfigFn)({
      requestLocale: Promise.resolve(requestLocale),
    })
  }

  function translatorOf(config: Awaited<ReturnType<typeof loadConfig>>) {
    return createTranslator({
      locale: config.locale,
      messages: config.messages,
      getMessageFallback: config.getMessageFallback,
      onError: config.onError,
    })
  }

  let warn: ReturnType<typeof vi.spyOn>
  let error: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    cookieGet.mockReset()
    cookieSet.mockReset()
    headerGet.mockReset()
    warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    error = vi.spyOn(console, "error").mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.doUnmock("next/headers")
    vi.doUnmock("./messages")
    vi.doUnmock("next-intl/server")
  })

  it("w en dla klucza nieobecnego w EN zwraca jego tekst PL i ostrzega w konsoli z nazwą klucza", async () => {
    cookieGet.mockReturnValue({ value: "en" })
    const config = await loadConfig(
      { cart: { title: "Koszyk", empty: "Koszyk jest pusty" } },
      { cart: { title: "Cart" } },
    )

    const t = translatorOf(config)

    expect(config.locale).toBe("en")
    expect(t("cart.title")).toBe("Cart")
    expect(t("cart.empty")).toBe("Koszyk jest pusty")
    const warned = warn.mock.calls.map((call: unknown[]) => call.join(" ")).join("\n")
    expect(warned).toContain("cart.empty")
    expect(warned).not.toContain("cart.title")
  })

  it("klucz nieobecny w PL i EN zwraca sam klucz bez błędu w konsoli", async () => {
    cookieGet.mockReturnValue({ value: "en" })
    const config = await loadConfig({ cart: { title: "Koszyk" } }, { cart: { title: "Cart" } })

    expect(translatorOf(config)("nonexistent.key")).toBe("nonexistent.key")
    expect(error).not.toHaveBeenCalled()
  })

  it("w pl nie ostrzega i zwraca komunikaty PL", async () => {
    cookieGet.mockReturnValue({ value: "pl" })
    const config = await loadConfig({ cart: { title: "Koszyk" } }, {})

    expect(config.locale).toBe("pl")
    expect(translatorOf(config)("cart.title")).toBe("Koszyk")
    expect(warn).not.toHaveBeenCalled()
  })

  it("bez ciasteczka bierze język z Accept-Language i niczego nie zapisuje w ciasteczkach", async () => {
    cookieGet.mockReturnValue(undefined)
    headerGet.mockImplementation((name: string) =>
      name.toLowerCase() === "accept-language" ? "en-US,en;q=0.9,pl;q=0.5" : null,
    )

    const config = await loadConfig({ cart: { title: "Koszyk" } }, { cart: { title: "Cart" } })

    expect(config.locale).toBe("en")
    expect(translatorOf(config)("cart.title")).toBe("Cart")
    expect(cookieSet).not.toHaveBeenCalled()
  })

  it("język z requestLocale ma pierwszeństwo przed ciasteczkiem (panel admina zostaje po polsku)", async () => {
    cookieGet.mockReturnValue({ value: "en" })
    const config = await loadConfig(
      { cart: { title: "Koszyk" } },
      { cart: { title: "Cart" } },
      "pl",
    )

    expect(config.locale).toBe("pl")
    expect(translatorOf(config)("cart.title")).toBe("Koszyk")
  })

  it("requestLocale spoza obsługiwanych języków jest pomijany i język bierze się z ciasteczka", async () => {
    cookieGet.mockReturnValue({ value: "en" })
    const config = await loadConfig(
      { cart: { title: "Koszyk" } },
      { cart: { title: "Cart" } },
      "de",
    )

    expect(config.locale).toBe("en")
  })
})
