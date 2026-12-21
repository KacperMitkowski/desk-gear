import Link from "next/link"
import { useTranslations } from "next-intl"

import { Pagination } from "@/components/shared/pagination"
import { ROUTES } from "@/lib/routes"

import { REVIEWS_PAGE_PARAM } from "../constants"
import type { ReviewsSectionData } from "../services/review.service"
import { OwnReview } from "./own-review"
import { RatingSummary } from "./rating-summary"
import { ReviewForm } from "./review-form"
import { ReviewItem } from "./review-item"

export const REVIEWS_SECTION_ID = "reviews"

// Sekcja „Opinie” pod siatką produktu (R6, R7, R8, R11, R12): na górze to, co może oglądający (gość: kto może dodać
// opinię i link do logowania z powrotem na tę stronę; zalogowany bez uprawnienia: kto może dodać opinię; uprawniony
// bez opinii: formularz opinii; autor: blok „Twoja opinia”), niżej lista innych opinii od najnowszej albo „Brak
// opinii”, a pod nią linki stron z parametrem `reviewsPage` (jak paginacja listy produktów). Hash zostawia
// czytelnika przy opiniach po przejściu na inną stronę. W nagłówku, obok tytułu, stoi średnia i liczba opinii (R9.2).
export function ReviewsSection({ slug, data }: { slug: string; data: ReviewsSectionData }) {
  const t = useTranslations("reviews")
  const viewer = data.viewer
  const loginHref = `${ROUTES.LOGIN}?callbackUrl=${encodeURIComponent(`${ROUTES.PRODUCTS}/${slug}`)}`
  const buildHref = (page: number) =>
    `${ROUTES.PRODUCTS}/${slug}?${REVIEWS_PAGE_PARAM}=${page}#${REVIEWS_SECTION_ID}`
  return (
    <section
      id={REVIEWS_SECTION_ID}
      aria-labelledby="reviews-title"
      className="mx-auto w-full max-w-[1280px] scroll-mt-4 border-t px-4 py-8 sm:px-6 md:py-12"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h2
          id="reviews-title"
          className="text-balance text-xl font-semibold leading-7 tracking-tight"
        >
          {t("section.title")}
        </h2>
        <RatingSummary rating={data.rating} />
      </div>
      {viewer.status === "guest" && (
        <p className="mt-6 text-base leading-6 text-muted-foreground">
          {t("viewer.guest")}{" "}
          <Link
            href={loginHref}
            className="text-primary underline underline-offset-4 hover:text-primary/80 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {t("viewer.login")}
          </Link>
        </p>
      )}
      {viewer.status === "not-eligible" && (
        <p className="mt-6 text-base leading-6 text-muted-foreground">{t("viewer.notEligible")}</p>
      )}
      {viewer.status === "eligible" && <ReviewForm productSlug={slug} />}
      {viewer.status === "has-review" && <OwnReview review={viewer.review} productSlug={slug} />}
      {data.items.length === 0 ? (
        viewer.status !== "has-review" && (
          <p className="mt-6 text-base leading-6 text-muted-foreground">{t("section.empty")}</p>
        )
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
