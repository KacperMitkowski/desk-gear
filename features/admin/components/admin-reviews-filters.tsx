import Link from "next/link"

import { SegmentedControl, SegmentedControlItem } from "@/components/ui/segmented-control"
import {
  ADMIN_REVIEW_VISIBILITIES,
  buildAdminReviewsQuery,
  type AdminReviewVisibility,
} from "@/features/reviews/admin-review-filters"
import { createLocaleTranslator } from "@/i18n/translator"

// Panel jest po polsku bez względu na język żądania (D2): tłumacz z jawnym językiem.
const t = createLocaleTranslator("pl")

// Filtr widoczności nad tabelą opinii (R3): trzy linki, więc wybór jest w adresie i działa bez JavaScriptu; link nie
// niesie `page`, więc wybór wraca na stronę 1. Wybrany wybór oznacza `aria-current`.
export function AdminReviewsFilters({ visibility }: { visibility: AdminReviewVisibility }) {
  return (
    <SegmentedControl aria-label={t("admin.reviews.filters.label")} className="w-fit">
      {ADMIN_REVIEW_VISIBILITIES.map((option) => (
        <SegmentedControlItem key={option} asChild active={option === visibility}>
          <Link href={buildAdminReviewsQuery({ visibility: option })} replace scroll={false}>
            {t(`admin.reviews.filters.${option}`)}
          </Link>
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  )
}
