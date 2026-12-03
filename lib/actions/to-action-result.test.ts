import { describe, expect, it } from "vitest"
import * as z from "zod"

import { AppError, AppErrors } from "@/lib/errors/app-error"

import { toActionResult } from "./to-action-result"

describe("toActionResult", () => {
  it("zwraca success gdy fn się powiedzie", async () => {
    const result = await toActionResult(async () => 42)
    expect(result).toEqual({ status: "success", data: 42 })
  })

  it("ZodError → type validation z fieldErrors", async () => {
    const result = await toActionResult(async () => z.string().min(8).parse("x"))
    expect(result.status).toBe("error")
    if (result.status !== "error") return
    expect(result.error.type).toBe("validation")
    expect(result.error.message).toBe("errors.validation.failed")
    expect(result.error.fieldErrors?.[0]?.code).toBe("too_small")
    expect(result.error.fieldErrors?.[0]?.params).toMatchObject({ minimum: 8 })
  })

  it("AppError bez field → type business", async () => {
    const result = await toActionResult(async () => {
      throw new AppError("INSUFFICIENT_STOCK", { available: 1 })
    })
    expect(result.status).toBe("error")
    if (result.status !== "error") return
    expect(result.error.type).toBe("business")
    expect(result.error.message).toBe("errors.INSUFFICIENT_STOCK")
    expect(result.error.fieldErrors).toBeUndefined()
  })

  it("AppError bez field niesie params błędu w polu params", async () => {
    const result = await toActionResult(async () => {
      throw AppErrors.insufficientStock(5, 3)
    })
    expect(result.status).toBe("error")
    if (result.status !== "error") return
    expect(result.error.type).toBe("business")
    expect(result.error.message).toBe("errors.INSUFFICIENT_STOCK")
    expect(result.error.params).toEqual({ available: 5, requested: 3 })
    expect(result.error.fieldErrors).toBeUndefined()
  })

  it("niedostępny produkt → type business", async () => {
    const result = await toActionResult(async () => {
      throw AppErrors.productUnavailable()
    })
    expect(result.status).toBe("error")
    if (result.status !== "error") return
    expect(result.error.type).toBe("business")
    expect(result.error.message).toBe("errors.PRODUCT_UNAVAILABLE")
  })

  it("przekroczenie stanu w koszyku → type business z params stanu", async () => {
    const result = await toActionResult(async () => {
      throw AppErrors.quantityExceedsStock(4)
    })
    expect(result.status).toBe("error")
    if (result.status !== "error") return
    expect(result.error.type).toBe("business")
    expect(result.error.message).toBe("errors.CART_QUANTITY_EXCEEDS_STOCK")
    expect(result.error.params).toEqual({ available: 4 })
  })

  it("brak pozycji w koszyku → type business", async () => {
    const result = await toActionResult(async () => {
      throw AppErrors.cartItemNotFound()
    })
    expect(result.status).toBe("error")
    if (result.status !== "error") return
    expect(result.error.type).toBe("business")
    expect(result.error.message).toBe("errors.CART_ITEM_NOT_FOUND")
  })

  it("AppError UNAUTHORIZED → type auth", async () => {
    const result = await toActionResult(async () => {
      throw new AppError("UNAUTHORIZED")
    })
    expect(result.status).toBe("error")
    if (result.status !== "error") return
    expect(result.error.type).toBe("auth")
  })

  it("nieznany błąd → type server z traceId", async () => {
    const result = await toActionResult(async () => {
      throw new Error("boom")
    })
    expect(result.status).toBe("error")
    if (result.status !== "error") return
    expect(result.error.type).toBe("server")
    expect(result.error.traceId).toBeTruthy()
  })
})
