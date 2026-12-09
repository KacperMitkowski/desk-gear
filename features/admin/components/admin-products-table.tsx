import type { AdminProductListItem } from "@/features/products/repositories/product.repository"
import { t } from "@/i18n/translate"
import { formatMoney } from "@/lib/money/format"

const HEADER = "px-4 py-3 text-sm font-medium leading-5 text-muted-foreground"
const CELL = "whitespace-nowrap px-4 py-4 text-base leading-6"

// Lista produktów panelu jako semantyczna tabela (R2, D1), jak lista zamówień: wąski ekran przewija ją poziomo w
// opakowaniu. Nazwa to zwykły tekst, bez linku; marka może być pusta.
export function AdminProductsTable({ products }: { products: AdminProductListItem[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[56rem] border-collapse text-left">
        <caption className="sr-only">{t("admin.products.tableLabel")}</caption>
        <thead>
          <tr className="border-b">
            <th scope="col" className={HEADER}>
              {t("admin.products.columns.name")}
            </th>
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
            <th scope="col" className={`${HEADER} text-right`}>
              {t("admin.products.columns.stock")}
            </th>
            <th scope="col" className={HEADER}>
              {t("admin.products.columns.status")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {products.map((product) => (
            <tr key={product.id}>
              <th scope="row" className={`${CELL} font-medium`}>
                {product.name}
              </th>
              <td className={CELL}>{product.category}</td>
              <td className={CELL}>{product.brand}</td>
              <td className={`${CELL} text-right tabular-nums`}>{product.variantCount}</td>
              <td className={`${CELL} text-right tabular-nums`}>
                {product.priceFrom && product.priceTo
                  ? `${formatMoney(product.priceFrom)} – ${formatMoney(product.priceTo)}`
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
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
