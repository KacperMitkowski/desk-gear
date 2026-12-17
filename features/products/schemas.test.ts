import { describe, expect, it } from "vitest"

import {
  CATEGORY_SLUG_TO_TYPE,
  CATEGORY_TYPE_TO_SLUG,
  type CategoryType,
  productFormSchema,
  type VariantAttributes,
  variantAttributesSchema,
} from "./schemas"

// Zbiór poprawnych payloadów per categoryType. Trzymamy w jednym miejscu jako referencję dla
// happy-path testów. Gdy ktoś rozszerzy schemat o nowe pole, niech ten test pęknie i niech
// świadomie zaktualizuje fixture-y (oraz seed-owe `generateAttributes` w `prisma/seed.ts`).
const VALID_PAYLOADS: Record<CategoryType, VariantAttributes> = {
  keyboard: { categoryType: "keyboard", layout: "75", switch: "Brown", color: "Czarny" },
  mouse: { categoryType: "mouse", connectivity: "wireless", dpi: "16000", color: "Czarny" },
  headphones: {
    categoryType: "headphones",
    connectivity: "wireless",
    driverSize: "40mm",
    color: "Czarny",
  },
  microphone: {
    categoryType: "microphone",
    connectivity: "USB",
    pattern: "cardioid",
    color: "Czarny",
  },
  monitor: { categoryType: "monitor", diagonal: "27", refreshRate: "144Hz", panel: "IPS" },
  drive: { categoryType: "drive", capacity: "1TB", interface: "NVMe" },
  cable: { categoryType: "cable", length: "1m", color: "Czarny", standard: "USB-C" },
  chair: { categoryType: "chair", color: "Czarny", armrests: "3D" },
  deskAccessories: {
    categoryType: "deskAccessories",
    color: "Czarny",
    type: "laptop-stand",
  },
  apparel: { categoryType: "apparel", size: "M", color: "Czarny" },
}

describe("variantAttributesSchema — happy paths", () => {
  // Pokrywamy każdy wariant z discriminated union. Test pęknie gdy ktoś usunie wariant ze schematu
  // (TS się wkurzy w `VALID_PAYLOADS`) lub gdy zmieni typy pól tak że referencja przestanie pasować.
  it.each(Object.entries(VALID_PAYLOADS))(
    "akceptuje poprawne atrybuty dla categoryType=%s",
    (_categoryType, payload) => {
      const result = variantAttributesSchema.safeParse(payload)
      expect(result.success).toBe(true)
      if (result.success) {
        // Sanity: parsed data ma ten sam `categoryType` co input — discriminator zachowany.
        expect(result.data.categoryType).toBe(payload.categoryType)
      }
    },
  )
})

describe("variantAttributesSchema — discriminator", () => {
  it("odrzuca nieznany categoryType (poza unią)", () => {
    const result = variantAttributesSchema.safeParse({
      categoryType: "spaceship", // celowo poza unią
      color: "Czarny",
    })
    expect(result.success).toBe(false)
  })

  it("odrzuca brak pola categoryType (discriminator wymagany)", () => {
    const result = variantAttributesSchema.safeParse({ color: "Czarny" })
    expect(result.success).toBe(false)
  })
})

// Per-variant rejection tests — wybieramy jedno reprezentatywne pole z każdego wariantu, podajemy
// nielegalną wartość, sprawdzamy że Zod odrzuca. To pokrywa „enum drift" — gdyby ktoś usunął
// wartość z enuma, test pęknie i wymusi aktualizację fixture-ów.

