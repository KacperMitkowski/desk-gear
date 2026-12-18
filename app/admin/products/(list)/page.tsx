import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"

import { Button } from "@/components/ui/button"
import { AdminPagination } from "@/features/admin/components/admin-pagination"
import { AdminProductsEmptyState } from "@/features/admin/components/admin-products-empty-state"
import { AdminProductsFilters } from "@/features/admin/components/admin-products-filters"
import { AdminProductsFiltersProvider } from "@/features/admin/components/admin-products-filters-state"
import { AdminProductsTable } from "@/features/admin/components/admin-products-table"
import { buildAdminProductNewHref } from "@/features/products/admin-product-back"
import {
  buildAdminProductsQuery,
  hasAdminProductFilters,
  parseAdminProductFilters,
} from "@/features/products/admin-product-filters"
import { listProductsForAdmin } from "@/features/products/services/product.service"
import { createLocaleTranslator } from "@/i18n/translator"
import type { SearchParams } from "@/lib/url/search-params"

// Panel jest po polsku bez względu na język żądania (D2): tłumacz z jawnym językiem.
const t = createLocaleTranslator("pl")

// Tytuł karty to sam nagłówek strony, bez dopisku „| DeskGear”, jak na liście zamówień.
export const metadata: Metadata = {
  title: t("admin.products.title"),
}

// Lista produktów panelu (R1, R2, R5, R7): async server component czytający serwis bezpośrednio, bez Server Action (D1).
// Dostęp pilnują proxy i layout panelu. Strona za ostatnią przekierowuje na ostatnią, błędna daje stronę 1.
export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const filters = parseAdminProductFilters(await searchParams)
  const { items, categories, total, page, pageCount } = await listProductsForAdmin(filters)
  // Szukanie, filtry i sortowanie zostają w adresach stron i przekierowania (R7).
  const pageHref = (target: number) => buildAdminProductsQuery({ ...filters, page: target })
  if (page > pageCount) redirect(pageHref(pageCount))

  // Adres bieżącej listy (ze stroną) jedzie w `back` do dodawania i edycji produktu (R1, R2, D1).
  const listHref = pageHref(page)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-balance text-2xl font-bold leading-8 tracking-tight">
          {t("admin.products.title")}
        </h1>
        <Button asChild>
          <Link href={buildAdminProductNewHref(listHref)}>{t("admin.products.add")}</Link>
        </Button>
      </div>
      <AdminProductsFiltersProvider
        filters={{
          q: filters.q,
          category: filters.category,
          status: filters.status,
          sort: filters.sort,
        }}
      >
        <AdminProductsFilters categories={categories} />
        <div>
          {total === 0 ? (
            <AdminProductsEmptyState filtered={hasAdminProductFilters(filters)} />
          ) : (
            <AdminProductsTable
              products={items}
              filters={{
                q: filters.q,
                category: filters.category,
                status: filters.status,
                sort: filters.sort,
              }}
              listHref={listHref}
            />
          )}
          <AdminPagination
            page={page}
            pageCount={pageCount}
            prevHref={pageHref(page - 1)}
            nextHref={pageHref(page + 1)}
          />
        </div>
      </AdminProductsFiltersProvider>
    </div>
  )
}
