import Link from "next/link"
import { useFormatter, useTranslations } from "next-intl"

import type { ProductRating } from "../repositories/review.repository"
import { StarRating } from "./star-rating"

// Średnia ocena i liczba opinii produktu (R9, R10, D4): 5 gwiazdek wypełnionych proporcjonalnie do średniej, średnia
// z jednym miejscem po przecinku w formacie języka sklepu i liczba opinii z odmianą. Produkt bez opinii nie pokazuje
// niczego (R10). Z `href` całość jest linkiem (D5, R9.1). Gwiazdki i liczba średniej są ozdobą dla czytnika ekranu,
// który dostaje jedno zdanie „Ocena: 4,3 z 5” i liczbę opinii.
export function RatingSummary({ rating, href }: { rating: ProductRating | null; href?: string }) {
  const t = useTranslations("reviews")
  const format = useFormatter()
  if (!rating) return null
  const average = format.number(rating.average, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  const content = (
    <>
      <StarRating rating={rating.average} decorative />
      <span aria-hidden className="font-medium text-foreground">
        {average}
      </span>
      <span className="sr-only">{t("item.rating", { rating: average })}</span>{" "}
      <span>{t("summary.count", { count: rating.count })}</span>
    </>
  )
  const className = "inline-flex items-center gap-2 text-sm leading-5 text-muted-foreground"
  if (!href) return <span className={className}>{content}</span>
  return (
    <Link
      href={href}
      className={`${className} underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`}
    >
      {content}
    </Link>
  )
}
