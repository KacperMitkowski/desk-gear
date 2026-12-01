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
