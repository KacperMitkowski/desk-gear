import type { Metadata } from "next"
import { Button } from "@/components/ui/button"
import { ProductGallery } from "@/features/products/components/product-gallery"
import { getStartingVariant } from "@/features/products/starting-variant"
import { getBySlug } from "@/features/products/services/product.service"
import { t } from "@/i18n/translate"
import { formatMoney } from "@/lib/money/format"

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

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const product = await getBySlug(slug)
  // Cena i dostępność wariantu startowego (R6); liczby sztuk nie pokazujemy (R7).
  const startingVariant = getStartingVariant(product.variants)
  const inStock = startingVariant.stock > 0

  return (
    <div className="mx-auto grid w-full max-w-[1280px] gap-8 px-4 py-8 sm:px-6 md:grid-cols-2 md:gap-12 md:py-12">
      {/* `key` zeruje wybrane zdjęcie przy przejściu na inny produkt. */}
      <ProductGallery key={product.slug} images={product.images} />
      <div className="min-w-0">
        {product.brand && (
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {product.brand}
          </p>
        )}
        <h1 className="text-balance text-2xl font-bold leading-8 tracking-tight">{product.name}</h1>
        <p className="mt-4 max-w-[65ch] text-pretty text-base leading-6 text-muted-foreground">
          {product.description}
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <p className="text-2xl font-semibold leading-8 text-foreground">
            {formatMoney(startingVariant.price)}
          </p>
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
        {/* Przycisk nie jest podłączony do żadnej akcji (D5): koszyk dodaje #29. */}
        <Button
          type="button"
          size="lg"
          className="mt-6 h-11 w-full sm:w-auto sm:px-8"
          disabled={!inStock}
        >
          {t("products.detail.addToCart")}
        </Button>
      </div>
    </div>
  )
}
