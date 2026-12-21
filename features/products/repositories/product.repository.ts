import { prisma } from "@/lib/db/prisma"
import type { Prisma } from "@/lib/generated/prisma"
import { toMoney, type Money } from "@/lib/money/types"

import {
  findRatingsByProducts,
  type ProductRating,
} from "@/features/reviews/repositories/review.repository"
import { DEFAULT_ADMIN_PRODUCT_SORT, type AdminProductSort } from "../admin-product-filters"
import { PAGINATION_SIZE } from "../constants"
import {
  CATEGORY_SLUG_TO_TYPE,
  type ListProductsFilters,
  type ProductFormValues,
  type VariantAttributes,
  variantAttributesSchema,
} from "../schemas"

// DTO pod kartę produktu (PLP). Repozytorium mapuje `Prisma.Decimal` → `Money` (string) tutaj,
// żeby surowy Decimal nie wyciekał do warstwy UI (RSC/komponenty serializują tylko prymitywy).
export type ProductListItem = {
  id: string
  slug: string
  name: string
  brand: string | null
  isFeatured: boolean
  primaryImage: { path: string; alt: string } | null
  priceFrom: Money // min(priceGross) ze wszystkich wariantów produktu ("cena od")
  inStock: boolean // czy jakikolwiek wariant ma stockQuantity > 0
  rating: ProductRating | null // średnia i liczba opinii (R9.3); null dla produktu bez opinii (R10)
}

// Kształt produktu zaciąganego z DB (where + include) — wspólny dla obu ścieżek sortowania.
type ProductRow = Prisma.ProductGetPayload<{
  include: {
    images: { where: { isPrimary: true }; take: 1 }
    variants: { select: { priceGross: true; stockQuantity: true } }
  }
}>

// Buduje filtr na wariantach: cena (gte/lte) + dostępność. Łączymy w jeden `some`, żeby TEN SAM
// wariant spełniał oba warunki ("pokaż produkty mające dostępny wariant w tym przedziale cen").
function buildVariantFilter(filters: ListProductsFilters): Prisma.ProductVariantWhereInput {
  const variant: Prisma.ProductVariantWhereInput = {}
  const price: Prisma.DecimalFilter = {}
  if (filters.priceMin !== undefined) price.gte = filters.priceMin
  if (filters.priceMax !== undefined) price.lte = filters.priceMax
  if (Object.keys(price).length > 0) variant.priceGross = price
  if (filters.inStock) variant.stockQuantity = { gt: 0 }
  return variant
}

// Na liście są tylko aktywne produkty z co najmniej jednym wariantem: bez wariantu nie ma ceny "od".
const LISTED = { isActive: true, variants: { some: {} } } satisfies Prisma.ProductWhereInput

// Czy produkt o danym id jest aktywny i ma co najmniej jeden wariant (jak na liście produktów); stan magazynu
// nie rozstrzyga. Nieistniejące id to false.
export async function isProductListed(productId: string): Promise<boolean> {
  const count = await prisma.product.count({ where: { id: productId, ...LISTED } })
  return count > 0
}

function buildWhere(filters: ListProductsFilters): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {
    ...LISTED,
    variants: { some: buildVariantFilter(filters) },
  }
  if (filters.category.length > 0) where.category = { slug: { in: filters.category } }
  if (filters.brand.length > 0) where.brand = { in: filters.brand }
  return where
}

function toListItem(p: ProductRow, rating: ProductRating | null): ProductListItem {
  const primary = p.images[0] ?? null
  // "Cena od" = najtańszy wariant. Porównujemy po Number (ceny mają 2 miejsca, bezpieczne),
  // a do `toMoney` przekazujemy Decimal (canonical X.YY). Wariant zawsze istnieje (patrz LISTED).
  const cheapest = p.variants.reduce((min, v) =>
    Number(v.priceGross) < Number(min.priceGross) ? v : min,
  )

  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    isFeatured: p.isFeatured,
    primaryImage: primary ? { path: primary.path, alt: primary.alt } : null,
    priceFrom: toMoney(cheapest.priceGross),
    inStock: p.variants.some((v) => v.stockQuantity > 0),
    rating,
  }
}

