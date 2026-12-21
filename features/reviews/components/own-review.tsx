import { useTranslations } from "next-intl"

import type { ReviewListItem } from "../repositories/review.repository"
import { ReviewItem } from "./review-item"

// Blok „Twoja opinia” na górze sekcji (R8, D9): opinia autora zamiast formularza, bez przycisków edycji i usuwania.
export function OwnReview({ review }: { review: ReviewListItem }) {
  const t = useTranslations("reviews")
  return (
    <div className="mt-6 rounded-xl border bg-card p-6 text-card-foreground">
      <h3 className="text-base font-semibold leading-6">{t("own.title")}</h3>
      <ul className="mt-4">
        <ReviewItem review={review} />
      </ul>
    </div>
  )
}
