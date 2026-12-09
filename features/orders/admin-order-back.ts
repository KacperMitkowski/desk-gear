import { isSafeRedirectPath } from "@/features/auth/utils"
import { ROUTES } from "@/lib/routes"
import { firstValue } from "@/lib/url/search-params"

// Adres szczegółów zamówienia z panelu (R5, D1): adres listy z filtrami i stroną jedzie jako zakodowany parametr
// `back`; lista bez filtra na stronie 1 (sama ścieżka listy) nie dodaje go wcale.
export function buildAdminOrderHref(orderNumber: string, listHref: string): string {
  const details = ROUTES.ADMIN_ORDER(orderNumber)
  if (listHref === ROUTES.ADMIN_ORDERS) return details
  return `${details}?${new URLSearchParams({ back: listHref })}`
}

// Adres „Wróć do zamówień” z parametru `back` (R6, D1): tylko sama ścieżka listy albo ta ścieżka z „?” i zapytaniem,
// będąca bezpieczną ścieżką wewnętrzną (isSafeRedirectPath: od „/”, nie „//” ani „/\”, bez znaków sterujących,
// poprawne kodowanie procentowe); każda inna wartość lub jej brak to lista bez filtrów, nie open redirect.
export function parseAdminOrderBack(raw: string | string[] | undefined): string {
  const back = firstValue(raw)
  const isList = back === ROUTES.ADMIN_ORDERS || back?.startsWith(`${ROUTES.ADMIN_ORDERS}?`)
  return isList && isSafeRedirectPath(back) ? back : ROUTES.ADMIN_ORDERS
}
