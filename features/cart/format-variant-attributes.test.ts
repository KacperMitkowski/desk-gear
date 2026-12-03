import { describe, expect, it } from "vitest"

import { formatVariantAttributes } from "./format-variant-attributes"

describe("formatVariantAttributes", () => {
  it("formatuje atrybuty jako 'Etykieta: wartość' rozdzielone ' · ' z polskimi etykietami", () => {
    expect(
      formatVariantAttributes({
        categoryType: "keyboard",
        layout: "TKL",
        switch: "Brown",
        color: "czarny",
      }),
    ).toBe("Układ: TKL · Przełącznik: Brown · Kolor: czarny")
  })

  it("pomija klucze nieobecne w wariancie (monitor nie ma koloru)", () => {
    const text = formatVariantAttributes({
      categoryType: "monitor",
      diagonal: "27",
      refreshRate: "144Hz",
      panel: "IPS",
    })

    expect(text).toBe("Przekątna: 27 · Odświeżanie: 144Hz · Matryca: IPS")
    expect(text).not.toContain("Kolor")
  })

  it("pokazuje wartości logiczne jako Tak/Nie", () => {
    expect(
      formatVariantAttributes({ categoryType: "chair", color: "czarny", armrests: true }),
    ).toBe("Kolor: czarny · Podłokietniki: Tak")
    expect(formatVariantAttributes({ categoryType: "chair", armrests: false })).toBe(
      "Podłokietniki: Nie",
    )
  })
})
