import { Star } from "lucide-react"
import { useTranslations } from "next-intl"

const MAX_RATING = 5

// Jak bardzo wypełniona jest gwiazdka o danym indeksie (D4): cała, część albo pusta. Zaokrąglenie do setnych
// procenta zdejmuje szum zmiennoprzecinkowy (4,3 - 4 to nie dokładnie 0,3).
function fillPercent(rating: number, index: number): number {
  return Number((Math.min(1, Math.max(0, rating - index)) * 100).toFixed(2))
}

// Ocena jako 5 gwiazdek, wypełnionych proporcjonalnie do `rating` (R13, R9, D4): całkowita ocena opinii wypełnia
// całe gwiazdki, średnia z ułamkiem ostatnią częściowo. Ikony są ozdobą, więc cały rząd to jeden obrazek z opisem
// „Ocena: 4 z 5”: ocena nie zależy od samego koloru ani kształtu gwiazdek. `decorative` ukrywa rząd przed
// czytnikami ekranu, gdy ocenę podaje sąsiedni tekst.
export function StarRating({
  rating,
  decorative = false,
}: {
  rating: number
  decorative?: boolean
}) {
  const t = useTranslations("reviews")
  const a11y = decorative
    ? ({ "aria-hidden": true } as const)
    : ({ role: "img", "aria-label": t("item.rating", { rating }) } as const)
  return (
    <span {...a11y} className="inline-flex gap-0.5">
      {Array.from({ length: MAX_RATING }, (_, index) => (
        <span key={index} className="relative inline-block size-4">
          <Star aria-hidden className="size-4 text-muted-foreground" />
          <span
            data-star-fill
            style={{ width: `${fillPercent(rating, index)}%` }}
            className="absolute inset-y-0 left-0 overflow-hidden"
          >
            <Star aria-hidden className="size-4 max-w-none fill-primary text-primary" />
          </span>
        </span>
      ))}
    </span>
  )
}
