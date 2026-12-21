"use client"

import { useTranslations } from "next-intl"
import Image from "next/image"
import { useState } from "react"

import { ProductImagePlaceholder } from "@/components/shared/product-image-placeholder"

type GalleryImage = { path: string; alt: string }

// Galeria PDP: jedno duże zdjęcie i pod nim rząd miniatur; klik w miniaturę podmienia duże zdjęcie (R2, R3).
// Jedno zdjęcie: bez miniatur (R4). Brak zdjęć: ten sam placeholder co na karcie produktu (R5).
export function ProductGallery({ images }: { images: GalleryImage[] }) {
  const t = useTranslations()
  const [selected, setSelected] = useState(0)
  const current = images[selected] ?? images[0]

  return (
    <div className="flex w-full flex-col gap-3">
      <div
        data-testid="gallery-main"
        className="relative aspect-square w-full overflow-hidden rounded-lg border bg-muted"
      >
        {current ? (
          <Image
            src={current.path}
            alt={current.alt}
            fill
            priority
            sizes="(max-width: 768px) 100vw, 560px"
            className="object-cover"
          />
        ) : (
          <ProductImagePlaceholder />
        )}
      </div>

      {images.length > 1 && (
        <ul className="flex gap-2 overflow-x-auto p-1">
          {images.map((image, index) => (
            <li key={image.path} className="shrink-0">
              <button
                type="button"
                aria-label={t("products.detail.gallery.showImage", {
                  index: index + 1,
                  total: images.length,
                })}
                aria-current={index === selected ? "true" : undefined}
                onClick={() => setSelected(index)}
                className="relative block size-16 cursor-pointer overflow-hidden rounded-md border bg-muted outline-none transition-colors hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-foreground aria-[current=true]:border-primary aria-[current=true]:ring-2 aria-[current=true]:ring-primary"
              >
                <Image src={image.path} alt="" fill sizes="64px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