// Pozycje listy z oceną: średnia i liczba opinii produktów strony jednym zapytaniem grupującym (D7, R11).
async function toListItemsWithRatings(rows: ProductRow[]): Promise<ProductListItem[]> {
  const ratings = await findRatingsByProducts(rows.map((p) => p.id))
  return rows.map((p) => toListItem(p, ratings.get(p.id) ?? null))
}

// Dołączane do produktu pod kartę listy (zdjęcie główne i warianty do ceny „od”); używa też lista życzeń.
export const LIST_INCLUDE = {
  images: { where: { isPrimary: true }, take: 1 },
  variants: { select: { priceGross: true, stockQuantity: true } },
} satisfies Prisma.ProductInclude

// Produkt z wiersza bazy jako pozycja listy albo null, gdy nie jest na liście produktów (wyłączony albo bez
// wariantów, jak warunek `LISTED`): lista życzeń pokazuje i takie produkty, ale bez ceny i linku.
export function toListItemIfListed(p: ProductRow): ProductListItem | null {
  if (!p.isActive || p.variants.length === 0) return null
  return toListItem(p, null)
}

export async function findMany(
  filters: ListProductsFilters,
): Promise<{ items: ProductListItem[]; total: number }> {
  const where = buildWhere(filters)
  const skip = (filters.page - 1) * PAGINATION_SIZE

  // Sortowanie po cenie "od" nie ma prostej kolumny w DB (to min z wariantów), więc dla `price-*`
  // pobieramy wszystkie pasujące produkty, liczymy `priceFrom` i sortujemy/stronicujemy w pamięci.
  // Dla `newest` używamy natywnego `orderBy` + skip/take (wydajne).
  // TODO(perf): przy dużym wolumenie przejść na SQL agregat (min(price_gross)) lub kolumnę
  // wyliczaną — przy obecnym seedzie (kilkadziesiąt produktów) in-memory sort jest akceptowalny.
  if (filters.sort === "newest") {
    const [rows, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: LIST_INCLUDE,
        // `id` rozstrzyga remisy: bez tego produkty z równym createdAt mogą się powtarzać między stronami.
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        skip,
        take: PAGINATION_SIZE,
      }),
      prisma.product.count({ where }),
    ])
    return { items: await toListItemsWithRatings(rows), total }
  }

  // Sortowanie w JS jest stabilne, więc `orderBy: id` rozstrzyga remisy cenowe.
  const rows = await prisma.product.findMany({
    where,
    include: LIST_INCLUDE,
    orderBy: { id: "asc" },
  })
  // Oceny dociągamy dopiero dla produktów bieżącej strony, nie dla wszystkich pasujących.
  const items = rows.map((p) => toListItem(p, null))
  items.sort((a, b) =>
    filters.sort === "price-asc"
      ? Number(a.priceFrom) - Number(b.priceFrom)
      : Number(b.priceFrom) - Number(a.priceFrom),
  )
  const pageItems = items.slice(skip, skip + PAGINATION_SIZE)
  const ratings = await findRatingsByProducts(pageItems.map((item) => item.id))
  return {
    items: pageItems.map((item) => ({ ...item, rating: ratings.get(item.id) ?? null })),
    total: items.length,
  }
}

