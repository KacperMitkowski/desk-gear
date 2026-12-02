import { describe, expect, it } from "vitest"
import { z } from "zod"

import {
  confirmPasswordMatches,
  confirmPasswordMismatchIssue,
  passwordSchema,
  registerSchema,
  resetPasswordSchema,
} from "./schemas"

describe("passwordSchema", () => {
  it("akceptuje hasło spełniające wszystkie cztery reguły", () => {
    expect(passwordSchema.safeParse("Abcdefghij12").success).toBe(true)
  })

  it.each([
    ["krótsze niż 12 znaków", "Abcdefgh12"],
    ["bez małej litery", "ABCDEFGHIJ12"],
    ["bez wielkiej litery", "abcdefghij12"],
    ["bez cyfry", "Abcdefghijkl"],
  ])("odrzuca hasło %s", (_label, password) => {
    expect(passwordSchema.safeParse(password).success).toBe(false)
  })
})

describe("reguła zgodności potwierdzenia hasła", () => {
  const schema = z
    .object({ password: z.string(), confirmPassword: z.string() })
    .refine(confirmPasswordMatches, confirmPasswordMismatchIssue)

  it("zgłasza niezgodność na ścieżce confirmPassword", () => {
    const result = schema.safeParse({ password: "Abcdefghij12", confirmPassword: "Abcdefghij13" })
    expect(result.success).toBe(false)
    expect(result.error?.issues.map((issue) => issue.path)).toEqual([["confirmPassword"]])
  })

  it("przepuszcza identyczne hasła", () => {
    expect(
      schema.safeParse({ password: "Abcdefghij12", confirmPassword: "Abcdefghij12" }).success,
    ).toBe(true)
  })
})

describe("registerSchema", () => {
  const valid = {
    email: "jan@example.com",
    password: "Abcdefghij12",
    confirmPassword: "Abcdefghij12",
    acceptTerms: true,
  }

  it("akceptuje poprawne dane rejestracji", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true)
  })

  it("odrzuca zbyt krótkie hasło na polu password", () => {
    const result = registerSchema.safeParse({
      ...valid,
      password: "Abc12",
      confirmPassword: "Abc12",
    })
    expect(result.error?.issues.map((issue) => [issue.path, issue.code])).toEqual([
      [["password"], "too_small"],
    ])
  })

  it("odrzuca hasło bez wielkiej litery kodem invalid_format", () => {
    const result = registerSchema.safeParse({
      ...valid,
      password: "abcdefghij12",
      confirmPassword: "abcdefghij12",
    })
    expect(result.error?.issues.map((issue) => [issue.path, issue.code])).toEqual([
      [["password"], "invalid_format"],
    ])
  })

  it("odrzuca niezgodne potwierdzenie na polu confirmPassword", () => {
    const result = registerSchema.safeParse({ ...valid, confirmPassword: "Abcdefghij13" })
    expect(result.error?.issues.map((issue) => [issue.path, issue.code])).toEqual([
      [["confirmPassword"], "custom"],
    ])
  })
})

describe("resetPasswordSchema", () => {
  const valid = {
    token: "ERERERERERERERERERERERERERERERERERERERERERE",
    password: "Abcdefghij12",
    confirmPassword: "Abcdefghij12",
  }

  it("akceptuje niepusty token i hasło spełniające reguły z potwierdzeniem", () => {
    expect(resetPasswordSchema.safeParse(valid).success).toBe(true)
  })

  it.each([
    ["pusty token na polu token", { token: "" }, [["token"], "too_small"]],
    [
      "hasło łamiące reguły na polu password",
      { password: "abcdefghij12", confirmPassword: "abcdefghij12" },
      [["password"], "invalid_format"],
    ],
    [
      "niezgodne potwierdzenie na polu confirmPassword",
      { confirmPassword: "Abcdefghij13" },
      [["confirmPassword"], "custom"],
    ],
  ])("odrzuca %s", (_label, override, expected) => {
    const result = resetPasswordSchema.safeParse({ ...valid, ...override })
    expect(result.error?.issues.map((issue) => [issue.path, issue.code])).toEqual([expected])
  })
})
