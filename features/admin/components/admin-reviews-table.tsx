import Link from "next/link"

import { AdminReviewStatusCell } from "@/features/admin/components/admin-review-status-cell"
import { AdminReviewText } from "@/features/admin/components/admin-review-text"
import type { AdminReviewListItem } from "@/features/reviews/repositories/review.repository"
import { createLocaleTranslator } from "@/i18n/translator"
import { formatDateTime } from "@/lib/date/format"
import { ROUTES } from "@/lib/routes"

// Panel jest po polsku bez względu na język żądania (D2): tłumacz z jawnym językiem.
const t = createLocaleTranslator("pl")

const HEADER = "px-4 py-3 text-sm font-medium leading-5 text-muted-foreground"
// Tekst (produkt, treść, e-mail) może się łamać, ocena i data nie.
const TEXT_CELL = "px-4 py-4 align-top text-base leading-6"
const CELL = `whitespace-nowrap ${TEXT_CELL}`

// Lista opinii panelu jako semantyczna tabela (R2, R4), jak listy zamówień i produktów: wąski ekran przewija ją
// poziomo w opakowaniu. Produkt to link do jego strony w sklepie; e-mail autora widzi tylko admin (R4).
export function AdminReviewsTable({ reviews }: { reviews: AdminReviewListItem[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[56rem] border-collapse text-left">
        <caption className="sr-only">{t("admin.reviews.tableLabel")}</caption>
        <thead>
          <tr className="border-b">
            <th scope="col" className={HEADER}>
              {t("admin.reviews.columns.product")}
            </th>
            <th scope="col" className={HEADER}>
              {t("admin.reviews.columns.rating")}
            </th>
            <th scope="col" className={HEADER}>
              {t("admin.reviews.columns.text")}
            </th>
            <th scope="col" className={HEADER}>
              {t("admin.reviews.columns.email")}
            </th>
            <th scope="col" className={HEADER}>
              {t("admin.reviews.columns.date")}
            </th>
            <th scope="col" className={HEADER}>
              {t("admin.reviews.columns.status")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {reviews.map((review) => (
            <tr key={review.id}>
              <th scope="row" className={`${TEXT_CELL} font-medium`}>
                <Link
                  href={`${ROUTES.PRODUCTS}/${review.productSlug}`}
                  className="underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {review.productName}
                </Link>
              </th>
              <td className={`${CELL} tabular-nums`}>
                {t("admin.reviews.ratingValue", { rating: review.rating })}
              </td>
              <td className={`${TEXT_CELL} max-w-md`}>
                <AdminReviewText text={review.text} />
              </td>
              <td className={`${TEXT_CELL} break-all`}>{review.authorEmail}</td>
              <td className={`${CELL} tabular-nums`}>{formatDateTime(review.createdAt, "pl")}</td>
              <td className={CELL}>
                <AdminReviewStatusCell reviewId={review.id} hiddenAt={review.hiddenAt} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
