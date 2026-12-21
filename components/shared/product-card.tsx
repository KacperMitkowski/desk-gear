import { useLocale, useTranslations } from "next-intl"
import Image from "next/image"
import Link from "next/link"

import { ProductImagePlaceholder } from "@/components/shared/product-image-placeholder"
import { RatingSummary } from "@/features/reviews/components/rating-summary"
import { WishlistHeart } from "@/features/wishlist/components/wishlist-heart"
import type { ProductListItem } from "@/features/products/repositories/product.repository"
import type { Locale } from "@/i18n/locale"
import { formatMoney } from "@/lib/money/format"

// aboveFold: karta widoczna bez przewijania; jej zdjęcie jest kandydatem na LCP, więc ładujemy je od razu.
// Serce listy życzeń (R1.1) stoi obok linku karty, nie w nim (przycisk w <a> jest niepoprawny, a klik serca
// nie może otwierać produktu); w rogu obrazka leży dzięki pozycjonowaniu względem kontenera karty.
export function ProductCard({
  product,
  inWishlist,
  isAuthenticated,
  aboveFold = false,
}: {
  product: ProductListItem
  /** Czy produkt jest na liście życzeń zalogowanego klienta (R1). */
  inWishlist: boolean
  /** Gość po kliknięciu serca idzie na logowanie (R9.1). */
  isAuthenticated: boolean
  aboveFold?: boolean
}) {
  const t = useTranslations()
  const locale = useLocale() as Locale

  return (
    <div className="relative flex">
      <Link
        href={`/products/${product.slug}`}
        className="group flex w-full flex-col overflow-hidden rounded-lg border bg-card transition-colors hover:border-foreground/20"
      >
        <div className="relative h-64 overflow-hidden bg-muted">
          {product.primaryImage ? (
            <Image
              src={product.primaryImage.path}
              alt={product.primaryImage.alt}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 320px"
              loading={aboveFold ? "eager" : undefined}
              fetchPriority={aboveFold ? "high" : undefined}
              className="object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <ProductImagePlaceholder />
          )}

          {product.isFeatured && (
            <span className="absolute left-2 top-2 rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground">
              {t("products.list.bestseller")}
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-1 p-4">
          <p className="line-clamp-1 min-h-4 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {product.brand ?? ""}
          </p>
          <h3 className="line-clamp-2 min-h-[3rem] text-base font-medium text-foreground">
            {product.name}
          </h3>
          {/* Bez `href`: karta jest już linkiem, a link w linku jest niepoprawny (R9.3, R10). */}
          <RatingSummary rating={product.rating} />
          <p className="mt-auto pt-2 text-lg font-semibold text-foreground">
            {t("products.list.priceFrom", { price: formatMoney(product.priceFrom, locale) })}
          </p>
        </div>
      </Link>
      <WishlistHeart
        productId={product.id}
        initialInWishlist={inWishlist}
        isAuthenticated={isAuthenticated}
        className="absolute right-2 top-2"
      />
    </div>
  )
}