// Opcje do sidebara filtrów: kategorie-liście, które mają aktywne produkty, oraz lista marek.
// Liczone osobno od listy produktów (nie zależą od aktualnych filtrów — to pełen słownik wyboru).
export async function getFilterOptions(): Promise<{
  categories: { slug: string; name: string }[]
  brands: string[]
}> {
  const [categories, brandRows] = await Promise.all([
    prisma.category.findMany({
      where: { products: { some: LISTED } },
      select: { slug: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.product.findMany({
      where: { ...LISTED, brand: { not: null } },
      select: { brand: true },
      distinct: ["brand"],
      orderBy: { brand: "asc" },
    }),
  ])

  return {
    categories,
    brands: brandRows.map((row) => row.brand).filter((b): b is string => b !== null),
  }
}

// DTO strony produktu (PDP): id, slug, nazwa, marka, opis, aktywność, warianty (SKU, stan, cena jako Money)
// (atrybuty sparsowane przez `variantAttributesSchema`) i zdjęcia (główne pierwsze, reszta wg position).
export type ProductDetail = {
  id: string
  slug: string
  name: string
  brand: string | null
  description: string
  isActive: boolean
  variants: {
    id: string
    sku: string
    stock: number
    price: Money
    attributes: VariantAttributes
  }[]
  images: { path: string; alt: string }[]
}

// Produkt o danym slugu albo null, gdy takiego slugu nie ma. `attributes` wariantu niezgodne ze schematem
// to błąd danych (R13): `parse` rzuca, a strona pokazuje wspólny error.tsx. Zwraca też produkt nieaktywny i bez
// wariantów: o tym, że ich nie pokazujemy (404), decyduje serwis.
export async function findBySlug(slug: string): Promise<ProductDetail | null> {
  const product = await prisma.product.findFirst({
    where: { slug },
    include: {
      variants: {
        select: { id: true, sku: true, stockQuantity: true, priceGross: true, attributes: true },
      },
      // Główne zdjęcie pierwsze, potem wg position; `id` rozstrzyga remisy, żeby kolejność była stała.
      images: { orderBy: [{ isPrimary: "desc" }, { position: "asc" }, { id: "asc" }] },
    },
  })
  if (!product) return null

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    brand: product.brand,
    description: product.description,
    isActive: product.isActive,
    // Decimal → Money tutaj: surowy Decimal nie może trafić do warstwy UI. Wariantów nieaktywnego produktu
    // nie parsujemy: i tak daje 404 (R9 przed R13), a błąd danych zdradziłby, że produkt istnieje.
    variants: product.isActive
      ? product.variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          stock: v.stockQuantity,
          price: toMoney(v.priceGross),
          attributes: variantAttributesSchema.parse(v.attributes),
        }))
      : [],
    images: product.images.map((i) => ({ path: i.path, alt: i.alt })),
  }
}

// Wiersz listy produktów w panelu admina (R2): kategoria, marka, liczba wariantów, najniższa i najwyższa cena brutto
// wariantu (Money; null dla produktu bez wariantów), suma stanów wariantów i status.
export type AdminProductListItem = {
  id: string
  name: string
  category: string
  brand: string | null
  variantCount: number
  priceFrom: Money | null
  priceTo: Money | null
  stock: number
  isActive: boolean
  createdAt: Date
}

// Prisma buduje z `contains` wzorzec ILIKE, w którym „%” i „_” są znakami wieloznacznymi, a „\” znakiem ucieczki:
// poprzedzamy je „\”, żeby szukany tekst znaczył dokładnie siebie (jak na liście zamówień admina).
function escapeLikePattern(text: string): string {
  return text.replace(/[\\%_]/g, "\\$&")
}

