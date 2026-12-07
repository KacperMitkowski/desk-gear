import { describe, expect, it } from "vitest"

import errors from "@/i18n/pl/common/errors.json"

import { placeOrderSchema } from "./schemas"

const valid = {
  email: "jan@example.com",
  shippingAddress: {
    fullName: "Jan Kowalski",
    line1: "Marszałkowska 10/5",
    line2: "klatka B",
    city: "Warszawa",
    postalCode: "00-950",
  },
}

const withAddress = (override: Record<string, unknown>) => ({
  ...valid,
  shippingAddress: { ...valid.shippingAddress, ...override },
})

const issuePaths = (input: unknown) =>
  placeOrderSchema.safeParse(input).error?.issues.map((issue) => issue.path.join(".")) ?? []

describe("placeOrderSchema", () => {
  it("akceptuje poprawne dane i zwraca je bez zmian", () => {
    const result = placeOrderSchema.safeParse(valid)
    expect(result.success).toBe(true)
    expect(result.data).toEqual(valid)
  })

  it("obcina spacje z początku i końca każdego pola tekstowego", () => {
    const result = placeOrderSchema.safeParse({
      email: "  jan@example.com ",
      shippingAddress: {
        fullName: "  Jan Kowalski ",
        line1: " Marszałkowska 10/5  ",
        line2: " klatka B ",
        city: "  Warszawa ",
        postalCode: " 00-950 ",
      },
    })
    expect(result.data).toEqual(valid)
  })

  it("odrzuca niepoprawny email na ścieżce email", () => {
    expect(issuePaths({ ...valid, email: "jan@" })).toEqual(["email"])
  })

  it.each([
    ["fullName", "J", "J".repeat(101)],
    ["line1", "ul", "u".repeat(201)],
    ["city", "W", "W".repeat(101)],
  ])("odrzuca %s krótsze i dłuższe niż dozwolone", (field, tooShort, tooLong) => {
    expect(issuePaths(withAddress({ [field]: tooShort }))).toEqual([`shippingAddress.${field}`])
    expect(issuePaths(withAddress({ [field]: tooLong }))).toEqual([`shippingAddress.${field}`])
  })

  it.each([
    ["fullName", "Jo", "J".repeat(100)],
    ["line1", "ul.", "u".repeat(200)],
    ["city", "Łć", "W".repeat(100)],
  ])("akceptuje %s o skrajnej dozwolonej długości", (field, shortest, longest) => {
    expect(placeOrderSchema.safeParse(withAddress({ [field]: shortest })).success).toBe(true)
    expect(placeOrderSchema.safeParse(withAddress({ [field]: longest })).success).toBe(true)
  })

  it("odrzuca pole złożone z samych spacji jako za krótkie", () => {
    expect(issuePaths(withAddress({ city: "   " }))).toEqual(["shippingAddress.city"])
  })

  it("odrzuca line2 dłuższe niż 200 znaków", () => {
    expect(issuePaths(withAddress({ line2: "a".repeat(201) }))).toEqual(["shippingAddress.line2"])
    expect(placeOrderSchema.safeParse(withAddress({ line2: "a".repeat(200) })).success).toBe(true)
  })

  it.each([
    ["brakujące", undefined],
    ["puste", ""],
    ["złożone ze spacji", "   "],
  ])("traktuje %s line2 jako nieobecne", (_label, line2) => {
    const result = placeOrderSchema.safeParse(withAddress({ line2 }))
    expect(result.success).toBe(true)
    expect(result.data?.shippingAddress.line2).toBeUndefined()
  })

  it("akceptuje kod pocztowy 00-950", () => {
    expect(placeOrderSchema.safeParse(withAddress({ postalCode: "00-950" })).success).toBe(true)
  })

  it("akceptuje kod pocztowy 00950 bez myślnika i zapisuje go jako 00-950", () => {
    const result = placeOrderSchema.safeParse(withAddress({ postalCode: " 00950 " }))
    expect(result.data?.shippingAddress.postalCode).toBe("00-950")
  })

  it.each(["0950", "009500", "0-950", "00-95a", " 00-9500"])(
    "odrzuca kod pocztowy %j z komunikatem o formacie na ścieżce postalCode",
    (postalCode) => {
      const result = placeOrderSchema.safeParse(withAddress({ postalCode }))
      const issues = result.error?.issues ?? []
      expect(issues.map((issue) => issue.path.join("."))).toEqual(["shippingAddress.postalCode"])
      const { code } = JSON.parse(issues[0]?.message ?? "{}") as { code: keyof typeof errors }
      expect(errors[code]).toBe("Podaj kod pocztowy w formacie 00-000")
    },
  )
})
