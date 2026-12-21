import { BadgeCheck } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"

import type { Locale } from "@/i18n/locale"
import { formatDate } from "@/lib/date/format"

import type { ReviewListItem } from "../repositories/review.repository"
import { StarRating } from "./star-rating"

// Jedna opinia na liście (R13): gwiazdki, data, tekst i „Zweryfikowany zakup”; bez danych autora (D3).
// Tekst jest pokazany tak, jak zapisano (R14): React go nie interpretuje, a łamania wierszy zostają.
export function ReviewItem({ review }: { review: ReviewListItem }) {
  const t = useTranslations("reviews")
  const locale = useLocale() as Locale
  return (
    <li className="flex flex-col gap-2 py-6 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <StarRating rating={review.rating} />
        <time
          dateTime={review.createdAt.toISOString()}
          className="text-sm leading-5 text-muted-foreground tabular-nums"
        >
          {formatDate(review.createdAt, locale)}
        </time>
      </div>
      <p className="max-w-[65ch] whitespace-pre-line break-words text-base leading-6">
        {review.text}
      </p>
      <p className="flex items-center gap-1.5 text-sm leading-5 text-muted-foreground">
        <BadgeCheck aria-hidden className="size-4" />
        {t("item.verified")}
      </p>
    </li>
  )
}