// Strona listy admina: wszystkie produkty, także wyłączone i bez wariantów (w odróżnieniu od PLP), od najnowszego;
// `id` rozstrzyga remisy `createdAt`, żeby produkty nie powtarzały się między stronami. `search` zawęża do produktów,
// których nazwa, slug lub SKU któregokolwiek wariantu zawiera ten tekst, bez względu na wielkość liter (R3, D2);
// `categoryId` zostawia produkty tej kategorii, `isActive` tylko aktywne albo tylko wyłączone (R5); filtry się
// łączą (AND), a `total` liczy tylko pasujące produkty. `sort` (R4, D3) to kolumna i kierunek: po nazwie i dacie
// utworzenia sortuje baza, po łącznym stanie (suma stanów wariantów, której Prisma nie umie sortować) pobieramy
// pasujące produkty i sortujemy w pamięci, jak PLP po cenie; `id` rosnąco rozstrzyga remisy, więc produkty nie
// powtarzają się między stronami. Bez `sort` najnowsze najpierw.
export async function findManyForAdmin(options: {
  skip: number
  take: number
  search?: string
  categoryId?: string
  isActive?: boolean
  sort?: AdminProductSort
}): Promise<{ items: AdminProductListItem[]; total: number }> {
  const where: Prisma.ProductWhereInput = {}
  if (options.search) {
    const contains = { contains: escapeLikePattern(options.search), mode: "insensitive" } as const
    where.OR = [{ name: contains }, { slug: contains }, { variants: { some: { sku: contains } } }]
  }
  if (options.categoryId) where.categoryId = options.categoryId
  if (options.isActive !== undefined) where.isActive = options.isActive
  const sort = options.sort ?? DEFAULT_ADMIN_PRODUCT_SORT
  const select = {
    id: true,
    name: true,
    brand: true,
    isActive: true,
    createdAt: true,
    category: { select: { name: true } },
    variants: { select: { priceGross: true, stockQuantity: true } },
  } satisfies Prisma.ProductSelect
  const stockSort = sort === "stock-asc" || sort === "stock-desc"
  let rows: Prisma.ProductGetPayload<{ select: typeof select }>[]
  let total: number
  if (stockSort) {
    const all = await prisma.product.findMany({ where, select })
    const stockOf = (p: (typeof all)[number]) =>
      p.variants.reduce((sum, v) => sum + v.stockQuantity, 0)
    const direction = sort === "stock-asc" ? 1 : -1
    all.sort(
      (a, b) => direction * (stockOf(a) - stockOf(b)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    )
    rows = all.slice(options.skip, options.skip + options.take)
    total = all.length
  } else {
    const direction = sort.endsWith("-asc") ? "asc" : "desc"
    const column = sort.startsWith("name") ? "name" : "createdAt"
    ;[rows, total] = await Promise.all([
      prisma.product.findMany({
        where,
        select,
        orderBy: [{ [column]: direction }, { id: "asc" }],
        skip: options.skip,
        take: options.take,
      }),
      prisma.product.count({ where }),
    ])
  }

  const items = rows.map((p): AdminProductListItem => {
    // Ceny mają 2 miejsca, więc porównanie po Number jest bezpieczne (jak „cena od” na PLP); do `toMoney` idzie Decimal.
    const cheapest = p.variants.reduce<(typeof p.variants)[number] | null>(
      (min, v) => (!min || Number(v.priceGross) < Number(min.priceGross) ? v : min),
      null,
    )
    const dearest = p.variants.reduce<(typeof p.variants)[number] | null>(
      (max, v) => (!max || Number(v.priceGross) > Number(max.priceGross) ? v : max),
      null,
    )
    return {
      id: p.id,
      name: p.name,
      category: p.category.name,
      brand: p.brand,
      variantCount: p.variants.length,
      priceFrom: cheapest ? toMoney(cheapest.priceGross) : null,
      priceTo: dearest ? toMoney(dearest.priceGross) : null,
      stock: p.variants.reduce((sum, v) => sum + v.stockQuantity, 0),
      isActive: p.isActive,
      createdAt: p.createdAt,
    }
  })
  return { items, total }
}

// Kategoria-liść z kategorią nadrzędną (R9): `slug` wskazuje typ atrybutów wariantu, `parent` grupę w polu kategorii.
export type LeafCategory = {
  id: string
  name: string
  slug: string
  parent: { id: string; name: string } | null
}

// Kategorie do filtra listy admina (R5) i do formularza produktu (R9): tylko liście, czyli kategorie z typem (slug
// z `CATEGORY_SLUG_TO_TYPE`), a nie działy nadrzędne, każda z kategorią nadrzędną; od A do Z. Także te bez produktów,
// bo admin może filtrować po pustej kategorii i dodać do niej produkt.
export async function findLeafCategories(): Promise<LeafCategory[]> {
  return prisma.category.findMany({
    where: { slug: { in: Object.keys(CATEGORY_SLUG_TO_TYPE) } },
    select: { id: true, name: true, slug: true, parent: { select: { id: true, name: true } } },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  })
}

// Produkt do formularza edycji w panelu (R4, R13, R18): kategoria i warianty (id, SKU, cena jako Money, stan i atrybuty
// sparsowane przez `variantAttributesSchema`), także dla produktu wyłączonego i bez wariantów.
export type AdminProductDetail = {
  id: string
  slug: string
  name: string
  brand: string | null
  description: string
  isActive: boolean
  category: { id: string; name: string }
  // Obrazki produktu w kolejności zapisu (`position` rosnąco), do siatki miniatur w formularzu (R1, R2).
  images: { id: string; path: string }[]
  variants: {
    id: string
    sku: string
    price: Money
    stock: number
    attributes: VariantAttributes
  }[]
}

// Produkt o danym id albo null, gdy takiego id nie ma. `attributes` wariantu niezgodne ze schematem to błąd danych:
// `parse` rzuca, a strona pokazuje wspólny error.tsx panelu (R5). Warianty od SKU A do Z, żeby kolejność była stała.
export async function findByIdForAdmin(id: string): Promise<AdminProductDetail | null> {
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      category: { select: { id: true, name: true } },
      variants: {
        select: { id: true, sku: true, stockQuantity: true, priceGross: true, attributes: true },
        orderBy: [{ sku: "asc" }, { id: "asc" }],
      },
      // Para (produkt, position) nie jest unikalna, więc `id` rozstrzyga remisy i kolejność jest stała.
      images: { select: { id: true, path: true }, orderBy: [{ position: "asc" }, { id: "asc" }] },
    },
  })
  if (!product) return null

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    brand: product.brand,
    description: product.description,
    isActive: product.isActive,
    category: product.category,
    images: product.images,
    variants: product.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      price: toMoney(v.priceGross),
      stock: v.stockQuantity,
      attributes: variantAttributesSchema.parse(v.attributes),
    })),
  }
}

