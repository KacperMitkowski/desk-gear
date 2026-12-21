"use client"

import { ArrowLeftIcon, ArrowRightIcon, ImagePlusIcon, Trash2Icon } from "lucide-react"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { useRef, useState, type ChangeEvent } from "react"
import { useFormContext, useWatch } from "react-hook-form"

import { Button } from "@/components/ui/button"
import type { AdminProductDetail } from "@/features/products/repositories/product.repository"
import type { ProductFormInput } from "@/features/products/schemas"
import { useUploadThing } from "@/lib/uploadthing/client"

type SavedImage = AdminProductDetail["images"][number]

// Dozwolone pliki i limit obrazków produktu (R4, D6); serwer UploadThing i akcja zapisu pilnują tego samego.
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"]
const MAX_FILE_SIZE = 4 * 1024 * 1024
const MAX_IMAGES = 10

// Siatka miniatur obrazków produktu (R1, R2): kolejność niesie lista `images` formularza (id zapisanych obrazków albo
// nowe obrazki `{url, key}`), ścieżki zapisanych bierzemy z obrazków produktu, a nowego z jego url. Pierwsza miniatura ma etykietę „Główne”; przy tworzeniu siatka jest pusta (R3.1).
// Przyciski zmieniają tylko listę w formularzu (R4, R5); do bazy trafia ona dopiero przez „Zapisz” (R6).
// „Dodaj zdjęcia” (R1, D2) wgrywa wybrane pliki do UploadThing i dokłada je na koniec listy jako `{url, key}` (R2); do końca
// wgrywania formularz dostaje `uploading` i wyłącza „Zapisz” (R5, D8). Błąd wgrywania (sieć, brak tokena, odrzucenie
// przez serwer) to jeden komunikat przy polu, bez zmian w liście (R6).
export function AdminProductImagesField({
  saved,
  onUploadingChange,
}: {
  saved: SavedImage[]
  onUploadingChange: (uploading: boolean) => void
}) {
  const t = useTranslations()
  const {
    control,
    getValues,
    setValue,
    formState: { errors },
  } = useFormContext<ProductFormInput>()
  const { startUpload } = useUploadThing("productImage")
  const fileInput = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  // Komunikat przy polu: odrzucony plik (R4) albo nieudane wgrywanie (R6).
  const [uploadError, setUploadError] = useState<string | null>(null)
  // Błąd biznesowy PRODUCT_IMAGES_INVALID (R11, R12) przychodzi jako błąd pola `images`: bez tego komunikatu
  // odrzucony zapis kończyłby się bez żadnej informacji.
  const errorMsg = uploadError ?? errors.images?.message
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

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? [])
    // Pusty input pozwala wybrać ten sam plik jeszcze raz.
    event.target.value = ""
    if (picked.length === 0) return
    // Odrzucone pliki (R4) nie trafiają do wgrywania ani do siatki; pole pokazuje powód pierwszego z nich. Limit liczy
    // zapisane i wgrane obrazki z listy formularza plus pliki już przyjęte z tego wyboru (D4).
    const files: File[] = []
    let rejection: string | null = null
    let count = (getValues("images") ?? []).length
    for (const file of picked) {
      const reason = !ALLOWED_TYPES.includes(file.type)
        ? "imagesRejectedType"
        : file.size > MAX_FILE_SIZE
          ? "imagesRejectedSize"
          : count >= MAX_IMAGES
            ? "imagesRejectedLimit"
            : null
      if (reason) {
        rejection ??= t(`admin.products.form.${reason}`, { name: file.name })
        continue
      }
      files.push(file)
      count += 1
    }
    setUploadError(rejection)
    if (files.length === 0) return
    setUploading(true)
    onUploadingChange(true)
    try {
      // Biblioteka sama łapie błąd wgrywania i zwraca undefined (bez onUploadError), wyjątek to np. przerwane wgrywanie.
      const uploaded = await startUpload(files)
      if (!uploaded) {
        setUploadError(t("admin.products.form.imagesUploadError"))
        return
      }
      // Lista z chwili zakończenia, nie z początku: admin mógł w trakcie przesunąć lub usunąć zapisane zdjęcia.
      update([
        ...(getValues("images") ?? []),
        ...uploaded.map((file) => ({ url: file.ufsUrl, key: file.key })),
      ])
    } catch {
      setUploadError(t("admin.products.form.imagesUploadError"))
    } finally {
      setUploading(false)
      onUploadingChange(false)
    }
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
      <div className="flex items-center gap-3">
        <input
          ref={fileInput}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
          onChange={upload}
        />
        <Button
          type="button"
          variant="outline"
          disabled={uploading}
          aria-describedby={errorMsg ? "images-error" : undefined}
          onClick={() => fileInput.current?.click()}
        >
          <ImagePlusIcon aria-hidden="true" />
          {t("admin.products.form.imagesAdd")}
        </Button>
        {uploading && (
          <p role="status" className="text-sm text-muted-foreground">
            {t("admin.products.form.imagesUploading")}
          </p>
        )}
      </div>
      {errorMsg && (
        <p id="images-error" role="alert" className="text-sm text-destructive">
          {errorMsg}
        </p>
      )}
    </section>
  )
}
