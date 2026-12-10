import { isSafeRedirectPath } from "@/features/auth/utils"
import { ROUTES } from "@/lib/routes"
import { firstValue } from "@/lib/url/search-params"

// Adres listy w parametrze `back` (R1, R2, D1): adres listy z filtrami, sortowaniem i stroną jedzie jako zakodowany
// parametr; lista bez filtra na stronie 1 (sama ścieżka listy) nie dodaje go wcale.
function withBack(path: string, listHref: string): string {
  if (listHref === ROUTES.ADMIN_PRODUCTS) return path
  return `${path}?${new URLSearchParams({ back: listHref })}`
}

// Adres edycji produktu z panelu (R2).
export function buildAdminProductHref(id: string, listHref: string): string {
  return withBack(ROUTES.ADMIN_PRODUCT(id), listHref)
}

// Adres strony dodawania produktu z panelu (R1).
export function buildAdminProductNewHref(listHref: string): string {
  return withBack(ROUTES.ADMIN_PRODUCT_NEW, listHref)
}

// Adres „Wróć do produktów” z parametru `back` (R3, D1): tylko sama ścieżka listy albo ta ścieżka z „?” i zapytaniem,
// będąca bezpieczną ścieżką wewnętrzną (isSafeRedirectPath); każda inna wartość lub jej brak to lista bez filtrów,
// nie open redirect.
export function parseAdminProductBack(raw: string | string[] | undefined): string {
  const back = firstValue(raw)
  const isList = back === ROUTES.ADMIN_PRODUCTS || back?.startsWith(`${ROUTES.ADMIN_PRODUCTS}?`)
  return isList && isSafeRedirectPath(back) ? back : ROUTES.ADMIN_PRODUCTS
}
