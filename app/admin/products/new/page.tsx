import type { Metadata } from "next"
import Link from "next/link"

import { AdminProductForm } from "@/features/admin/components/admin-product-form"
import { parseAdminProductBack } from "@/features/products/admin-product-back"
import { listLeafCategories } from "@/features/products/services/product.service"
import { createLocaleTranslator } from "@/i18n/translator"
import type { SearchParams } from "@/lib/url/search-params"

type PageProps = { searchParams?: Promise<SearchParams> }

// Panel jest tylko po polsku (D2): tłumacz z językiem „pl”, bez względu na język żądania.
const t = createLocaleTranslator("pl")

// Tytuł karty to sam nagłówek strony, bez dopisku „| DeskGear”, jak na liście panelu.
export const metadata: Metadata = { title: t("admin.products.new.title") }

// Strona dodawania produktu w panelu (R5, R8, R9): dane (kategorie-liście) czytane po stronie serwera z serwisu, bez
// własnego `loading.tsx` i `error.tsx`: nieoczekiwany błąd obsługuje wspólny error.tsx panelu (D3). Dostęp pilnują proxy
// i layout panelu. „Wróć do produktów” prowadzi na listę z `back`, z jej filtrami, sortowaniem i stroną (R8, D1).
export default async function AdminProductNewPage({ searchParams }: PageProps) {
  const backHref = parseAdminProductBack((await searchParams)?.back)
  const categories = await listLeafCategories()

  return (
    <div>
      <Link
        href={backHref}
        className="text-sm leading-5 text-muted-foreground underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {t("admin.products.new.back")}
      </Link>
      <h1 className="mb-8 mt-4 text-balance text-2xl font-bold leading-8 tracking-tight">
        {t("admin.products.new.title")}
      </h1>
      <AdminProductForm categories={categories} listHref={backHref} />
    </div>
  )
}
