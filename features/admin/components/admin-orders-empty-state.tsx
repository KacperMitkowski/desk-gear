import { Package } from "lucide-react"

import { t } from "@/i18n/translate"

// Stan pusty listy zamówień admina (R12): bez żadnego zamówienia i bez filtra. Wzorowany na pustym stanie
// historii zamówień klienta, ale bez przycisku: w panelu nie ma dokąd odesłać.
export function AdminOrdersEmptyState() {
  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center rounded-xl border border-dashed bg-muted/30 px-6 py-16 text-center">
      <div
        className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"
        aria-hidden="true"
      >
        <Package className="size-6" />
      </div>
      <h2 className="mt-5 text-lg font-semibold text-foreground">
        {t("admin.orders.empty.title")}
      </h2>
    </div>
  )
}
