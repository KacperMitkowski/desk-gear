"use client"

import { Loader2 } from "lucide-react"
import { useTranslations, type TranslationValues } from "next-intl"
import { useRouter } from "next/navigation"
import { useRef, useState } from "react"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { changeOrderStatusAction } from "@/features/admin/actions/change-order-status.action"
import { allowedTransitions } from "@/features/orders/transitions"
import type { OrderStatus } from "@/lib/generated/prisma"

type AdminOrderStatusActionsProps = { orderId: string; orderNumber: string; status: OrderStatus }

// Sekcja „Zmień status” (R11-R13, R15, R16, R21): po przycisku na każde dozwolone przejście, anulowanie ostatnie
// i destrukcyjne; status końcowy pokazuje tylko komunikat. W trakcie zmiany wszystkie przyciski są zablokowane,
// a kliknięty ma spinner. „Anuluj zamówienie” (R14) najpierw otwiera potwierdzenie z fokusem na „Wróć”; akcję woła dopiero
// jego potwierdzający przycisk, a „Wróć” i Escape zamykają je bez zmiany statusu. Po każdym wyniku, także błędzie, strona jest odświeżana, bo status mógł się zmienić gdzie indziej.
export function AdminOrderStatusActions({
  orderId,
  orderNumber,
  status,
}: AdminOrderStatusActionsProps) {
  const t = useTranslations()
  const router = useRouter()
  const [pendingStatus, setPendingStatus] = useState<OrderStatus | null>(null)
  const [confirmingCancel, setConfirmingCancel] = useState(false)
  // Przycisk nie jest AlertDialogTrigger, więc Radix nie zwróci mu fokusu sam: robi to onCloseAutoFocus.
  const cancelButtonRef = useRef<HTMLButtonElement>(null)
  const targets = allowedTransitions(status)

  async function change(toStatus: OrderStatus) {
    setPendingStatus(toStatus)
    try {
      const result = await changeOrderStatusAction({ orderId, toStatus })
      if (result.status === "success") {
        toast.success(t("admin.orders.details.statusActions.success"))
      } else if (result.error.type === "server") {
        toast.error(t("admin.orders.details.statusActions.unexpected"), {
          description: result.error.traceId
            ? t("admin.orders.details.statusActions.traceId", { traceId: result.error.traceId })
            : undefined,
        })
      } else {
        toast.error(t(result.error.message, result.error.params as TranslationValues))
      }
    } catch {
      toast.error(t("admin.orders.details.statusActions.unexpected"))
    } finally {
      setPendingStatus(null)
      router.refresh()
    }
  }

  return (
    <section className="mt-12" aria-labelledby="admin-order-status-actions-title">
      <h2 id="admin-order-status-actions-title" className="text-xl font-semibold leading-7">
        {t("admin.orders.details.statusActions.title")}
      </h2>
      {targets.length === 0 ? (
        <p className="mt-4 text-base leading-6 text-muted-foreground">
          {t("admin.orders.details.statusActions.none")}
        </p>
      ) : (
        <div className="mt-4 flex flex-wrap gap-3">
          {targets.map((target) => {
            const cancel = target === "CANCELLED"
            return (
              <Button
                key={target}
                ref={cancel ? cancelButtonRef : undefined}
                type="button"
                variant={cancel ? "destructive" : "default"}
                className="h-11 cursor-pointer px-4 sm:h-9"
                disabled={pendingStatus !== null}
                onClick={() => (cancel ? setConfirmingCancel(true) : void change(target))}
              >
                {pendingStatus === target && <Loader2 aria-hidden className="animate-spin" />}
                {cancel
                  ? t("admin.orders.details.statusActions.cancel")
                  : t(`orders.statuses.${target}`)}
              </Button>
            )
          })}
        </div>
      )}
      <AlertDialog open={confirmingCancel} onOpenChange={setConfirmingCancel}>
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            cancelButtonRef.current?.focus()
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("admin.orders.details.statusActions.confirmTitle", { orderNumber })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("admin.orders.details.statusActions.confirmDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-11 cursor-pointer px-4 sm:h-9">
              {t("admin.orders.details.statusActions.confirmBack")}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              className="h-11 cursor-pointer px-4 sm:h-9"
              onClick={() => void change("CANCELLED")}
            >
              {t("admin.orders.details.statusActions.confirmCancel")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
