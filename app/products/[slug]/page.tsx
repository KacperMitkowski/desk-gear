import type { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"
import { AddToCartForm } from "@/features/cart/components/add-to-cart-form"
import { ProductGallery } from "@/features/products/components/product-gallery"
import { RatingSummary } from "@/features/reviews/components/rating-summary"
import { REVIEWS_SECTION_ID, ReviewsSection } from "@/features/reviews/components/reviews-section"
import { getReviewsSectionData } from "@/features/reviews/services/review.service"
import { REVIEWS_PAGE_PARAM } from "@/features/reviews/constants"
import { getStartingVariant } from "@/features/products/starting-variant"
import { getBySlug } from "@/features/products/services/product.service"
import { WishlistHeart } from "@/features/wishlist/components/wishlist-heart"
import { getWishlistedProductIds } from "@/features/wishlist/services/wishlist.service"
import { auth } from "@/lib/auth/auth"
import type { Locale } from "@/i18n/locale"
import { formatMoney } from "@/lib/money/format"
import { firstValue, type SearchParams } from "@/lib/url/search-params"

const DESCRIPTION_MAX_LENGTH = 160

// Tytuł i opis karty w wyszukiwarce nazywają produkt (R14); czyta go ten sam serwis co strona.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const product = await getBySlug(slug)
  return {
    title: `${product.name} | DeskGear`,
    // Po code pointach, żeby nie rozciąć pary surogatów (np. emoji) na granicy.
    description: Array.from(product.description).slice(0, DESCRIPTION_MAX_LENGTH).join(""),
  }
}

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<SearchParams>
}) {
  const t = await getTranslations()
  const locale = (await getLocale()) as Locale
  const { slug } = await params
  const product = await getBySlug(slug)
  const user = (await auth())?.user
  // Opinie produktu (R6, R7, R11): strona z `reviewsPage` i stan oglądającego, bez względu na język sklepu (R14).
  const reviews = await getReviewsSectionData(
    product.id,
    firstValue((await searchParams)[REVIEWS_PAGE_PARAM]),
    user?.id ? { id: user.id, role: user.role } : null,
  )
  // Cena i dostępność wariantu startowego (R6); liczby sztuk nie pokazujemy (R7).
  const startingVariant = getStartingVariant(product.variants)
  const inStock = startingVariant.stock > 0
  // Serce obok „Dodaj do koszyka” (R1.2): stan z listy życzeń zalogowanego; gość dostaje serce prowadzące na logowanie (R9.2).
  const userId = user?.id
  const inWishlist = userId
    ? (await getWishlistedProductIds(userId, [product.id])).includes(product.id)
    : false

  return (
    <>
      <div className="mx-auto grid w-full max-w-[1280px] gap-8 px-4 py-8 sm:px-6 md:grid-cols-2 md:gap-12 md:py-12">
        {/* `key` zeruje wybrane zdjęcie przy przejściu na inny produkt. */}
        <ProductGallery key={product.slug} images={product.images} />
        <div className="min-w-0">
          {product.brand && (
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {product.brand}
            </p>
          )}
          <h1 className="text-balance text-2xl font-bold leading-8 tracking-tight">
            {product.name}
          </h1>
          <p className="mt-4 max-w-[65ch] text-pretty text-base leading-6 text-muted-foreground">
            {product.description}
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <p className="text-2xl font-semibold leading-8 text-foreground">
              {formatMoney(startingVariant.price, locale)}
            </p>
            {/* Średnia i liczba opinii pod ceną, link do sekcji opinii (R9.1, D5); bez opinii nic (R10). */}
            {reviews.rating && (
              <div>
                <RatingSummary rating={reviews.rating} href={`#${REVIEWS_SECTION_ID}`} />
              </div>
            )}
            <p className="flex items-center gap-2 text-sm leading-5 text-muted-foreground">
              <span
                aria-hidden
                className={`size-2 rounded-full ${inStock ? "bg-primary" : "bg-muted-foreground"}`}
              />
              {t(
                inStock
                  ? "products.detail.availability.inStock"
                  : "products.detail.availability.outOfStock",
              )}
            </p>
          </div>
          {/* Dodaje wariant startowy (R16, D8); wybór wariantu dojdzie z #28 P2. */}
          <div className="flex items-end gap-3">
            <div className="min-w-0 flex-1 sm:flex-none">
              <AddToCartForm variantId={startingVariant.id} stock={startingVariant.stock} />
            </div>
            {/* Wysokość serca równa przyciskowi (h-11), żeby stały w jednej linii. */}
            <WishlistHeart
              productId={product.id}
              initialInWishlist={inWishlist}
              isAuthenticated={Boolean(userId)}
              className="size-11 shrink-0 border"
            />
          </div>
        </div>
      </div>
      <ReviewsSection slug={product.slug} data={reviews} />
    </>
  )
}
