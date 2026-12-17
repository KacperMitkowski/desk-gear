"use client"

import Image from "next/image"
import { useFormContext, useWatch } from "react-hook-form"

import type { AdminProductDetail } from "@/features/products/repositories/product.repository"
import type { ProductFormInput } from "@/features/products/schemas"
import { t } from "@/i18n/translate"

type SavedImage = AdminProductDetail["images"][number]

// Siatka miniatur obrazków produktu (R1, R2): kolejność niesie lista `images` formularza (id obrazków), ścieżki
// bierzemy z zapisanych obrazków produktu. Pierwsza miniatura ma etykietę „Główne”; przy tworzeniu siatka jest pusta (R3.1).
export function AdminProductImagesField({ saved }: { saved: SavedImage[] }) {
  const { control } = useFormContext<ProductFormInput>()
  const ids = useWatch({ control, name: "images" }) ?? []
  const pathById = new Map(saved.map((image) => [image.id, image.path]))
  const shown = ids.flatMap((id) => {
    const path = pathById.get(id)
    return path === undefined ? [] : [{ id, path }]
  })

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
                alt={t("admin.products.form.imageLabel", { n: index + 1, total: shown.length })}
                fill
                sizes="(max-width: 640px) 50vw, 160px"
                className="object-cover"
              />
            </div>
            {index === 0 && (
              <span className="inline-block rounded-md bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground">
                {t("admin.products.form.imagePrimary")}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
