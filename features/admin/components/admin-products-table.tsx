import { ArrowDown, ArrowUp } from "lucide-react"
import Link from "next/link"

import { buildAdminProductHref } from "@/features/products/admin-product-back"
import {
  buildAdminProductsQuery,
  type AdminProductFilters,
  type AdminProductSort,
} from "@/features/products/admin-product-filters"
import type { AdminProductListItem } from "@/features/products/repositories/product.repository"
import { createLocaleTranslator } from "@/i18n/translator"
import { formatDate } from "@/lib/date/format"
import { formatMoney } from "@/lib/money/format"

// Panel jest po polsku bez względu na język żądania (D2): tłumacz z jawnym językiem.
const t = createLocaleTranslator("pl")

const HEADER = "px-3 py-3 text-sm font-medium leading-5 text-muted-foreground"
// Tekst (nazwa, kategoria, marka) może się łamać, liczby i daty nie: tabela mieści się w kolumnie treści panelu.
const TEXT_CELL = "px-3 py-4 text-base leading-6"
const CELL = `whitespace-nowrap ${TEXT_CELL}`

type SortColumn = "name" | "stock" | "created"

// Nagłówek sortowalnej kolumny (R4, R6): link do listy posortowanej po tej kolumnie, rosnąco; w aktywnej kolumnie
// odwraca kierunek. Szukanie i filtry zostają w adresie, strona nie (zmiana sortowania wraca na stronę 1).
function SortableHeader({
  column,
  label,
  filters,
  align,
}: {
  column: SortColumn
  label: string
  filters: Omit<AdminProductFilters, "page">
  align?: "right"
}) {
  const active = filters.sort.startsWith(`${column}-`)
  const direction = active ? (filters.sort.endsWith("-asc") ? "asc" : "desc") : null
  const next = `${column}-${direction === "asc" ? "desc" : "asc"}` as AdminProductSort
  const Icon = direction === "asc" ? ArrowUp : ArrowDown
  return (
    <th
      scope="col"
      aria-sort={direction ? (direction === "asc" ? "ascending" : "descending") : undefined}
      className={`${HEADER} ${align === "right" ? "text-right" : ""}`}
    >
      <Link
        href={buildAdminProductsQuery({ ...filters, sort: next })}
        className={`inline-flex items-center gap-1 underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${direction ? "text-foreground" : ""}`}
      >
        {label}
        {direction && <Icon aria-hidden="true" className="size-4" />}
      </Link>
    </th>
  )
}

// Lista produktów panelu jako semantyczna tabela (R2, D1), jak lista zamówień: wąski ekran przewija ją poziomo w
// opakowaniu. Nazwa to link do edycji niosący adres bieżącej listy (`listHref`, ze stroną) w `back`; marka może być pusta.
export function AdminProductsTable({
  products,
  filters,
  listHref,
}: {
  products: AdminProductListItem[]
  filters: Omit<AdminProductFilters, "page">
  listHref: string
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[48rem] border-collapse text-left">
        <caption className="sr-only">{t("admin.products.tableLabel")}</caption>
        <thead>
          <tr className="border-b">
            <SortableHeader
              column="name"
              label={t("admin.products.columns.name")}
              filters={filters}
            />
            <th scope="col" className={HEADER}>
              {t("admin.products.columns.category")}
            </th>
            <th scope="col" className={HEADER}>
              {t("admin.products.columns.brand")}
            </th>
            <th scope="col" className={`${HEADER} text-right`}>
              {t("admin.products.columns.variants")}
            </th>
            <th scope="col" className={`${HEADER} text-right`}>
              {t("admin.products.columns.price")}
            </th>
            <SortableHeader
              column="stock"
              label={t("admin.products.columns.stock")}
              filters={filters}
              align="right"
            />
            <th scope="col" className={HEADER}>
              {t("admin.products.columns.status")}
            </th>
            <SortableHeader
              column="created"
              label={t("admin.products.columns.createdAt")}
              filters={filters}
            />
          </tr>
        </thead>
        <tbody className="divide-y">
          {products.map((product) => (
            <tr key={product.id}>
              <th scope="row" className={`${TEXT_CELL} font-medium`}>
                <Link
                  href={buildAdminProductHref(product.id, listHref)}
                  className="underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {product.name}
                </Link>
              </th>
              <td className={TEXT_CELL}>{product.category}</td>
              <td className={TEXT_CELL}>{product.brand}</td>
              <td className={`${CELL} text-right tabular-nums`}>{product.variantCount}</td>
              <td className={`${CELL} text-right tabular-nums`}>
                {product.priceFrom && product.priceTo
                  ? `${formatMoney(product.priceFrom, "pl")} – ${formatMoney(product.priceTo, "pl")}`
                  : t("admin.products.noPrice")}
              </td>
              <td className={`${CELL} text-right tabular-nums`}>{product.stock}</td>
              <td className={CELL}>
                {t(
                  product.isActive
                    ? "admin.products.statuses.active"
                    : "admin.products.statuses.deactivated",
                )}
              </td>
              <td className={`${CELL} tabular-nums`}>{formatDate(product.createdAt, "pl")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
