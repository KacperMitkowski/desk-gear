import { describe, expect, it } from "vitest"

import { createLocaleTranslator } from "@/i18n/translator"

import { AppError, AppErrors } from "./app-error"

const t = createLocaleTranslator("pl")

describe("AppError", () => {
  it("ustawia code, domyślne params i brak field", () => {
    const err = new AppError("UNAUTHORIZED")
    expect(err).toBeInstanceOf(Error)
    expect(err.code).toBe("UNAUTHORIZED")
    expect(err.params).toEqual({})
    expect(err.field).toBeUndefined()
    expect(err.message).toBe("UNAUTHORIZED")
    expect(err.name).toBe("AppError")
  })

  it("przyjmuje params i field", () => {
    const err = new AppError("INSUFFICIENT_STOCK", { available: 2 }, "quantity")
    expect(err.params).toEqual({ available: 2 })
    expect(err.field).toBe("quantity")
  })
})

describe("AppErrors", () => {
  it("emailExists ustawia code, params i field", () => {
    const err = AppErrors.emailExists("x@y.z")
    expect(err).toBeInstanceOf(AppError)
    expect(err.code).toBe("EMAIL_ALREADY_EXISTS")
    expect(err.params).toEqual({ email: "x@y.z" })
    expect(err.field).toBe("email")
  })

  it("insufficientStock ustawia code i params", () => {
    const err = AppErrors.insufficientStock(1, 5)
    expect(err.code).toBe("INSUFFICIENT_STOCK")
    expect(err.params).toEqual({ available: 1, requested: 5 })
    expect(err.field).toBeUndefined()
  })

  it("productUnavailable ustawia code PRODUCT_UNAVAILABLE bez params i field", () => {
    const err = AppErrors.productUnavailable()
    expect(err).toBeInstanceOf(AppError)
    expect(err.code).toBe("PRODUCT_UNAVAILABLE")
    expect(err.params).toEqual({})
    expect(err.field).toBeUndefined()
  })

  it("quantityExceedsStock niesie stan w params i nie ma field", () => {
    const err = AppErrors.quantityExceedsStock(4)
    expect(err).toBeInstanceOf(AppError)
    expect(err.code).toBe("CART_QUANTITY_EXCEEDS_STOCK")
    expect(err.params).toEqual({ available: 4 })
    expect(err.field).toBeUndefined()
  })

  it("cartItemNotFound ustawia code CART_ITEM_NOT_FOUND bez params i field", () => {
    const err = AppErrors.cartItemNotFound()
    expect(err).toBeInstanceOf(AppError)
    expect(err.code).toBe("CART_ITEM_NOT_FOUND")
    expect(err.params).toEqual({})
    expect(err.field).toBeUndefined()
  })

  it("cartEmpty ustawia code CART_EMPTY bez params i field", () => {
    const err = AppErrors.cartEmpty()
    expect(err).toBeInstanceOf(AppError)
    expect(err.code).toBe("CART_EMPTY")
    expect(err.params).toEqual({})
    expect(err.field).toBeUndefined()
  })

  it("orderInvalidStatusTransition niesie from i to w params i nie ma field", () => {
    const err = AppErrors.orderInvalidStatusTransition("SHIPPED", "CANCELLED")
    expect(err).toBeInstanceOf(AppError)
    expect(err.code).toBe("ORDER_INVALID_STATUS_TRANSITION")
    expect(err.params).toEqual({ from: "SHIPPED", to: "CANCELLED" })
    expect(err.field).toBeUndefined()
  })

  it("orderItemUnavailable niesie nazwę produktu, stan i ilość w params i nie ma field", () => {
    const err = AppErrors.orderItemUnavailable("Mysz", 0, 2)
    expect(err).toBeInstanceOf(AppError)
    expect(err.code).toBe("ORDER_ITEM_UNAVAILABLE")
    expect(err.params).toEqual({ productName: "Mysz", available: 0, requested: 2 })
    expect(err.field).toBeUndefined()
  })
})

describe("teksty błędów koszyka", () => {
  it("INSUFFICIENT_STOCK z params fabryki daje polski komunikat ze stanem i ilością w koszyku", () => {
    const err = AppErrors.insufficientStock(5, 3)
    expect(t(`errors.${err.code}`, err.params)).toBe(
      "Dostępnych jest tylko 5 szt., w koszyku masz już 3",
    )
  })

  it("PRODUCT_UNAVAILABLE daje polski komunikat", () => {
    const err = AppErrors.productUnavailable()
    expect(t(`errors.${err.code}`, err.params)).toBe("Produkt jest niedostępny")
  })

  it("CART_QUANTITY_EXCEEDS_STOCK daje polski komunikat ze stanem", () => {
    const err = AppErrors.quantityExceedsStock(5)
    expect(t(`errors.${err.code}`, err.params)).toBe("Dostępnych jest tylko 5 szt.")
  })

  it("CART_ITEM_NOT_FOUND daje polski komunikat", () => {
    const err = AppErrors.cartItemNotFound()
    expect(t(`errors.${err.code}`, err.params)).toBe("Pozycja nie istnieje w koszyku")
  })

  it("CART_EMPTY daje polski komunikat", () => {
    const err = AppErrors.cartEmpty()
    expect(t(`errors.${err.code}`, err.params)).toBe("Twój koszyk jest pusty")
  })

  it("ORDER_INVALID_STATUS_TRANSITION daje polski komunikat bez nazw statusów", () => {
    const err = AppErrors.orderInvalidStatusTransition("PENDING", "DELIVERED")
    expect(t(`errors.${err.code}`, err.params)).toBe(
      "Ta zmiana statusu zamówienia jest niedozwolona",
    )
  })

  it("ORDER_ITEM_UNAVAILABLE daje polski komunikat z nazwą produktu, stanem i ilością w koszyku", () => {
    const err = AppErrors.orderItemUnavailable("Klawiatura X", 1, 3)
    expect(t(`errors.${err.code}`, err.params)).toBe(
      "Produkt Klawiatura X jest niedostępny w zamówionej ilości (dostępne: 1 szt., w koszyku: 3)",
    )
  })
})