// Wynik zapisu produktu przez admina: utworzony (id) albo konflikt z unikalnością w bazie (R24, D11). `takenSkus`
// to SKU z formularza, które już są w bazie.
export type CreateProductResult =
  | { status: "created"; id: string }
  | { status: "conflict"; slugTaken: boolean; takenSkus: string[] }

// Slug i SKU z formularza, które już istnieją w bazie. `client` to transakcja albo sam `prisma`.
async function findTaken(
  client: Pick<Prisma.TransactionClient, "product" | "productVariant">,
  slug: string,
  skus: string[],
): Promise<{ slugTaken: boolean; takenSkus: string[] }> {
  const [product, variants] = await Promise.all([
    client.product.findUnique({ where: { slug }, select: { id: true } }),
    client.productVariant.findMany({ where: { sku: { in: skus } }, select: { sku: true } }),
  ])
  return { slugTaken: product !== null, takenSkus: variants.map((v) => v.sku) }
}

// Kod P2002 sprawdzany po polu `code` (jak w cart.service), bo instanceof bywa zawodny pod HMR.
function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002"
}

// Obrazki nowego produktu (R9.1): każdy element listy to nowy obrazek `{url, key}` (id odrzucił wcześniej serwis, R9.2),
// zapisany jak w `saveImages`: `path` = url, `uploadKey` = key, `position` 0..n-1 w kolejności listy bez powtórzonego
// klucza, `isPrimary` tylko pierwszy, `alt` „{nazwa}, zdjęcie {n}”.
async function createImages(
  tx: Pick<Prisma.TransactionClient, "productImage">,
  productId: string,
  values: ProductFormValues,
): Promise<void> {
  const seen = new Set<string>()
  const items = values.images.filter((image): image is Exclude<typeof image, string> => {
    if (typeof image === "string" || seen.has(image.key)) return false
    seen.add(image.key)
    return true
  })
  if (items.length === 0) return
  await tx.productImage.createMany({
    data: items.map((image, index) => ({
      productId,
      path: image.url,
      uploadKey: image.key,
      position: index,
      isPrimary: index === 0,
      alt: `${values.name}, zdjęcie ${index + 1}`,
    })),
  })
}

