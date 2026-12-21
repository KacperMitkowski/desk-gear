"use client"

import { Pencil } from "lucide-react"
import { useTranslations } from "next-intl"
import { useEffect, useRef, useState } from "react"

import { Button } from "@/components/ui/button"

import type { ReviewListItem } from "../repositories/review.repository"
import { ReviewForm } from "./review-form"
import { ReviewItem } from "./review-item"

// Blok „Twoja opinia” na górze sekcji (R2, R3, R4, R5, R8, D2): opinia autora z przyciskiem „Edytuj”, który zamienia
// ją w formularz wypełniony obecną oceną i tekstem. Zapis i „Anuluj” wracają do opinii; po powrocie fokus wraca na
// „Edytuj”, żeby użytkownik klawiatury nie wypadł z miejsca.
export function OwnReview({
  review,
  productSlug,
}: {
  review: ReviewListItem
  productSlug: string
}) {
  const t = useTranslations("reviews")
  const [editing, setEditing] = useState(false)
  const editButton = useRef<HTMLButtonElement>(null)
  const wasEditing = useRef(false)

  useEffect(() => {
    if (wasEditing.current && !editing) editButton.current?.focus()
    wasEditing.current = editing
  }, [editing])

  return (
    <div className="mt-6 rounded-xl border bg-card p-6 text-card-foreground">
      <h3 className="text-base font-semibold leading-6">{t("own.title")}</h3>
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
          <div className="mt-4 flex flex-wrap gap-3">
            <Button
              ref={editButton}
              type="button"
              variant="outline"
              onClick={() => setEditing(true)}
            >
              <Pencil aria-hidden />
              {t("own.edit")}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
