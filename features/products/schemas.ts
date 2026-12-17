import { z } from "zod"

// Atrybuty wariantu są **discriminated union** po `categoryType` (na poziomie aplikacji —
// kolumna `ProductVariant.attributes` w DB to JSONB). Dzięki dyskryminatorowi:
// 1. seed/admin panel/API validuje atrybuty zgodnie z faktyczną kategorią produktu,
// 2. TS w konsumencie (np. ProductCard) zna pełen kształt po `if (attrs.categoryType === "...")`,
// 3. dodanie kategorii = dorzucenie schematu + dorzucenie wpisu do mapowania niżej.
//
// Słownik kolorów trzymamy luźno (`string`) — nie chcę enuma żeby nie blokować przyszłych
// kategorii kolorystycznych. SKU/cena/stock są w kolumnach tabelarycznych, nie w `attributes`.

const keyboardAttrs = z.object({
  categoryType: z.literal("keyboard"),
  layout: z.enum(["60", "65", "75", "TKL", "Full"]),
  switch: z.enum(["Brown", "Blue", "Red", "Silent"]),
  color: z.string().min(1),
})

const mouseAttrs = z.object({
  categoryType: z.literal("mouse"),
  connectivity: z.enum(["wireless", "wired"]),
  dpi: z.enum(["800", "1600", "3200", "8000", "16000", "26000"]),
  color: z.string().min(1),
})

const headphonesAttrs = z.object({
  categoryType: z.literal("headphones"),
  connectivity: z.enum(["wireless", "wired", "USB"]),
  driverSize: z.enum(["32mm", "40mm", "50mm", "60mm"]),
  color: z.string().min(1),
})

const microphoneAttrs = z.object({
  categoryType: z.literal("microphone"),
  connectivity: z.enum(["USB", "XLR"]),
  pattern: z.enum(["cardioid", "omnidirectional", "bidirectional"]),
  color: z.string().min(1),
})

const monitorAttrs = z.object({
  categoryType: z.literal("monitor"),
  diagonal: z.string().regex(/^\d+(\.\d+)?$/), // np. "27", "27.5"
  refreshRate: z.enum(["60Hz", "75Hz", "144Hz", "165Hz", "240Hz"]),
  panel: z.enum(["IPS", "VA", "TN", "OLED"]),
})

const driveAttrs = z.object({
  categoryType: z.literal("drive"),
  capacity: z.enum(["256GB", "512GB", "1TB", "2TB", "4TB"]),
  interface: z.enum(["SATA", "NVMe", "USB-A", "USB-C"]),
})

const cableAttrs = z.object({
  categoryType: z.literal("cable"),
  length: z.enum(["0.5m", "1m", "1.5m", "2m", "3m", "5m"]),
  color: z.string().min(1),
  standard: z.string().min(1), // USB-C, USB-A, Lightning, HDMI, DisplayPort itp.
})

const chairAttrs = z.object({
  categoryType: z.literal("chair"),
  color: z.string().min(1),
  armrests: z.enum(["fixed", "2D", "3D", "4D"]),
})

const deskAccessoriesAttrs = z.object({
  categoryType: z.literal("deskAccessories"),
  color: z.string().min(1),
  type: z.enum([
    "laptop-stand",
    "cable-organizer",
    "desk-lamp",
    "monitor-arm",
    "desk-mat",
    "headphone-stand",
  ]),
})

const apparelAttrs = z.object({
  categoryType: z.literal("apparel"),
  size: z.enum(["XS", "S", "M", "L", "XL", "XXL"]),
  color: z.string().min(1),
})

export const productSortSchema = z.enum(["newest", "price-asc", "price-desc"])
export type ProductSort = z.infer<typeof productSortSchema>

// Filtr wielokrotnego wyboru z URL-a: brak parametru, pojedyncza wartość (`?brand=A`) albo parametr
// powtórzony (`?brand=A&brand=B`) → zawsze tablica bez pustych wartości i duplikatów.
const multiValueSchema = z
  .preprocess(
    (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]),
    z.array(z.string().trim()).transform((values) => [...new Set(values.filter(Boolean))]),
  )
  .catch([])

// Pusty parametr (`?priceMax=`) to brak granicy; bez tego coerce zamieniłoby "" na 0.
const priceBoundSchema = z
  .preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.coerce.number().min(0).optional(),
  )
  .catch(undefined)

export const listProductsSchema = z.object({
  category: multiValueSchema, // slugi liści, np. ["keyboards", "mice"]
  brand: multiValueSchema,
  priceMin: priceBoundSchema,
  priceMax: priceBoundSchema,
  inStock: z.preprocess((v) => v === "true" || v === "1" || v === true, z.boolean()),
  page: z.coerce.number().int().min(1).catch(1),
  sort: productSortSchema.catch("newest"),
})
export type ListProductsFilters = z.infer<typeof listProductsSchema>

export const variantAttributesSchema = z.discriminatedUnion("categoryType", [
  keyboardAttrs,
  mouseAttrs,
  headphonesAttrs,
  microphoneAttrs,
  monitorAttrs,
  driveAttrs,
  cableAttrs,
  chairAttrs,
  deskAccessoriesAttrs,
  apparelAttrs,
])

export type VariantAttributes = z.infer<typeof variantAttributesSchema>
export type CategoryType = VariantAttributes["categoryType"]

