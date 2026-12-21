import type { OrderStatus } from "@/lib/generated/prisma"

export type AppErrorCode =
  | "EMAIL_ALREADY_EXISTS"
  | "INVALID_CREDENTIALS"
  | "INVALID_RESET_TOKEN"
  | "INSUFFICIENT_STOCK"
  | "PRODUCT_UNAVAILABLE"
  | "WISHLIST_PRODUCT_UNAVAILABLE"
  | "CART_QUANTITY_EXCEEDS_STOCK"
  | "CART_ITEM_NOT_FOUND"
  | "CART_EMPTY"
  | "ORDER_CANNOT_BE_CANCELLED"
  | "ORDER_INVALID_STATUS_TRANSITION"
  | "ORDER_ITEM_UNAVAILABLE"
  | "PRODUCT_SLUG_TAKEN"
  | "VARIANT_SKU_TAKEN"
  | "PRODUCT_IMAGES_INVALID"
  | "REVIEW_NOT_ELIGIBLE"
  | "REVIEW_ALREADY_EXISTS"
  | "REVIEW_PRODUCT_UNAVAILABLE"
  | "REVIEW_NOT_FOUND"
  | "REVIEW_HIDDEN_BY_MODERATION"
  | "REVIEW_GONE"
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
  // Dodanie do listy życzeń produktu nieaktywnego, bez wariantów albo nieistniejącego (R7): osobny kod, bo tekst
  // koszyka (PRODUCT_UNAVAILABLE) zostaje bez zmian.
  wishlistProductUnavailable: () => new AppError("WISHLIST_PRODUCT_UNAVAILABLE"),
  // Zmiana ilości pozycji ponad stan wariantu (R17): tekst niesie sam stan, bo ilość jest ustawiana wprost.
  quantityExceedsStock: (available: number) =>
    new AppError("CART_QUANTITY_EXCEEDS_STOCK", { available }),
  // Pozycja nieistniejąca albo spoza koszyka bieżącego kontekstu (R22): jeden błąd, bez zdradzania różnicy.
  cartItemNotFound: () => new AppError("CART_ITEM_NOT_FOUND"),
  // Brak koszyka dla ctx, gość bez tokena albo koszyk bez pozycji przy składaniu zamówienia (R8, D9).
  cartEmpty: () => new AppError("CART_EMPTY"),
  // Każde niedozwolone przejście z tabeli przejść zamówienia (D4): jeden kod, from/to niesie params dla logów.
  orderInvalidStatusTransition: (from: OrderStatus, to: OrderStatus) =>
    new AppError("ORDER_INVALID_STATUS_TRANSITION", { from, to }),
  // Pozycja koszyka nie do kupienia przy składaniu zamówienia (R9, D10): tekst nazywa produkt.
  // `available` to 0 dla nieaktywnego produktu, inaczej stan wariantu (R10, D11).
  orderItemUnavailable: (productName: string, available: number, requested: number) =>
    new AppError("ORDER_ITEM_UNAVAILABLE", { productName, available, requested }),
  // Zapis produktu przez admina (R24, D11): zajęty slug i zajęty SKU wariantu o indeksie `index` to błędy przy swoim polu.
  productSlugTaken: () => new AppError("PRODUCT_SLUG_TAKEN", {}, "slug"),
  variantSkuTaken: (index: number) =>
    new AppError("VARIANT_SKU_TAKEN", {}, `variants.${index}.sku`),
  // Lista obrazków z formularza niesie obrazek, którego nie ma przy tym produkcie (R11), albo jest niepusta przy
  // tworzeniu (R12): błąd przy polu `images`, nic nie zostaje zapisane.
  productImagesInvalid: () => new AppError("PRODUCT_IMAGES_INVALID", {}, "images"),
  // Zapis opinii (R9): użytkownik bez dostarczonego zamówienia z produktem (R9.1), druga opinia tego samego
  // użytkownika o produkcie, także wyprzedzona przez równoległy zapis (R9.2, R2), produkt nieaktywny lub
  // nieistniejący (R9.3).
  reviewNotEligible: () => new AppError("REVIEW_NOT_ELIGIBLE"),
  reviewAlreadyExists: () => new AppError("REVIEW_ALREADY_EXISTS"),
  reviewProductUnavailable: () => new AppError("REVIEW_PRODUCT_UNAVAILABLE"),
  // Edycja albo usunięcie opinii, gdy użytkownik nie ma własnej opinii o tym produkcie (R14.2).
  reviewNotFound: () => new AppError("REVIEW_NOT_FOUND"),
  // Usunięcie przez autora opinii ukrytej przez moderację (R17): błąd nazywa moderację jako powód.
  reviewHiddenByModeration: () => new AppError("REVIEW_HIDDEN_BY_MODERATION"),
  // Moderacja opinii, której już nie ma (autor usunął ją przy otwartym panelu).
  reviewGone: () => new AppError("REVIEW_GONE"),
}
