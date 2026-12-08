import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { Pagination } from "@/components/shared/pagination"
import { AdminOrdersEmptyState } from "@/features/admin/components/admin-orders-empty-state"
import { AdminOrdersTable } from "@/features/admin/components/admin-orders-table"
import { parseAdminOrderFilters } from "@/features/orders/admin-order-filters"
import { listOrdersForAdmin } from "@/features/orders/services/order.service"
import { t } from "@/i18n/translate"
import { ROUTES } from "@/lib/routes"
import type { SearchParams } from "@/lib/url/search-params"

// Tytuł karty to sam nagłówek strony (R1), bez dopisku „| DeskGear”, jak na dashboardzie.
export const metadata: Metadata = {
  title: t("admin.orders.title"),
}

const pageHref = (page: number) => `${ROUTES.ADMIN_ORDERS}?page=${page}`

// Lista zamówień panelu (R1-R5, R12): async server component czytający serwis bezpośrednio, bez Server Action (D6).
// Dostęp pilnują proxy i layout panelu. Strona za ostatnią przekierowuje na ostatnią, błędna daje stronę 1.
export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const filters = parseAdminOrderFilters(await searchParams)
  const { items, total, page, pageCount } = await listOrdersForAdmin(filters)
  if (page > pageCount) redirect(pageHref(pageCount))

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-balance text-2xl font-bold leading-8 tracking-tight">
        {t("admin.orders.title")}
      </h1>
      <div>
        {total === 0 ? <AdminOrdersEmptyState /> : <AdminOrdersTable orders={items} />}
        <Pagination page={page} pageCount={pageCount} buildHref={pageHref} />
      </div>
    </div>
  )
}