describe("variantAttributesSchema — rejection per variant", () => {
  it("keyboard: odrzuca nieznany layout", () => {
    const result = variantAttributesSchema.safeParse({
      ...VALID_PAYLOADS.keyboard,
      layout: "INVALID",
    })
    expect(result.success).toBe(false)
  })

  it("mouse: odrzuca nieznane connectivity (np. 'bluetooth')", () => {
    const result = variantAttributesSchema.safeParse({
      ...VALID_PAYLOADS.mouse,
      connectivity: "bluetooth",
    })
    expect(result.success).toBe(false)
  })

  it("headphones: odrzuca nieznany driverSize", () => {
    const result = variantAttributesSchema.safeParse({
      ...VALID_PAYLOADS.headphones,
      driverSize: "100mm",
    })
    expect(result.success).toBe(false)
  })

  it("microphone: odrzuca nieznany pattern", () => {
    const result = variantAttributesSchema.safeParse({
      ...VALID_PAYLOADS.microphone,
      pattern: "hypercardioid",
    })
    expect(result.success).toBe(false)
  })

  it("monitor: odrzuca diagonal niezgodny z regex (litery)", () => {
    const result = variantAttributesSchema.safeParse({
      ...VALID_PAYLOADS.monitor,
      diagonal: "twenty-seven",
    })
    expect(result.success).toBe(false)
  })

  it("monitor: akceptuje diagonal z kropką (regex `^\\d+(\\.\\d+)?$`)", () => {
    const result = variantAttributesSchema.safeParse({
      ...VALID_PAYLOADS.monitor,
      diagonal: "27.5",
    })
    expect(result.success).toBe(true)
  })

  it("drive: odrzuca nieznaną capacity (np. '8TB')", () => {
    const result = variantAttributesSchema.safeParse({
      ...VALID_PAYLOADS.drive,
      capacity: "8TB",
    })
    expect(result.success).toBe(false)
  })

  it("cable: odrzuca nieznaną length", () => {
    const result = variantAttributesSchema.safeParse({
      ...VALID_PAYLOADS.cable,
      length: "10m",
    })
    expect(result.success).toBe(false)
  })

  it("cable: akceptuje dowolny `standard` (string, nie enum)", () => {
    // standard jest świadomie string-iem (nie enumem) bo dorzucanie nowych standardów (USB4,
    // Thunderbolt-5) ma być bezbolesne. Test pilnuje że ta swoboda się nie zepsuje.
    const result = variantAttributesSchema.safeParse({
      ...VALID_PAYLOADS.cable,
      standard: "Thunderbolt-5",
    })
    expect(result.success).toBe(true)
  })

  it("chair: odrzuca nieznane armrests", () => {
    const result = variantAttributesSchema.safeParse({
      ...VALID_PAYLOADS.chair,
      armrests: "5D",
    })
    expect(result.success).toBe(false)
  })

  it("deskAccessories: odrzuca nieznany type", () => {
    const result = variantAttributesSchema.safeParse({
      ...VALID_PAYLOADS.deskAccessories,
      type: "coffee-mug",
    })
    expect(result.success).toBe(false)
  })

  it("apparel: odrzuca nieznany size", () => {
    const result = variantAttributesSchema.safeParse({
      ...VALID_PAYLOADS.apparel,
      size: "XXXL",
    })
    expect(result.success).toBe(false)
  })

  it("odrzuca pusty color (z.string().min(1))", () => {
    const result = variantAttributesSchema.safeParse({
      ...VALID_PAYLOADS.keyboard,
      color: "",
    })
    expect(result.success).toBe(false)
  })
})

// Kontrakt mappingów — zmiana w jednym (np. usunięcie wariantu ze schematu) musi propagować się
// na drugi. Test pęknie gdy ktoś doda nowy wariant a zapomni mappingu, lub usunie wariant a
// zostawi sierocy wpis.

describe("CATEGORY_TYPE_TO_SLUG i CATEGORY_SLUG_TO_TYPE", () => {
  const allTypes = Object.keys(VALID_PAYLOADS) as CategoryType[]

  it("CATEGORY_TYPE_TO_SLUG ma wpis dla każdego wariantu schematu", () => {
    for (const type of allTypes) {
      expect(CATEGORY_TYPE_TO_SLUG[type]).toBeTypeOf("string")
      expect(CATEGORY_TYPE_TO_SLUG[type].length).toBeGreaterThan(0)
    }
  })

  it("CATEGORY_TYPE_TO_SLUG nie ma duplikatów po stronie slug", () => {
    const slugs = Object.values(CATEGORY_TYPE_TO_SLUG)
    expect(new Set(slugs).size).toBe(slugs.length)
  })

  it("CATEGORY_SLUG_TO_TYPE jest dokładną odwrotnością CATEGORY_TYPE_TO_SLUG", () => {
    for (const [type, slug] of Object.entries(CATEGORY_TYPE_TO_SLUG)) {
      expect(CATEGORY_SLUG_TO_TYPE[slug]).toBe(type)
    }
    // I w drugą stronę — zero sierot.
    expect(Object.keys(CATEGORY_SLUG_TO_TYPE).length).toBe(
      Object.keys(CATEGORY_TYPE_TO_SLUG).length,
    )
  })

  it("slugi są kebab-case lowercase (zgodne z URL convention z ADR-014)", () => {
    for (const slug of Object.values(CATEGORY_TYPE_TO_SLUG)) {
      expect(slug).toMatch(/^[a-z]+(-[a-z]+)*$/)
    }
  })
})

// --- productFormSchema (formularz produktu admina) ---

const CATEGORY_ID = "0190b5c0-1a2b-7c3d-8e4f-5a6b7c8d9e0f"

const validVariant = {
  sku: "KB-001",
  price: "99,99",
  stock: 5,
  attributes: VALID_PAYLOADS.keyboard,
}

