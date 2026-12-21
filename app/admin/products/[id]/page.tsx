import type { Metadata } from "next"
import Link from "next/link"

import { AdminProductForm } from "@/features/admin/components/admin-product-form"
import { parseAdminProductBack } from "@/features/products/admin-product-back"
import {
  getProductForAdmin,
  listLeafCategories,
} from "@/features/products/services/product.service"
import { createLocaleTranslator } from "@/i18n/translator"
import { ROUTES } from "@/lib/routes"
import type { SearchParams } from "@/lib/url/search-params"

type PageProps = { params: Promise<{ id: string }>; searchParams?: Promise<SearchParams> }

// Panel jest tylko po polsku (D2): tłumacz z językiem „pl”, bez względu na język żądania.
const t = createLocaleTranslator("pl")

// Tytuł karty to sam nagłówek strony, bez dopisku „| DeskGear”, jak na liście panelu.
export const metadata: Metadata = { title: t("admin.products.edit.title") }

const LINK_CLASS =
  "text-sm leading-5 text-muted-foreground underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

// Strona edycji produktu w panelu (R4-R7, R13): produkt po id czytany po stronie serwera z serwisu; nieznany lub źle
// sformułowany id to globalne 404. Bez własnego `loading.tsx` i `error.tsx` i bez żadnego nad `[id]`: `loading.tsx`
// strumieniowałby stronę, więc nieznany id odpowiadałby 200 zamiast 404, a nieoczekiwany błąd obsługuje wspólny
// error.tsx panelu (R5, D3). „Wróć do produktów” prowadzi na listę z `back` (R7, D1); „Zobacz w sklepie” tylko dla
// produktu aktywnego i z wariantem, bo tylko taki widać w sklepie (D4). Klucz formularza to zapisane dane: po zapisie
// akcja odświeża układ, strona dostaje nowe dane i formularz zaczyna od nich, więc wariant dodany przed zapisem staje
// się zapisanym (z `id`, bez przycisku usuwania).
export default async function AdminProductEditPage({ params, searchParams }: PageProps) {
  const { id } = await params
  const product = await getProductForAdmin(id)
  const backHref = parseAdminProductBack((await searchParams)?.back)
  const categories = await listLeafCategories()
  const inShop = product.isActive && product.variants.length > 0

  return (
    <div>
      <Link href={backHref} className={LINK_CLASS}>
        {t("admin.products.edit.back")}
      </Link>
      <div className="mb-8 mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h1 className="text-balance text-2xl font-bold leading-8 tracking-tight">{product.name}</h1>
        {inShop && (
          <Link
            href={`${ROUTES.PRODUCTS}/${product.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className={LINK_CLASS}
          >
            {t("admin.products.edit.viewInShop")}
          </Link>
        )}
      </div>
      <AdminProductForm
        key={JSON.stringify(product)}
        categories={categories}
        product={product}
        listHref={backHref}
      />
    </div>
  )
}
