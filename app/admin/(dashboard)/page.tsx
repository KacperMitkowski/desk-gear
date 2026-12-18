import type { Metadata } from "next"

import { DashboardLowStock } from "@/features/admin/components/dashboard-low-stock"
import { DashboardOrderTiles } from "@/features/admin/components/dashboard-order-tiles"
import { DashboardStatusTiles } from "@/features/admin/components/dashboard-status-tiles"
import { getDashboardData } from "@/features/admin/dashboard.data"
import { createLocaleTranslator } from "@/i18n/translator"

// Panel zawsze po polsku (D2): tłumacz z jawnym językiem, nie język żądania.
const t = createLocaleTranslator("pl")

// Tytuł karty to sam nagłówek strony (R10), bez dopisku „| DeskGear”.
export const metadata: Metadata = {
  title: t("admin.dashboard.title"),
}

// Dashboard panelu (R1): nagłówek, kafelki zamówień, kafelki statusów i niski stan magazynowy. Async server component bez Server Action i bez cache (R14, D7, D9):
// dane liczą się przy każdym żądaniu. Dostęp pilnują proxy i layout panelu.
export default async function AdminPage() {
  const { ordersToday, ordersThisWeek, statusCounts, lowStockCount, lowStockVariants } =
    await getDashboardData()
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-balance text-2xl font-bold leading-8 tracking-tight">
        {t("admin.dashboard.title")}
      </h1>
      <DashboardOrderTiles ordersToday={ordersToday} ordersThisWeek={ordersThisWeek} />
      <DashboardStatusTiles statusCounts={statusCounts} />
      <DashboardLowStock count={lowStockCount} variants={lowStockVariants} />
    </div>
  )
}
