// Liczba opinii na stronie listy na stronie produktu (R11, D5).
export const REVIEWS_PAGE_SIZE = 10

// Parametr adresu z numerem strony opinii (R11); osobny od `page` listy produktów.
export const REVIEWS_PAGE_PARAM = "reviewsPage"

// Ocena opinii: liczba całkowita od 1 do 5 (R3).
export const REVIEW_RATING_MIN = 1
export const REVIEW_RATING_MAX = 5

// Długość tekstu opinii po przycięciu odstępów z obu stron (R4), liczona w znakach (code pointach), jak CHECK w bazie.
export const REVIEW_TEXT_MIN_LENGTH = 10
export const REVIEW_TEXT_MAX_LENGTH = 2000

// Liczba opinii na stronie listy w panelu admina (R2).
export const ADMIN_REVIEWS_PAGE_SIZE = 20