// Tworzy produkt razem z wariantami i obrazkami w jednej transakcji (R23, R9.1): zajęty slug albo SKU kończy się konfliktem i niczym
// w bazie (R24). Zajętość sprawdzamy przed zapisem; gdy kolizję wyprzedzi równoległy zapis (P2002), sprawdzamy ją
// ponownie i zwracamy konflikt, a nierozpoznany P2002 przepuszczamy dalej.
export async function createWithVariants(values: ProductFormValues): Promise<CreateProductResult> {
  const skus = values.variants.map((v) => v.sku)
  try {
    return await prisma.$transaction(async (tx): Promise<CreateProductResult> => {
      const taken = await findTaken(tx, values.slug, skus)
      if (taken.slugTaken || taken.takenSkus.length > 0) return { status: "conflict", ...taken }
      const product = await tx.product.create({
        data: {
          slug: values.slug,
          name: values.name,
          description: values.description,
          brand: values.brand,
          categoryId: values.categoryId,
          isActive: values.isActive,
          variants: {
            create: values.variants.map((v) => ({
              sku: v.sku,
              priceGross: v.price,
              stockQuantity: v.stock,
              attributes: v.attributes,
            })),
          },
        },
        select: { id: true },
      })
      await createImages(tx, product.id, values)
      return { status: "created", id: product.id }
    })
  } catch (error) {
    if (!isUniqueViolation(error)) throw error
    const taken = await findTaken(prisma, values.slug, skus)
    if (!taken.slugTaken && taken.takenSkus.length === 0) throw error
    return { status: "conflict", ...taken }
  }
}

// Wynik zapisu edycji produktu: zapisany, konflikt z unikalnością (R24, D11) albo brak produktu (lub wariantu spoza
// tego produktu), o który prosi formularz, albo lista obrazków z obrazkiem spoza produktu (R11).
export type UpdateProductResult =
  | { status: "updated"; removedUploadKeys: string[] }
  | { status: "invalid-images" }
  | { status: "conflict"; slugTaken: boolean; takenSkus: string[] }
  | { status: "not-found" }

// Slug zajęty przez inny produkt i SKU z formularza zajęte przez inny wariant: wariant wysłany z własnym `id` może
// zachować własny SKU, więc SKU tego samego wariantu nie jest zajęte.
async function findTakenByOthers(
  client: Pick<Prisma.TransactionClient, "product" | "productVariant">,
  productId: string,
  values: ProductFormValues,
): Promise<{ slugTaken: boolean; takenSkus: string[] }> {
  const [product, variants] = await Promise.all([
    client.product.findFirst({
      where: { slug: values.slug, id: { not: productId } },
      select: { id: true },
    }),
    client.productVariant.findMany({
      where: { sku: { in: values.variants.map((v) => v.sku) } },
      select: { id: true, sku: true },
    }),
  ])
  const ownSku = new Set(values.variants.flatMap((v) => (v.id ? [`${v.id}:${v.sku}`] : [])))
  return {
    slugTaken: product !== null,
    takenSkus: variants.filter((v) => !ownSku.has(`${v.id}:${v.sku}`)).map((v) => v.sku),
  }
}

