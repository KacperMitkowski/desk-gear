"use client"

import { useTranslations } from "next-intl"
import { useRouter } from "next/navigation"
import { useEffect, useRef } from "react"
import { FormProvider, useForm } from "react-hook-form"

import { FormCheckbox } from "@/components/form/form-checkbox"
import { FormMultiSelect, type MultiSelectOption } from "@/components/form/form-multi-select"
import { FormRadioGroup, type RadioOption } from "@/components/form/form-radio-group"
import { Button } from "@/components/ui/button"
import { ROUTES } from "@/lib/routes"

import { buildProductsQuery } from "../filters-url"
import type { ProductSort } from "../schemas"

// Wartość radia "wszystkie ceny"; przy budowaniu URL-a oznacza brak priceMin/priceMax.
const ALL = "all"

// Gotowe przedziały cenowe (zamiast surowych pól od/do). `value` = klucz radia oraz sufiks i18n
// (`filters.priceRanges.<value>`). `min`/`max` opcjonalne → krańce otwarte: "Do 250" ma tylko max,
// "3000 i więcej" tylko min. URL trzyma nadal priceMin/priceMax, więc repo/schema bez zmian.
const PRICE_RANGES: { value: string; min?: number; max?: number }[] = [
  { value: "to250", max: 250 },
  { value: "from250to500", min: 250, max: 500 },
  { value: "from500to1500", min: 500, max: 1500 },
  { value: "from1500to3000", min: 1500, max: 3000 },
  { value: "from3000", min: 3000 },
]

// Mapuje wartości z URL (priceMin/priceMax) na klucz wybranego przedziału. Brak dopasowania
// (np. ręcznie sklejony URL z nietypowym zakresem) → `ALL`, czyli "wszystkie ceny".
function matchPriceRange(min?: number, max?: number): string {
  return PRICE_RANGES.find((r) => r.min === min && r.max === max)?.value ?? ALL
}

type FilterFormValues = {
  category: string[]
  brand: string[]
  priceRange: string
  inStock: boolean
  // Sortowanie ma własny control nad listą (ProductsSort), nie jest renderowane w sidebarze. Trzymamy
  // je jednak w stanie formularza, żeby zmiana innego filtra (toQuery) nie gubiła aktywnego `?sort=`.
  sort: ProductSort
}

export type FilterSidebarProps = {
  categories: { slug: string; name: string }[]
  brands: string[]
  current: {
    category: string[]
    brand: string[]
    priceMin?: number
    priceMax?: number
    inStock: boolean
    sort: ProductSort
  }
}

// Mapuje filtry z URL-a na stan formularza.
function toFormValues(current: FilterSidebarProps["current"]): FilterFormValues {
  return {
    category: current.category,
    brand: current.brand,
    priceRange: matchPriceRange(current.priceMin, current.priceMax),
    inStock: current.inStock,
    sort: current.sort,
  }
}

// Mapuje stan formularza na wartości URL-a i zawsze resetuje stronę do 1
// — zmiana filtra unieważnia bieżącą paginację.
function toQuery(values: FilterFormValues): string {
  const range = PRICE_RANGES.find((r) => r.value === values.priceRange)
  return buildProductsQuery({
    category: values.category,
    brand: values.brand,
    priceMin: range?.min,
    priceMax: range?.max,
    inStock: values.inStock,
    sort: values.sort,
    page: 1,
  })
}

export function FilterSidebar({ categories, brands, current }: FilterSidebarProps) {
  const t = useTranslations()
  const router = useRouter()
  const form = useForm<FilterFormValues>({
    defaultValues: toFormValues(current),
  })
  // Ostatni URL zgodny z formularzem: wysłany przez sidebar albo przyjęty z zewnątrz.
  const syncedQuery = useRef(toQuery(toFormValues(current)))

  // Debounce: zaznaczenie kilku opcji pod rząd to jedna nawigacja, a nie kilka. `replace` (nie `push`) żeby filtrowanie nie zaśmiecało historii przeglądarki.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    // `form.watch(callback)` to udokumentowany wzorzec RHF na efekty uboczne przy zmianie pól;
    // React Compiler nie potrafi go zmemoizować, ale tu używamy go tylko do nawigacji (bez UI).
    // eslint-disable-next-line react-hooks/incompatible-library
    const subscription = form.watch((values, { name }) => {
      if (timer.current) clearTimeout(timer.current)
      // Brak `name` = form.reset, czyli synchronizacja z URL-em, a nie zmiana filtra przez usera.
      if (!name) return
      timer.current = setTimeout(() => {
        syncedQuery.current = toQuery(values as FilterFormValues)
        router.replace(syncedQuery.current, { scroll: false })
      }, 300)
    })
    return () => {
      subscription.unsubscribe()
      if (timer.current) clearTimeout(timer.current)
    }
  }, [form, router])

  // Synchronizacja URL → formularz. Komponent NIE remountuje się przy soft-nav, więc `defaultValues`
  // (ustawiane raz, na mount) nie odzwierciedlają zmiany filtra przychodzącej z zewnątrz — np. klik
  // kategorii na górnej belce. Własne nawigacje sidebara pomijamy (`syncedQuery`): gdy ich wynik wraca,
  // user mógł już zaznaczyć kolejną opcję i reset by ją skasował.
  useEffect(() => {
    const next = toFormValues(current)
    const query = toQuery(next)
    if (query === syncedQuery.current) return
    syncedQuery.current = query
    form.reset(next)
  }, [form, current])

  function handleReset() {
    const empty: FilterFormValues = {
      category: [],
      brand: [],
      priceRange: ALL,
      inStock: false,
      sort: "newest",
    }
    form.reset(empty)
    syncedQuery.current = toQuery(empty)
    router.replace(ROUTES.PRODUCTS, { scroll: false })
  }

  const categoryOptions: MultiSelectOption[] = categories.map((c) => ({
    value: c.slug,
    label: c.name,
  }))
  const brandOptions: MultiSelectOption[] = brands.map((b) => ({ value: b, label: b }))
  const priceOptions: RadioOption[] = [
    { value: ALL, label: t("products.list.filters.priceRanges.all") },
    ...PRICE_RANGES.map((r) => ({
      value: r.value,
      label: t(`products.list.filters.priceRanges.${r.value}`),
    })),
  ]

  return (
    <aside className="flex flex-col gap-5 md:w-60 md:shrink-0">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        {t("products.list.filters.heading")}
      </h2>

      <FormProvider {...form}>
        {/* Filtrowanie jest live (watch → URL), więc form bez onSubmit; preventDefault na wszelki wypadek. */}
        <form onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-4">
          <FormMultiSelect<FilterFormValues>
            name="category"
            label={t("products.list.filters.category")}
            placeholder={t("products.list.filters.allCategories")}
            options={categoryOptions}
          />
          <FormMultiSelect<FilterFormValues>
            name="brand"
            label={t("products.list.filters.brand")}
            placeholder={t("products.list.filters.allBrands")}
            options={brandOptions}
          />

          <FormRadioGroup<FilterFormValues>
            name="priceRange"
            label={t("products.list.filters.price")}
            options={priceOptions}
            className="gap-3"
          />

          <FormCheckbox<FilterFormValues>
            name="inStock"
            label={t("products.list.filters.inStock")}
          />

          <Button type="button" variant="outline" onClick={handleReset}>
            {t("products.list.filters.reset")}
          </Button>
        </form>
      </FormProvider>
    </aside>
  )
}