// Mapowanie `categoryType` (klucz dyskryminatora w atrybutach wariantu) → slug kategorii liść
// w DB (po angielsku, ADR-014). Liczba mnoga, bo URL-e są np. `/shop/keyboards`. Używane
// w seedzie (do wstawienia `categoryId` zgodnego z typem wariantu) oraz w admin panelu.
export const CATEGORY_TYPE_TO_SLUG: Record<CategoryType, string> = {
  keyboard: "keyboards",
  mouse: "mice",
  headphones: "headphones",
  microphone: "microphones",
  monitor: "monitors",
  drive: "drives",
  cable: "cables",
  chair: "chairs",
  deskAccessories: "desk-accessories",
  apparel: "t-shirts",
}

// Mapowanie odwrotne — slug liścia → categoryType. Przyda się gdy mamy produkt z bazy i chcemy
// zawęzić typ atrybutów wariantu przez TS. Generujemy z `CATEGORY_TYPE_TO_SLUG` żeby trzymać
// single source of truth (zmiana w jednym miejscu propaguje obie strony).
export const CATEGORY_SLUG_TO_TYPE = Object.fromEntries(
  Object.entries(CATEGORY_TYPE_TO_SLUG).map(([type, slug]) => [slug, type as CategoryType]),
) as Record<string, CategoryType>

// --- Formularz produktu admina (R9, R12, R14-R20, R31) ---

const MAX_PRICE = 99999.99

// Cena brutto jako tekst z przecinkiem lub kropką (D8), do 2 miejsc po przecinku; wynik to kanoniczny
// ciąg z kropką i dwoma miejscami ("99,9" → "99.90"), tak jak trafia do kolumny Decimal(10,2) (R17, R18).
export const priceSchema = z
  .string()
  .trim()
  .regex(/^\d+([.,]\d{1,2})?$/)
  .transform((value) => Number(value.replace(",", ".")).toFixed(2))
  .pipe(
    z.string().superRefine((value, ctx) => {
      const amount = Number(value)
      if (amount <= 0 || amount > MAX_PRICE) ctx.addIssue({ code: "custom" })
    }),
  )

// Wariant z formularza. `id` niesie tylko wariant już zapisany (edycja); atrybuty niosą własny
// `categoryType` (dyskryminator), więc walidacja per typ kategorii zostaje w `variantAttributesSchema`.
export const productVariantFormSchema = z.object({
  id: z.uuid().optional(),
  sku: z
    .string()
    .min(3)
    .max(40)
    .regex(/^[A-Z0-9-]+$/),
  price: priceSchema,
  stock: z.number().int().min(0).max(99999),
  attributes: variantAttributesSchema,
})

// Własny kod błędu (POZIOM 2 kaskady), ten sam co zajęty SKU w bazie (D11). Powtórzony SKU w formularzu: błąd przy drugim i każdym kolejnym wystąpieniu, nie przy pierwszym (R16).
const DUPLICATE_SKU_MESSAGE = JSON.stringify({ code: "VARIANT_SKU_TAKEN" })

// Limit obrazków produktu (D4) i ten sam kod błędu co odrzucone obrazki w akcji zapisu.
const MAX_IMAGES = 10
const IMAGES_INVALID_MESSAGE = JSON.stringify({ code: "PRODUCT_IMAGES_INVALID" })

// Nowy obrazek z UploadThing. `custom` zamiast `object`, żeby każdy zły kształt dawał jeden błąd przy `images.{n}`,
// a nie przy jego polu (`images.{n}.key`): formularz pokazuje tylko błąd pola `images`.
const newProductImageSchema = z
  .custom<{
    url: string
    key: string
  }>(
    (value) =>
      typeof value === "object" &&
      value !== null &&
      "url" in value &&
      "key" in value &&
      z.url().safeParse(value.url).success &&
      typeof value.key === "string" &&
      value.key !== "",
  )
  .transform(({ url, key }) => ({ url, key }))

const productImageInputSchema = z.union([z.uuid(), newProductImageSchema])

export const productFormSchema = z.object({
  name: z.string().trim().min(3).max(120),
  slug: z
    .string()
    .min(3)
    .max(120)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  categoryId: z.uuid(),
  // Pusta marka (także z samych spacji) zapisuje się jako null (R31).
  brand: z
    .string()
    .trim()
    .max(60)
    .nullish()
    .transform((value) => value || null),
  description: z.string().trim().min(20).max(5000),
  isActive: z.boolean(),
  // Obrazki produktu w kolejności z siatki w formularzu: id zapisanego obrazka albo nowy obrazek `{url, key}` z UploadThing
  // (R7). Tu tylko kształt: że url i key należą do naszej aplikacji UploadThing, sprawdza serwis na serwerze, bo token
  // nie istnieje w przeglądarce (R8.1-R8.3). Pole jest wymagane: brak listy to błąd, nie pusta lista, bo pusta lista kasuje
  // obrazki produktu (R10). Najwyżej 10 elementów, błąd z kodem PRODUCT_IMAGES_INVALID (R8.4).
  images: z.array(productImageInputSchema).max(MAX_IMAGES, { message: IMAGES_INVALID_MESSAGE }),
  variants: z
    .array(productVariantFormSchema)
    .min(1)
    .superRefine((variants, ctx) => {
      const seen = new Set<string>()
      variants.forEach((variant, index) => {
        if (seen.has(variant.sku)) {
          ctx.addIssue({ code: "custom", path: [index, "sku"], message: DUPLICATE_SKU_MESSAGE })
        }
        seen.add(variant.sku)
      })
    }),
})

export type ProductFormInput = z.input<typeof productFormSchema>
export type ProductFormValues = z.output<typeof productFormSchema>