// Obrazki produktu z listy `values.images` (R6.1, R7-R10): lista jest ostateczna, więc zapisany obrazek spoza niej jest
// usuwany (R10.1), a pozostałe dostają `position` 0..n-1 w kolejności listy, `isPrimary` tylko pierwszy (R7) i `alt`
// „{nazwa}, zdjęcie {n}” (R8). Najpierw zdejmujemy `isPrimary` ze wszystkich, bo baza dopuszcza jeden obrazek główny
// na produkt, a nowy główny bywa zapisywany przed starym. Id spoza produktu odrzuca wcześniej `updateWithVariants` (R11),
// więc tu każde id z listy jest zapisanym obrazkiem produktu. Nowy obrazek `{url, key}` (R7) trafia jako nowy wiersz
// z `path` = url i `uploadKey` = key, na swojej pozycji z listy; adres sprawdził już serwis. Zwraca `uploadKey` usuniętych
// obrazków (R12.1): pliki w UploadThing sprząta po zapisie serwis; obrazki z seeda nie mają klucza (R12.3).
async function saveImages(
  tx: Pick<Prisma.TransactionClient, "productImage">,
  productId: string,
  values: ProductFormValues,
): Promise<string[]> {
  const stored = await tx.productImage.findMany({
    where: { productId },
    select: { id: true, uploadKey: true },
  })
  const storedIds = new Set(stored.map((image) => image.id))
  // Lista bez powtórzeń: zapisany obrazek raz wg id, nowy raz wg klucza; zapisane id spoza produktu odpadają.
  const seen = new Set<string>()
  const items = values.images.filter((image) => {
    const identity = typeof image === "string" ? image : `new:${image.key}`
    if (seen.has(identity)) return false
    seen.add(identity)
    return typeof image !== "string" || storedIds.has(image)
  })
  const kept = items.filter((image) => typeof image === "string")
  const keptIds = new Set(kept)
  // Klucz wysłany znowu jako nowy obrazek trafia do nowego wiersza, więc jego pliku nie sprzątamy.
  const resentKeys = new Set(
    items.flatMap((image) => (typeof image === "string" ? [] : [image.key])),
  )
  const removedUploadKeys = stored.flatMap((image) =>
    !keptIds.has(image.id) && image.uploadKey !== null && !resentKeys.has(image.uploadKey)
      ? [image.uploadKey]
      : [],
  )
  await tx.productImage.deleteMany({ where: { productId, id: { notIn: kept } } })
  await tx.productImage.updateMany({ where: { productId }, data: { isPrimary: false } })
  for (const [index, image] of items.entries()) {
    const data = {
      position: index,
      isPrimary: index === 0,
      alt: `${values.name}, zdjęcie ${index + 1}`,
    }
    if (typeof image === "string") await tx.productImage.update({ where: { id: image }, data })
    else {
      await tx.productImage.create({
        data: { ...data, productId, path: image.url, uploadKey: image.key },
      })
    }
  }
  return removedUploadKeys
}

// Zapisuje edycję produktu w jednej transakcji (R23): pola produktu bez `isFeatured` (R10), warianty z `id` są
// aktualizowane, bez `id` dodawane, a żaden zapisany wariant nie jest usuwany (D9), obrazki jak w `saveImages`. Zajęty slug albo SKU kończy się
// konfliktem i niczym w bazie (R24); P2002 wyprzedzone przez równoległy zapis traktujemy jak create.
export async function updateWithVariants(
  id: string,
  values: ProductFormValues,
): Promise<UpdateProductResult> {
  try {
    return await prisma.$transaction(async (tx): Promise<UpdateProductResult> => {
      const existing = await tx.product.findUnique({
        where: { id },
        select: { variants: { select: { id: true } }, images: { select: { id: true } } },
      })
      if (!existing) return { status: "not-found" }
      const ownIds = new Set(existing.variants.map((v) => v.id))
      if (values.variants.some((v) => v.id !== undefined && !ownIds.has(v.id))) {
        return { status: "not-found" }
      }
      const ownImageIds = new Set(existing.images.map((image) => image.id))
      if (values.images.some((image) => typeof image === "string" && !ownImageIds.has(image))) {
        return { status: "invalid-images" }
      }

      const taken = await findTakenByOthers(tx, id, values)
      if (taken.slugTaken || taken.takenSkus.length > 0) return { status: "conflict", ...taken }

      await tx.product.update({
        where: { id },
        data: {
          slug: values.slug,
          name: values.name,
          description: values.description,
          brand: values.brand,
          categoryId: values.categoryId,
          isActive: values.isActive,
        },
      })
      for (const v of values.variants) {
        const data = {
          sku: v.sku,
          priceGross: v.price,
          stockQuantity: v.stock,
          attributes: v.attributes,
        }
        if (v.id) await tx.productVariant.update({ where: { id: v.id }, data })
        else await tx.productVariant.create({ data: { ...data, productId: id } })
      }
      const removedUploadKeys = await saveImages(tx, id, values)
      return { status: "updated", removedUploadKeys }
    })
  } catch (error) {
    if (!isUniqueViolation(error)) throw error
    const taken = await findTakenByOthers(prisma, id, values)
    if (!taken.slugTaken && taken.takenSkus.length === 0) throw error
    return { status: "conflict", ...taken }
  }
}
