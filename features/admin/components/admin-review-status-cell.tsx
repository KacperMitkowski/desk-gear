"use client"

import { useTranslations, type TranslationValues } from "next-intl"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { setReviewVisibilityAction } from "@/features/admin/actions/set-review-visibility.action"
import { formatDateTime } from "@/lib/date/format"

// Komórka statusu opinii na liście admina (R5, D8, R8-R10): obie wartości mają etykietę, ukryta podaje pod nią datę i
// godzinę ukrycia w czasie Europe/Warsaw. Stan niesie tekst, nie sam kolor. Przycisk pod statusem ukrywa widoczną
// opinię („Ukryj”) albo przywraca ukrytą („Przywróć”) od razu, bez potwierdzenia (D6): status i przycisk zmieniają się
// przed odpowiedzią akcji, a po niej trasa jest odświeżana, więc filtrowana lista nadąża. Błąd akcji wraca do
// poprzedniego statusu i trafia do toasta. W trakcie zmiany przycisk jest zablokowany. Komponent kliencki:
// `useTranslations` bierze polski provider z app/admin/layout.tsx, a nie język żądania.
export function AdminReviewStatusCell({
  reviewId,
  hiddenAt,
}: {
  reviewId: string
  hiddenAt: Date | null
}) {
  const t = useTranslations()
  const router = useRouter()
  // Pokazywany stan: własny po kliknięciu, a po nowym `hiddenAt` z serwera (odświeżenie trasy) znów ten z propsa.
  const [shownHiddenAt, setShownHiddenAt] = useState(hiddenAt)
  const [serverHiddenAt, setServerHiddenAt] = useState(hiddenAt)
  const [pending, setPending] = useState(false)
  if (hiddenAt?.getTime() !== serverHiddenAt?.getTime()) {
    setServerHiddenAt(hiddenAt)
    setShownHiddenAt(hiddenAt)
  }

  async function toggle() {
    const previous = shownHiddenAt
    const hide = previous === null
    setShownHiddenAt(hide ? new Date() : null)
    setPending(true)
    try {
      const result = await setReviewVisibilityAction({ reviewId, hidden: hide })
      if (result.status === "error") {
        setShownHiddenAt(previous)
        if (result.error.type === "server") {
          toast.error(t("admin.reviews.visibilityActions.unexpected"), {
            description: result.error.traceId
              ? t("admin.reviews.visibilityActions.traceId", { traceId: result.error.traceId })
              : undefined,
          })
        } else {
          toast.error(t(result.error.message, result.error.params as TranslationValues))
        }
      }
    } catch {
      setShownHiddenAt(previous)
      toast.error(t("admin.reviews.visibilityActions.unexpected"))
    } finally {
      setPending(false)
      router.refresh()
    }
  }

  return (
    <>
      {shownHiddenAt ? (
        <>
          <span className="block font-medium">{t("admin.reviews.statuses.hidden")}</span>
          <span className="block text-sm leading-5 text-muted-foreground tabular-nums">
            {t("admin.reviews.statuses.hiddenSince", {
              date: formatDateTime(shownHiddenAt, "pl"),
            })}
          </span>
        </>
      ) : (
        <span className="block">{t("admin.reviews.statuses.visible")}</span>
      )}
      <Button
        type="button"
        variant="outline"
        className="mt-2 h-11 cursor-pointer px-4 sm:h-9"
        disabled={pending}
        onClick={() => void toggle()}
      >
        {shownHiddenAt
          ? t("admin.reviews.visibilityActions.restore")
          : t("admin.reviews.visibilityActions.hide")}
      </Button>
    </>
  )
}