const validProduct = {
  name: "Klawiatura mechaniczna",
  slug: "klawiatura-mechaniczna",
  categoryId: CATEGORY_ID,
  brand: "Keychron",
  description: "Klawiatura mechaniczna w układzie 75% z przełącznikami brązowymi.",
  isActive: true,
  images: [],
  variants: [validVariant],
}

// Zwraca ścieżki błędów (kropkowane) dla produktu z nadpisanymi polami.
function errorPaths(overrides: Record<string, unknown>): string[] {
  const result = productFormSchema.safeParse({ ...validProduct, ...overrides })
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."))
}

function withVariant(overrides: Record<string, unknown>): Record<string, unknown> {
  return { variants: [{ ...validVariant, ...overrides }] }
}

describe("productFormSchema — pola produktu (R9)", () => {
  it("akceptuje poprawny produkt", () => {
    expect(errorPaths({})).toEqual([])
  })

  it.each([
    ["nazwa 2 znaki", { name: "ab" }, "name"],
    ["nazwa 121 znaków", { name: "a".repeat(121) }, "name"],
    ["brak kategorii", { categoryId: "" }, "categoryId"],
    ["marka 61 znaków", { brand: "a".repeat(61) }, "brand"],
    ["opis 19 znaków", { description: "a".repeat(19) }, "description"],
    ["opis 5001 znaków", { description: "a".repeat(5001) }, "description"],
  ])("%s daje błąd przy swoim polu", (_label, overrides, path) => {
    expect(errorPaths(overrides)).toEqual([path])
  })

  it.each([
    ["nazwa 3 znaki", { name: "abc" }],
    ["nazwa 120 znaków", { name: "a".repeat(120) }],
    ["marka 60 znaków", { brand: "a".repeat(60) }],
    ["opis 20 znaków", { description: "a".repeat(20) }],
    ["opis 5000 znaków", { description: "a".repeat(5000) }],
  ])("%s przechodzi", (_label, overrides) => {
    expect(errorPaths(overrides)).toEqual([])
  })
})

describe("productFormSchema — slug (R12)", () => {
  it.each(["Abc", "-abc", "abc-", "ab--cd", "ab", "a".repeat(121), "ab c", "zażółć"])(
    "odrzuca slug %j",
    (slug) => {
      expect(errorPaths({ slug })).toEqual(["slug"])
    },
  )

  it.each(["abc", "a-b-c", "a1-2b", "a".repeat(120)])("akceptuje slug %j", (slug) => {
    expect(errorPaths({ slug })).toEqual([])
  })
})

describe("productFormSchema — marka (R31)", () => {
  it.each(["", "   "])("pusta marka %j zapisuje się jako null", (brand) => {
    const result = productFormSchema.safeParse({ ...validProduct, brand })
    expect(result.success && result.data.brand).toBeNull()
  })

  it("obcina spacje wokół marki", () => {
    const result = productFormSchema.safeParse({ ...validProduct, brand: "  Keychron " })
    expect(result.success && result.data.brand).toBe("Keychron")
  })
})

describe("productFormSchema — obrazki (R11.3)", () => {
  it.each([
    ["adres URL", "https://example.com/obraz.jpg"],
    ["ścieżka pliku", "/images/products/kb-1.jpg"],
    ["tekst, który nie jest id", "abc"],
  ])("odrzuca %s w liście obrazków błędem przy images.0", (_label, value) => {
    expect(errorPaths({ images: [value] })).toEqual(["images.0"])
  })

  it("akceptuje id obrazka w liście obrazków", () => {
    const id = "0a1b2c3d-0000-4000-8000-0000000000ff"
    expect(errorPaths({ images: [id] })).toEqual([])
  })

  it("akceptuje nowy obrazek jako {url, key} i miesza go z id w kolejności z formularza", () => {
    const id = "0a1b2c3d-0000-4000-8000-0000000000ff"
    const fresh = { url: "https://abc123.ufs.sh/f/key-1", key: "key-1" }

    const result = productFormSchema.safeParse({ ...validProduct, images: [id, fresh] })

    expect(result.success && result.data.images).toEqual([id, fresh])
  })

  it.each([
    ["obiekt bez key", { url: "https://abc123.ufs.sh/f/key-1" }],
    ["obiekt bez url", { key: "key-1" }],
    ["obiekt z pustym key", { url: "https://abc123.ufs.sh/f/key-1", key: "" }],
    ["obiekt z url, który nie jest adresem", { url: "abc", key: "key-1" }],
    ["obiekt z id zamiast pary", { id: "0a1b2c3d-0000-4000-8000-0000000000ff" }],
    ["liczba", 7],
  ])("odrzuca %s w liście obrazków błędem przy images.0", (_label, value) => {
    expect(errorPaths({ images: [value] })).toEqual(["images.0"])
  })

  it("brak pola images daje błąd przy images zamiast pustej listy (R10)", () => {
    const withoutImages: Record<string, unknown> = { ...validProduct }
    delete withoutImages.images
    const result = productFormSchema.safeParse(withoutImages)

    expect(result.success).toBe(false)
    expect(result.success ? [] : result.error.issues.map((issue) => issue.path.join("."))).toEqual([
      "images",
    ])
  })

  it("lista 11 obrazków daje błąd przy images z kodem PRODUCT_IMAGES_INVALID, a 10 przechodzi (R8.4)", () => {
    const ids = (count: number) =>
      Array.from(
        { length: count },
        (_, i) => `0a1b2c3d-0000-4000-8000-${String(i).padStart(12, "0")}`,
      )

    const tooMany = productFormSchema.safeParse({ ...validProduct, images: ids(11) })

    expect(tooMany.success).toBe(false)
    if (tooMany.success) return
    expect(tooMany.error.issues.map((issue) => issue.path.join("."))).toEqual(["images"])
    expect(JSON.parse(tooMany.error.issues[0]!.message)).toEqual({ code: "PRODUCT_IMAGES_INVALID" })
    expect(errorPaths({ images: ids(10) })).toEqual([])
  })
})

