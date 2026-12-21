import { Star } from "lucide-react"
import { useTranslations } from "next-intl"

const MAX_RATING = 5

// Ocena 1-5 jako gwiazdki (R13). Ikony są ozdobą, więc cały rząd to jeden obrazek z opisem „Ocena: 4 z 5”:
// ocena nie zależy od samego koloru ani kształtu gwiazdek.
export function StarRating({ rating }: { rating: number }) {
  const t = useTranslations("reviews")
  return (
    <span role="img" aria-label={t("item.rating", { rating })} className="inline-flex gap-0.5">
      {Array.from({ length: MAX_RATING }, (_, index) => (
        <Star
          key={index}
          aria-hidden
          className={`size-4 ${index < rating ? "fill-primary text-primary" : "text-muted-foreground"}`}
        />
      ))}
    </span>
  )
}
