import type { Metadata } from "next"

import { DashboardOrderTiles } from "@/features/admin/components/dashboard-order-tiles"
import { DashboardStatusTiles } from "@/features/admin/components/dashboard-status-tiles"
import { getDashboardData } from "@/features/admin/dashboard.data"
import { t } from "@/i18n/translate"

// Tytuł karty to sam nagłówek strony (R10), bez dopisku „| DeskGear”.
export const metadata: Metadata = {
  title: t("admin.dashboard.title"),
}

// Dashboard panelu (R1): nagłówek, kafelki zamówień i kafelki statusów. Async server component bez Server Action i bez cache (R14, D7, D9):
// dane liczą się przy każdym żądaniu. Dostęp pilnują proxy i layout panelu.
export default async function AdminPage() {
  const { ordersToday, ordersThisWeek, statusCounts } = await getDashboardData()
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-balance text-2xl font-bold leading-8 tracking-tight">
        {t("admin.dashboard.title")}
      </h1>
      <DashboardOrderTiles ordersToday={ordersToday} ordersThisWeek={ordersThisWeek} />
      <DashboardStatusTiles statusCounts={statusCounts} />
    </div>
  )
}
