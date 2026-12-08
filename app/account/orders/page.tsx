import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { OrdersList } from "@/features/orders/components/orders-list"
import { listOrdersForUser } from "@/features/orders/services/order.service"
import { t } from "@/i18n/translate"
import { auth } from "@/lib/auth/auth"
import { ROUTES } from "@/lib/routes"

export const metadata: Metadata = {
  title: `${t("orders.list.title")} | DeskGear`,
}

// Historia zamówień (R5, R6): czytana po stronie serwera z serwisu po `userId` z sesji. Dostęp zalogowanym
// pilnuje proxy (R1); brak sesji tu to tylko zabezpieczenie przed odczytem bez właściciela.
export default async function AccountOrdersPage() {
  const userId = (await auth())?.user?.id
  if (!userId) redirect(ROUTES.LOGIN)
  const orders = await listOrdersForUser(userId)

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 md:py-12">
      <h1 className="text-balance text-2xl font-bold leading-8 tracking-tight">
        {t("orders.list.title")}
      </h1>
      <div className="mt-6">
        <OrdersList orders={orders} />
      </div>
    </div>
  )
}