describe("productFormSchema — warianty (R14-R16)", () => {
  it("odrzuca produkt bez wariantu", () => {
    expect(errorPaths({ variants: [] })).toEqual(["variants"])
  })

  it.each([
    ["małe litery", "kb-001"],
    ["spacja", "KB 001"],
    ["2 znaki", "KB"],
    ["41 znaków", "A".repeat(41)],
  ])("SKU: %s daje błąd przy variants.0.sku", (_label, sku) => {
    expect(errorPaths(withVariant({ sku }))).toEqual(["variants.0.sku"])
  })

  it.each(["KB-001", "ABC", "A".repeat(40)])("akceptuje SKU %j", (sku) => {
    expect(errorPaths(withVariant({ sku }))).toEqual([])
  })

  it("powtórzone SKU daje błąd przy drugim i każdym kolejnym wystąpieniu, nie przy pierwszym", () => {
    const variants = [
      { ...validVariant, sku: "DUP-1" },
      { ...validVariant, sku: "OTHER-1" },
      { ...validVariant, sku: "DUP-1" },
      { ...validVariant, sku: "DUP-1" },
    ]
    expect(errorPaths({ variants })).toEqual(["variants.2.sku", "variants.3.sku"])
  })
})

describe("productFormSchema — cena (R17, R18)", () => {
  it.each([
    ["99,99", "99.99"],
    ["99.99", "99.99"],
    ["99999,99", "99999.99"],
    ["5", "5.00"],
    ["0,5", "0.50"],
  ])("cena %j zapisuje się jako %j", (price, canonical) => {
    const result = productFormSchema.safeParse({ ...validProduct, ...withVariant({ price }) })
    expect(result.success && result.data.variants[0]?.price).toBe(canonical)
  })

  it.each(["0", "0,00", "1,999", "100000", "abc", "", "-5", "99999,995"])(
    "odrzuca cenę %j przy variants.0.price",
    (price) => {
      expect(errorPaths(withVariant({ price }))).toEqual(["variants.0.price"])
    },
  )
})

describe("productFormSchema — stan magazynowy (R19)", () => {
  it.each([-1, 1.5, 100000, Number.NaN])("odrzuca stan %j przy variants.0.stock", (stock) => {
    expect(errorPaths(withVariant({ stock }))).toEqual(["variants.0.stock"])
  })

  it.each([0, 99999])("akceptuje stan %j", (stock) => {
    expect(errorPaths(withVariant({ stock }))).toEqual([])
  })
})

describe("productFormSchema — atrybuty wariantu (R20)", () => {
  it("brakujący atrybut daje błąd pod variants.0.attributes", () => {
    const incomplete: Record<string, unknown> = { ...VALID_PAYLOADS.keyboard }
    delete incomplete.layout
    expect(errorPaths(withVariant({ attributes: incomplete }))).toEqual([
      "variants.0.attributes.layout",
    ])
  })

  it("średnica monitora 27a daje błąd pod variants.0.attributes", () => {
    const attributes = { ...VALID_PAYLOADS.monitor, diagonal: "27a" }
    expect(errorPaths(withVariant({ attributes }))).toEqual(["variants.0.attributes.diagonal"])
  })
})
