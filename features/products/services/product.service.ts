import { notFound } from "next/navigation"
import * as z from "zod"

import { env } from "@/env"
import { AppErrors } from "@/lib/errors/app-error"
import { deleteUploadThingFiles } from "@/lib/uploadthing/delete-files"
import { isOwnUfsImage } from "@/lib/uploadthing/ufs-url"

import type { AdminProductSort, AdminProductStatus } from "../admin-product-filters"
import { ADMIN_PRODUCTS_PAGE_SIZE, PAGINATION_SIZE } from "../constants"
import { type ListProductsFilters, type ProductFormValues } from "../schemas"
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

// Kategorie-liście z kategorią nadrzędną do pola kategorii formularza produktu (R9).
export async function listLeafCategories(): Promise<productRepository.LeafCategory[]> {
  return productRepository.findLeafCategories()
}

// Produkt do strony edycji w panelu (R4): `get*` rzuca `notFound()` dla nieznanego id i dla id, które nie jest UUID
// (baza nie dostaje wtedy zapytania), RSC bez try/catch.
export async function getProductForAdmin(
  id: string,
): Promise<productRepository.AdminProductDetail> {
  if (!z.uuid().safeParse(id).success) notFound()
  const product = await productRepository.findByIdForAdmin(id)
  if (!product) notFound()
  return product
}

// Tworzy produkt z wariantami (R23, R24, D11): zajęty slug to błąd przy `slug` (ma pierwszeństwo), inaczej zajęty SKU
// to błąd przy pierwszym wariancie, który go niesie; w obu przypadkach nic nie zostaje zapisane. Zwraca id produktu (R27).
export async function createProduct(values: ProductFormValues): Promise<{ id: string }> {
  // Nowy produkt nie ma zapisanych obrazków, więc id na liście jest zawsze obce (R9.2). Nowy obrazek `{url, key}` musi
  // pochodzić z naszej aplikacji UploadThing (appId z `UPLOADTHING_TOKEN`): obcy host, niezgodny klucz albo brak tokena
  // to PRODUCT_IMAGES_INVALID przed jakimkolwiek zapisem (R8.1-R8.3).
  const invalid = values.images.some(
    (image) => typeof image === "string" || !isOwnUfsImage(image, env.UPLOADTHING_TOKEN),
  )
  if (invalid) throw AppErrors.productImagesInvalid()
  const result = await productRepository.createWithVariants(values)
  if (result.status === "created") return { id: result.id }
  if (result.slugTaken) throw AppErrors.productSlugTaken()
  const index = values.variants.findIndex((v) => result.takenSkus.includes(v.sku))
  throw AppErrors.variantSkuTaken(index)
}

// Zapisuje edycję produktu o danym id (R23, R24, D11): konflikt jak przy tworzeniu (slug ma pierwszeństwo, SKU przy
// pierwszym wariancie, który go niesie), nic nie zostaje zapisane. Brak produktu (albo wariantu spoza niego) to `notFound()`.
export async function updateProduct(
  id: string,
  values: ProductFormValues,
): Promise<{ id: string }> {
  // Nowy obrazek `{url, key}` musi pochodzić z naszej aplikacji UploadThing (appId z `UPLOADTHING_TOKEN`): obcy host,
  // niezgodny klucz albo brak tokena to PRODUCT_IMAGES_INVALID przed jakimkolwiek zapisem (R7, R8.1-R8.3).
  const foreign = values.images.some(
    (image) => typeof image !== "string" && !isOwnUfsImage(image, env.UPLOADTHING_TOKEN),
  )
  if (foreign) throw AppErrors.productImagesInvalid()
  const result = await productRepository.updateWithVariants(id, values)
  if (result.status === "not-found") notFound()
  if (result.status === "invalid-images") throw AppErrors.productImagesInvalid()
  if (result.status === "updated") {
    // Zapis jest już w bazie: pliki zdjętych obrazków sprząta UploadThing po fakcie, a jego błąd nie psuje zapisu (R12).
    await deleteUploadThingFiles(result.removedUploadKeys)
    return { id }
  }
  if (result.slugTaken) throw AppErrors.productSlugTaken()
  const index = values.variants.findIndex((v) => result.takenSkus.includes(v.sku))
  throw AppErrors.variantSkuTaken(index)
}
