"use client"

import { ArrowLeftIcon, ArrowRightIcon, Trash2Icon } from "lucide-react"
import Image from "next/image"
import { useFormContext, useWatch } from "react-hook-form"

import { Button } from "@/components/ui/button"
import type { AdminProductDetail } from "@/features/products/repositories/product.repository"
import type { ProductFormInput } from "@/features/products/schemas"
import { t } from "@/i18n/translate"

type SavedImage = AdminProductDetail["images"][number]

// Siatka miniatur obrazków produktu (R1, R2): kolejność niesie lista `images` formularza (id zapisanych obrazków albo
// nowe obrazki `{url, key}`), ścieżki zapisanych bierzemy z obrazków produktu, a nowego z jego url. Pierwsza miniatura ma etykietę „Główne”; przy tworzeniu siatka jest pusta (R3.1).
// Przyciski zmieniają tylko listę w formularzu (R4, R5); do bazy trafia ona dopiero przez „Zapisz” (R6).
export function AdminProductImagesField({ saved }: { saved: SavedImage[] }) {
  const {
    control,
    setValue,
    formState: { errors },
  } = useFormContext<ProductFormInput>()
  // Błąd biznesowy PRODUCT_IMAGES_INVALID (R11, R12) przychodzi jako błąd pola `images`: bez tego komunikatu
  // odrzucony zapis kończyłby się bez żadnej informacji.
  const errorMsg = errors.images?.message
  const items = useWatch({ control, name: "images" }) ?? []
  const pathById = new Map(saved.map((image) => [image.id, image.path]))
  const shown = items.flatMap((item) => {
    const path = typeof item === "string" ? pathById.get(item) : item.url
    return path === undefined
      ? []
      : [{ id: typeof item === "string" ? item : item.key, item, path }]
  })

  const position = (index: number) => ({ n: index + 1, total: shown.length })
  const update = (next: ProductFormInput["images"]) =>
    setValue("images", next, { shouldDirty: true })
  const move = (from: number, to: number) => {
    const next = shown.map((image) => image.item)
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved!)
    update(next)
  }

  return (
    <section aria-labelledby="admin-product-images-title" className="space-y-4">
      <h2 id="admin-product-images-title" className="text-xl font-semibold leading-7">
        {t("admin.products.form.images")}
      </h2>
      {shown.length === 0 && (
        <p className="text-sm text-muted-foreground">{t("admin.products.form.imagesEmpty")}</p>
      )}
      <ul
        aria-labelledby="admin-product-images-title"
        className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4"
      >
        {shown.map((image, index) => (
          <li key={image.id} className="space-y-2">
            <div className="relative aspect-square overflow-hidden rounded-lg border bg-muted">
              <Image
                src={image.path}
                alt={t("admin.products.form.imageLabel", position(index))}
                fill
                sizes="(max-width: 640px) 50vw, 160px"
                className="object-cover"
              />
            </div>
            <div className="flex items-center gap-1">
              {index === 0 && (
                <span className="inline-block rounded-md bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground">
                  {t("admin.products.form.imagePrimary")}
                </span>
              )}
              <div className="ml-auto flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={t("admin.products.form.imageMoveLeft", position(index))}
                  disabled={index === 0}
                  onClick={() => move(index, index - 1)}
                >
                  <ArrowLeftIcon aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={t("admin.products.form.imageMoveRight", position(index))}
                  disabled={index === shown.length - 1}
                  onClick={() => move(index, index + 1)}
                >
                  <ArrowRightIcon aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("admin.products.form.imageRemove", position(index))}
                  onClick={() => update(shown.filter((_, i) => i !== index).map((i) => i.item))}
                >
                  <Trash2Icon aria-hidden="true" />
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {errorMsg && (
        <p id="images-error" role="alert" className="text-sm text-destructive">
          {errorMsg}
        </p>
      )}
    </section>
  )
}
