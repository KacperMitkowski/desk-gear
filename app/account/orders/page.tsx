import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"

import { Pagination } from "@/components/shared/pagination"
import { OrdersEmptyState } from "@/features/orders/components/orders-empty-state"
import { OrdersList } from "@/features/orders/components/orders-list"
import { listOrdersForUser } from "@/features/orders/services/order.service"
import { auth } from "@/lib/auth/auth"
import { ROUTES } from "@/lib/routes"
import { firstValue, type SearchParams } from "@/lib/url/search-params"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations()
  return { title: `${t("orders.list.title")} | DeskGear` }
}

const pageHref = (page: number) => `${ROUTES.ACCOUNT_ORDERS}?page=${page}`

// Historia zamówień (R5, R6, R10-R12): czytana po stronie serwera z serwisu po `userId` z sesji. Dostęp zalogowanym
// pilnuje proxy (R1); brak sesji tu to tylko zabezpieczenie przed odczytem bez właściciela.
// Brak zamówień pokazuje stan pusty zamiast tabeli (R13). Strona za ostatnią przekierowuje na ostatnią, jak lista produktów.
export default async function AccountOrdersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const t = await getTranslations()
  const userId = (await auth())?.user?.id
  const raw = await searchParams
  if (!userId) {
    const rawPage = firstValue(raw.page)
    const listUrl = rawPage
      ? `${ROUTES.ACCOUNT_ORDERS}?page=${encodeURIComponent(rawPage)}`
      : ROUTES.ACCOUNT_ORDERS
    redirect(`${ROUTES.LOGIN}?callbackUrl=${encodeURIComponent(listUrl)}`)
  }
  const { items, total, page, pageCount } = await listOrdersForUser(userId, firstValue(raw.page))
  if (page > pageCount) redirect(pageHref(pageCount))

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 md:py-12">
      <h1 className="text-balance text-2xl font-bold leading-8 tracking-tight">
        {t("orders.list.title")}
      </h1>
      <div className="mt-6">
        {total === 0 ? <OrdersEmptyState /> : <OrdersList orders={items} />}
        <Pagination page={page} pageCount={pageCount} buildHref={pageHref} />
      </div>
    </div>
  )
}
