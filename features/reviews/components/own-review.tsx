"use client"

import { CircleAlert, EyeOff, Loader2, Pencil, Trash2 } from "lucide-react"
import { useTranslations } from "next-intl"
import { useEffect, useRef, useState } from "react"

import { useErrorTranslator } from "@/components/form/use-error-translator"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"

import { deleteReviewAction } from "../actions/delete-review.action"
import type { OwnReviewItem } from "../repositories/review.repository"
import { ReviewForm } from "./review-form"
import { ReviewItem } from "./review-item"

// Blok „Twoja opinia” na górze sekcji (R2, R3, R4, R5, R6, R8, D2): opinia autora z przyciskami „Edytuj” i „Usuń”.
// „Edytuj” zamienia opinię w formularz wypełniony obecną oceną i tekstem; zapis i „Anuluj” wracają do opinii, a fokus
// wraca na „Edytuj”, żeby użytkownik klawiatury nie wypadł z miejsca. „Usuń” otwiera okno potwierdzenia: akcję woła
// dopiero jego potwierdzający przycisk, „Anuluj” i Escape zostawiają opinię. Po udanym usunięciu akcja odświeża
// stronę i zamiast bloku wraca formularz nowej opinii (R7); odrzucenie przez serwer (R14) staje nad przyciskami.
// Ukryta przez moderację opinia (R13) ma pod tytułem znak i tylko „Edytuj” (R16): edycja zostawia ją ukrytą (R15).
export function OwnReview({ review, productSlug }: { review: OwnReviewItem; productSlug: string }) {
  const t = useTranslations("reviews")
  const translate = useErrorTranslator()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const editButton = useRef<HTMLButtonElement>(null)
  const wasEditing = useRef(false)

  useEffect(() => {
    if (wasEditing.current && !editing) editButton.current?.focus()
    wasEditing.current = editing
  }, [editing])

  async function confirmDelete() {
    setDeleting(true)
    setDeleteError(null)
    // Nieudane żądanie odrzuca obietnicę akcji zamiast zwrócić ActionResult.
    const result = await deleteReviewAction({ productSlug }).catch(() => null)
    if (!result) {
      setDeleteError(translate("errors.unexpected"))
    } else if (result.status === "error") {
      const { error } = result
      const message = translate(error.message, error.params)
      setDeleteError(
        error.type === "server" && error.traceId
          ? `${message} ${translate("errors.errorId", { id: error.traceId })}`
          : message,
      )
    }
    setDeleting(false)
  }

  const hidden = review.hiddenAt !== null

  return (
    <div className="mt-6 rounded-xl border bg-card p-6 text-card-foreground">
      <h3 className="text-base font-semibold leading-6">{t("own.title")}</h3>
      {hidden && (
        <p className="mt-1 flex items-start gap-1.5 text-sm leading-5 text-muted-foreground">
          <EyeOff aria-hidden className="mt-0.5 size-4 shrink-0" />
          {t("own.hidden")}
        </p>
      )}
      {editing ? (
        <div className="mt-4">
          <ReviewForm
            productSlug={productSlug}
            review={{ rating: review.rating, text: review.text }}
            onSaved={() => setEditing(false)}
            onCancel={() => setEditing(false)}
          />
        </div>
      ) : (
        <>
          <ul className="mt-4">
            <ReviewItem review={review} />
          </ul>
          {deleteError && (
            <p
              role="alert"
              className="mt-4 flex items-start gap-2 text-sm font-medium leading-5 text-destructive"
            >
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              {deleteError}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <Button
              ref={editButton}
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setEditing(true)}
            >
              <Pencil aria-hidden />
              {t("own.edit")}
            </Button>
            {!hidden && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button type="button" variant="outline" disabled={deleting}>
                    {deleting ? (
                      <Loader2 aria-hidden className="animate-spin" />
                    ) : (
                      <Trash2 aria-hidden />
                    )}
                    {t("own.delete")}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{t("own.deleteConfirm.title")}</AlertDialogTitle>
                    <AlertDialogDescription>
                      {t("own.deleteConfirm.description")}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>{t("own.deleteConfirm.cancel")}</AlertDialogCancel>
                    <AlertDialogAction variant="destructive" onClick={() => void confirmDelete()}>
                      {t("own.deleteConfirm.confirm")}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </>
      )}
    </div>
  )
}
