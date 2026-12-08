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

const invoiceBase = {
  ...valid,
  invoiceRequired: true,
  companyName: "Acme Sp. z o.o.",
  vatId: "1234563218",
  billingSameAsShipping: true,
}

const ownAddress = {
  line1: "Długa 7",
  line2: "lok. 3",
  city: "Gdańsk",
  postalCode: "80-001",
}

describe("placeOrderSchema: faktura", () => {
  it("bez pól faktury i z wyłączoną fakturą zwraca tylko email i adres dostawy, także gdy pola faktury są niepoprawne", () => {
    expect(placeOrderSchema.safeParse(valid).data).toEqual(valid)
    const off = placeOrderSchema.safeParse({
      ...valid,
      invoiceRequired: false,
      companyName: "A",
      vatId: "nie-nip",
      billingSameAsShipping: false,
      billingAddress: { line1: "", city: "", postalCode: "x" },
    })
    expect(off.success).toBe(true)
    expect(off.data).toEqual(valid)
  })

  it("obcina nazwę firmy i sprawdza długość 2-200 znaków", () => {
    expect(
      placeOrderSchema.safeParse({ ...invoiceBase, companyName: "  Acme  " }).data,
    ).toMatchObject({
      billingAddress: { fullName: "Acme" },
    })
    expect(placeOrderSchema.safeParse({ ...invoiceBase, companyName: "Ab" }).success).toBe(true)
    expect(
      placeOrderSchema.safeParse({ ...invoiceBase, companyName: "A".repeat(200) }).success,
    ).toBe(true)
    for (const companyName of ["A", "   ", "A".repeat(201)]) {
      const result = placeOrderSchema.safeParse({ ...invoiceBase, companyName })
      expect(result.error?.issues.map((issue) => issue.path.join("."))).toEqual(["companyName"])
    }
    const codes = (companyName: string) =>
      placeOrderSchema
        .safeParse({ ...invoiceBase, companyName })
        .error?.issues.map((issue) => issue.code)
    expect(codes("A")).toEqual(["too_small"])
    expect(codes("A".repeat(201))).toEqual(["too_big"])
  })

  it.each([
    [" pl 123-456-32-18 ", "1234563218"],
    ["PL1234563218", "1234563218"],
    ["Pl 123 456 32 18", "1234563218"],
    ["123-456-32-18", "1234563218"],
    ["1234563218", "1234563218"],
  ])("normalizuje NIP %j do %j", (vatId, expected) => {
    expect(placeOrderSchema.safeParse({ ...invoiceBase, vatId }).data).toMatchObject({
      invoiceRequired: true,
      vatId: expected,
    })
  })

  describe("NIP", () => {
    const nipIssue = (vatId: string) => {
      const issues = placeOrderSchema.safeParse({ ...invoiceBase, vatId }).error?.issues ?? []
      const paths = issues.map((issue) => issue.path.join("."))
      const { code } = JSON.parse(issues[0]?.message ?? "{}") as { code?: string }
      return { paths, code }
    }
    const message = (vatId: string) => {
      const { code } = nipIssue(vatId)
      return code === "invalid_type"
        ? errors.invalid_type.string
        : errors[code as "INVALID_NIP" | "INVALID_NIP_LENGTH"]
    }

    it.each(["1234563218", "5260250995", "PL 526-025-09-95"])(
      "akceptuje NIP %j z poprawną sumą kontrolną",
      (vatId) => {
        expect(placeOrderSchema.safeParse({ ...invoiceBase, vatId }).success).toBe(true)
      },
    )

    it.each([
      ["1234563219", "zła suma kontrolna"],
      ["1234567890", "suma kontrolna mod 11 równa 10"],
    ])("odrzuca NIP %j (%s) komunikatem „Nieprawidłowy NIP” na ścieżce vatId", (vatId) => {
      expect(nipIssue(vatId).paths).toEqual(["vatId"])
      expect(message(vatId)).toBe("Nieprawidłowy NIP")
    })

    it.each([
      "123456321",
      "12345632189",
      "12345632a8",
      "ABC1234563218",
      "1234563218 x",
      "1.234563218",
    ])(
      "odrzuca NIP %j o złej długości lub z obcymi znakami komunikatem „NIP musi mieć 10 cyfr”",
      (vatId) => {
        expect(nipIssue(vatId).paths).toEqual(["vatId"])
        expect(message(vatId)).toBe("NIP musi mieć 10 cyfr")
      },
    )

    it.each(["", "   ", " - "])(
      "odrzuca pusty NIP %j komunikatem „To pole jest wymagane”",
      (vatId) => {
        expect(nipIssue(vatId).paths).toEqual(["vatId"])
        expect(message(vatId)).toBe("To pole jest wymagane")
      },
    )

    it("przy wyłączonej fakturze nie waliduje NIP", () => {
      expect(
        placeOrderSchema.safeParse({ ...valid, invoiceRequired: false, vatId: "1234563219" })
          .success,
      ).toBe(true)
    })
  })

  it("przy „taki sam” kopiuje adres dostawy z nazwą firmy jako fullName, a pola adresu faktury zostawia niewalidowane", () => {
    const result = placeOrderSchema.safeParse({
      ...invoiceBase,
      billingAddress: { line1: "", city: "", postalCode: "x" },
    })
    expect(result.data).toEqual({
      ...valid,
      invoiceRequired: true,
      vatId: "1234563218",
      billingAddress: {
        fullName: "Acme Sp. z o.o.",
        line1: "Marszałkowska 10/5",
        line2: "klatka B",
        city: "Warszawa",
        postalCode: "00-950",
      },
    })
  })

  it("przy „taki sam” bez line2 w adresie dostawy kopia nie ma line2", () => {
    const shippingWithoutLine2 = { ...valid.shippingAddress, line2: undefined }
    const result = placeOrderSchema.safeParse({
      ...invoiceBase,
      shippingAddress: shippingWithoutLine2,
    })
    expect(result.data).toMatchObject({
      billingAddress: {
        fullName: "Acme Sp. z o.o.",
        line1: "Marszałkowska 10/5",
        city: "Warszawa",
        postalCode: "00-950",
      },
    })
    expect(result.data).not.toHaveProperty("billingAddress.line2")
  })

  it("bez „taki sam” bierze osobny adres faktury z nazwą firmy jako fullName", () => {
    const result = placeOrderSchema.safeParse({
      ...invoiceBase,
      billingSameAsShipping: false,
      billingAddress: { ...ownAddress, postalCode: " 80001 " },
    })
    expect(result.data).toEqual({
      ...valid,
      invoiceRequired: true,
      vatId: "1234563218",
      billingAddress: { fullName: "Acme Sp. z o.o.", ...ownAddress, postalCode: "80-001" },
    })
  })

  it("bez „taki sam” waliduje pola adresu faktury regułami adresu dostawy na ścieżkach billingAddress.*", () => {
    const paths = (billingAddress: Record<string, unknown>) =>
      issuePaths({ ...invoiceBase, billingSameAsShipping: false, billingAddress })
    expect(paths({ ...ownAddress, line1: "ul" })).toEqual(["billingAddress.line1"])
    expect(paths({ ...ownAddress, line2: "a".repeat(201) })).toEqual(["billingAddress.line2"])
    expect(paths({ ...ownAddress, city: "W" })).toEqual(["billingAddress.city"])
    expect(paths({ ...ownAddress, postalCode: "8001" })).toEqual(["billingAddress.postalCode"])
    expect(paths({ ...ownAddress, line2: "" })).toEqual([])
  })
})
