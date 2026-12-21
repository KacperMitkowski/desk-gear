import { describe, expect, it } from "vitest"

import { createLocaleTranslator } from "@/i18n/translator"

import { formatVariantAttributes } from "./format-variant-attributes"

const translatePl = createLocaleTranslator("pl")

describe("formatVariantAttributes", () => {
  it("formatuje atrybuty jako 'Etykieta: wartość' rozdzielone ' · ' z polskimi etykietami", () => {
    expect(
      formatVariantAttributes(
        {
          categoryType: "keyboard",
          layout: "TKL",
          switch: "Brown",
          color: "czarny",
        },
        translatePl,
      ),
    ).toBe("Układ: TKL · Przełącznik: Brown · Kolor: czarny")
  })

  it("pomija klucze nieobecne w wariancie (monitor nie ma koloru)", () => {
    const text = formatVariantAttributes(
      {
        categoryType: "monitor",
        diagonal: "27",
        refreshRate: "144Hz",
        panel: "IPS",
      },
      translatePl,
    )

    expect(text).toBe("Przekątna: 27 · Odświeżanie: 144Hz · Matryca: IPS")
    expect(text).not.toContain("Kolor")
  })

  it("pokazuje wartości logiczne jako Tak/Nie", () => {
    expect(
      formatVariantAttributes(
        { categoryType: "chair", color: "czarny", armrests: true },
        translatePl,
      ),
    ).toBe("Kolor: czarny · Podłokietniki: Tak")
    expect(formatVariantAttributes({ categoryType: "chair", armrests: false }, translatePl)).toBe(
      "Podłokietniki: Nie",
    )
  })

  it("z podaną funkcją tłumaczącą bierze z niej etykiety i Tak/Nie, a klucz bez tekstu zostaje pod własną nazwą", () => {
    const texts: Record<string, string> = {
      "cart.attributes.labels.layout": "Layout",
      "cart.attributes.labels.armrests": "Armrests",
      "cart.attributes.yes": "Yes",
    }
    const translate = (key: string) => texts[key] ?? key

    expect(
      formatVariantAttributes(
        { categoryType: "chair", layout: "TKL", armrests: true, unknownKey: "x" },
        translate,
      ),
    ).toBe("Layout: TKL · Armrests: Yes · unknownKey: x")
  })
})
