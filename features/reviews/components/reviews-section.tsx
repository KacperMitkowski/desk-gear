import { useTranslations } from "next-intl"

import { Pagination } from "@/components/shared/pagination"
import { ROUTES } from "@/lib/routes"

import { REVIEWS_PAGE_PARAM } from "../constants"
import type { ReviewsSectionData } from "../services/review.service"
import { ReviewItem } from "./review-item"

export const REVIEWS_SECTION_ID = "reviews"

// Sekcja „Opinie” pod siatką produktu (R6, R11, R12): lista od najnowszej albo „Brak opinii”, a pod nią linki
// stron z parametrem `reviewsPage` (jak paginacja listy produktów). Hash zostawia czytelnika przy opiniach
// po przejściu na inną stronę.
export function ReviewsSection({ slug, data }: { slug: string; data: ReviewsSectionData }) {
  const t = useTranslations("reviews")
  const buildHref = (page: number) =>
    `${ROUTES.PRODUCTS}/${slug}?${REVIEWS_PAGE_PARAM}=${page}#${REVIEWS_SECTION_ID}`
  return (
    <section
      id={REVIEWS_SECTION_ID}
      aria-labelledby="reviews-title"
      className="mx-auto w-full max-w-[1280px] scroll-mt-4 border-t px-4 py-8 sm:px-6 md:py-12"
    >
      <h2
        id="reviews-title"
        className="text-balance text-xl font-semibold leading-7 tracking-tight"
      >
        {t("section.title")}
      </h2>
      {data.items.length === 0 ? (
        <p className="mt-6 text-base leading-6 text-muted-foreground">{t("section.empty")}</p>
      ) : (
        <ul className="mt-6 divide-y">
          {data.items.map((review) => (
            <ReviewItem key={review.id} review={review} />
          ))}
        </ul>
      )}
      <Pagination page={data.page} pageCount={data.pageCount} buildHref={buildHref} />
    </section>
  )
}
