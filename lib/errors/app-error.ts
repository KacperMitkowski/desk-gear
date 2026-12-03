export type AppErrorCode =
  | "EMAIL_ALREADY_EXISTS"
  | "INVALID_CREDENTIALS"
  | "INVALID_RESET_TOKEN"
  | "INSUFFICIENT_STOCK"
  | "PRODUCT_UNAVAILABLE"
  | "CART_QUANTITY_EXCEEDS_STOCK"
  | "CART_ITEM_NOT_FOUND"
  | "CART_EMPTY"
  | "ORDER_CANNOT_BE_CANCELLED"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "INTERNAL_ERROR"

export class AppError extends Error {
  constructor(
    public readonly code: AppErrorCode,
    public readonly params: Record<string, unknown> = {},
    public readonly field?: string,
  ) {
    super(code)
    this.name = "AppError"
  }
}

// Fabryki dla typowych błędów biznesowych — nazwane wywołania zamiast ręcznego new AppError(...).
// Kolejne dochodzą razem z feature'ami (YAGNI).
export const AppErrors = {
  emailExists: (email: string) => new AppError("EMAIL_ALREADY_EXISTS", { email }, "email"),
  insufficientStock: (available: number, requested: number) =>
    new AppError("INSUFFICIENT_STOCK", { available, requested }),
  productUnavailable: () => new AppError("PRODUCT_UNAVAILABLE"),
  // Zmiana ilości pozycji ponad stan wariantu (R17): tekst niesie sam stan, bo ilość jest ustawiana wprost.
  quantityExceedsStock: (available: number) =>
    new AppError("CART_QUANTITY_EXCEEDS_STOCK", { available }),
  // Pozycja nieistniejąca albo spoza koszyka bieżącego kontekstu (R22): jeden błąd, bez zdradzania różnicy.
  cartItemNotFound: () => new AppError("CART_ITEM_NOT_FOUND"),
}
