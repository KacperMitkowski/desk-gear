import { notFound } from "next/navigation"

import type { AdminProductSort, AdminProductStatus } from "../admin-product-filters"
import { ADMIN_PRODUCTS_PAGE_SIZE, PAGINATION_SIZE } from "../constants"
import { type ListProductsFilters } from "../schemas"
import * as productRepository from "../repositories/product.repository"

// Wynik listy gotowy do renderu w RSC: pozycje strony + metadane paginacji.
export type ProductListResult = {
  items: productRepository.ProductListItem[]
  total: number
  page: number
  pageCount: number
}

// Orkiestracja nad repozytorium. Na teraz cienka warstwa (doliczenie `pageCount`), ale to tutaj
// dojdzie z czasem logika biznesowa (np. promocje, wyróżnienia). RSC woła ten serwis bezpośrednio
// — bez Server Action, bo to odczyt.
export async function listProducts(filters: ListProductsFilters): Promise<ProductListResult> {
  const { items, total } = await productRepository.findMany(filters)
  const pageCount = Math.max(1, Math.ceil(total / PAGINATION_SIZE))
  return { items, total, page: filters.page, pageCount }
}

// Opcje filtrów (kategorie/marki) do sidebara — przekazujemy dalej z repozytorium.
export async function getProductFilterOptions() {
  return productRepository.getFilterOptions()
}

// Produkt strony PDP. Brak produktu, produkt nieaktywny i bez wariantów to 404 (ADR-017): `get*` rzuca
// `notFound()`, RSC bez try/catch. Widoczność jak na liście: aktywny i z co najmniej jednym wariantem.
export async function getBySlug(slug: string): Promise<productRepository.ProductDetail> {
  const product = await productRepository.findBySlug(slug)
  if (!product || !product.isActive || product.variants.length === 0) notFound()
  return product
}

// Strona listy produktów w panelu admina (R2, R4, R7): wszystkie produkty, od najnowszego, po 20. `filters.page` jest już
// zwalidowane (parseAdminProductFilters). Strona za ostatnią zwraca `page > pageCount` i puste pozycje: przekierowanie
// na ostatnią stronę robi wołący (R7).
export type AdminProductListPage = {
  items: productRepository.AdminProductListItem[]
  // Opcje filtra kategorii (R5): liście, czyli kategorie z typem.
  categories: { id: string; name: string }[]
  total: number
  page: number
  pageCount: number
}

// `category` i `status` zawężają listę (R5): status „all” nie zawęża, „active” i „deactivated” zostawiają produkty
// aktywne albo wyłączone.
export async function listProductsForAdmin(filters: {
  q?: string
  category?: string
  status?: AdminProductStatus
  sort?: AdminProductSort
  page: number
}): Promise<AdminProductListPage> {
  const [{ items, total }, categories] = await Promise.all([
    productRepository.findManyForAdmin({
      skip: (filters.page - 1) * ADMIN_PRODUCTS_PAGE_SIZE,
      take: ADMIN_PRODUCTS_PAGE_SIZE,
      search: filters.q,
      categoryId: filters.category,
      sort: filters.sort,
      isActive:
        filters.status === "active" ? true : filters.status === "deactivated" ? false : undefined,
    }),
    productRepository.findLeafCategories(),
  ])
  return {
    items,
    categories,
    total,
    page: filters.page,
    pageCount: Math.max(1, Math.ceil(total / ADMIN_PRODUCTS_PAGE_SIZE)),
  }
}
