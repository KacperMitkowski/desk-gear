import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AdminPagination } from "@/features/admin/components/admin-pagination"
import { AdminReviewsFilters } from "@/features/admin/components/admin-reviews-filters"
import { AdminReviewsTable } from "@/features/admin/components/admin-reviews-table"
import {
  buildAdminReviewsQuery,
  parseAdminReviewFilters,
} from "@/features/reviews/admin-review-filters"
import { listReviewsForAdmin } from "@/features/reviews/services/review.service"
import { createLocaleTranslator } from "@/i18n/translator"
import type { SearchParams } from "@/lib/url/search-params"

// Panel jest po polsku bez względu na język żądania (D2): tłumacz z jawnym językiem.
const t = createLocaleTranslator("pl")

// Tytuł karty to sam nagłówek strony, bez dopisku „| DeskGear”, jak na pozostałych listach panelu.
export const metadata: Metadata = {
  title: t("admin.reviews.title"),
}

// Lista opinii panelu (R2-R6): async server component czytający serwis bezpośrednio, bez Server Action.
// Dostęp pilnują proxy i layout panelu. Strona za ostatnią przekierowuje na ostatnią, błędna daje stronę 1.
export default async function AdminReviewsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const filters = parseAdminReviewFilters(await searchParams)
  const { items, total, page, pageCount } = await listReviewsForAdmin(filters)
  // Widoczność zostaje w adresach stron i przekierowania (R3).
  const pageHref = (target: number) =>
    buildAdminReviewsQuery({ visibility: filters.visibility, page: target })
  if (filters.page > page) redirect(pageHref(page))

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-balance text-2xl font-bold leading-8 tracking-tight">
        {t("admin.reviews.title")}
      </h1>
      <AdminReviewsFilters visibility={filters.visibility} />
      <div>
        {total === 0 ? (
          <p className="py-16 text-center text-muted-foreground">{t("admin.reviews.empty")}</p>
        ) : (
          <AdminReviewsTable reviews={items} />
        )}
        <AdminPagination
          page={page}
          pageCount={pageCount}
          prevHref={pageHref(page - 1)}
          nextHref={pageHref(page + 1)}
        />
      </div>
    </div>
  )
}
