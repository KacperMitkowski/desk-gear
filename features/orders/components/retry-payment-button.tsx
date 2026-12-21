"use client"

import { Loader2 } from "lucide-react"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { retryPaymentAction } from "@/features/orders/actions/retry-payment.action"

// Przycisk ponownej płatności na stronie płatności (R8.1, R9): akcja tworzy nową sesję Stripe dla tego zamówienia,
// a przeglądarka przechodzi na jej URL pełną nawigacją (Stripe jest na innej domenie). Przycisk jest zablokowany od
// kliknięcia do końca nawigacji; po błędzie wraca do stanu aktywnego, a toast niesie traceId, jeśli jest.
export function RetryPaymentButton({ orderNumber }: { orderNumber: string }) {
  const t = useTranslations()
  const [busy, setBusy] = useState(false)

  async function retry() {
    setBusy(true)
    // Nieudane żądanie (zerwane połączenie, akcja nieznana po wdrożeniu) odrzuca obietnicę zamiast zwrócić ActionResult.
    const result = await retryPaymentAction(orderNumber).catch(() => null)
    if (!result) {
      toast.error(t("errors.unexpected"))
      setBusy(false)
      return
    }
    if (result.status === "success") {
      // Przycisk zostaje zablokowany do końca nawigacji.
      window.location.assign(result.data)
      return
    }
    toast.error(t(result.error.message), {
      description: result.error.traceId
        ? t("checkout.errors.traceId", { traceId: result.error.traceId })
        : undefined,
    })
    setBusy(false)
  }

  return (
    <Button type="button" size="lg" className="h-11 px-8" disabled={busy} onClick={retry}>
      {busy && <Loader2 aria-hidden className="animate-spin" />}
      {t("checkout.payment.retry")}
    </Button>
  )
}
