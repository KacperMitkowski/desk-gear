import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AdminOrdersFilters } from "@/features/admin/components/admin-orders-filters"
import { AdminOrdersEmptyState } from "@/features/admin/components/admin-orders-empty-state"
import { AdminOrdersFiltersProvider } from "@/features/admin/components/admin-orders-filters-state"
import { AdminOrdersTable } from "@/features/admin/components/admin-orders-table"
import { AdminPagination } from "@/features/admin/components/admin-pagination"
import {
  buildAdminOrdersQuery,
  hasAdminOrderFilters,
  parseAdminOrderFilters,
} from "@/features/orders/admin-order-filters"
import { listOrdersForAdmin } from "@/features/orders/services/order.service"
import { createLocaleTranslator } from "@/i18n/translator"
import type { SearchParams } from "@/lib/url/search-params"

// Panel jest po polsku bez względu na język żądania (D2): tłumacz z jawnym językiem.
const t = createLocaleTranslator("pl")

// Tytuł karty to sam nagłówek strony (R1), bez dopisku „| DeskGear”, jak na dashboardzie.
export const metadata: Metadata = {
  title: t("admin.orders.title"),
}

// Lista zamówień panelu (R1-R6, R9, R12, R13): async server component czytający serwis bezpośrednio, bez Server Action (D6).
// Dostęp pilnują proxy i layout panelu. Strona za ostatnią przekierowuje na ostatnią, błędna daje stronę 1.
export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const filters = parseAdminOrderFilters(await searchParams)
  const { items, total, page, pageCount } = await listOrdersForAdmin(filters)
  // Filtry zostają w adresach stron i przekierowania (R9).
  const pageHref = (target: number) =>
    buildAdminOrdersQuery({
      status: filters.status,
      from: filters.from,
      to: filters.to,
      q: filters.q,
      page: target,
    })
  if (page > pageCount) redirect(pageHref(pageCount))

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-balance text-2xl font-bold leading-8 tracking-tight">
        {t("admin.orders.title")}
      </h1>
      <AdminOrdersFiltersProvider
        filters={{ status: filters.status, from: filters.from, to: filters.to, q: filters.q }}
      >
        <AdminOrdersFilters />
        <div>
          {total === 0 ? (
            <AdminOrdersEmptyState filtered={hasAdminOrderFilters(filters)} />
          ) : (
            <AdminOrdersTable orders={items} listHref={pageHref(page)} />
          )}
          <AdminPagination
            page={page}
            pageCount={pageCount}
            prevHref={pageHref(page - 1)}
            nextHref={pageHref(page + 1)}
          />
        </div>
      </AdminOrdersFiltersProvider>
    </div>
  )
}
