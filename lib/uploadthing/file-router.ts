import { createUploadthing, UploadThingError, type FileRouter } from "uploadthing/server"

import { AppError } from "@/lib/errors/app-error"
import { requireRole } from "@/lib/auth/require-role"

const f = createUploadthing()

// Obrazki produktów (R3, R4, D6): tylko JPEG, PNG, WebP, do 4 MB na plik, wiele plików naraz. Limit 10 obrazków na
// produkt pilnuje formularz i akcja zapisu (D4), nie router.
const imageRoute = { maxFileSize: "4MB", maxFileCount: 10 } as const

export const fileRouter = {
  productImage: f({
    "image/jpeg": imageRoute,
    "image/png": imageRoute,
    "image/webp": imageRoute,
  })
    // Rola sprawdzana tu, w routerze: proxy.ts nie obejmuje `/api/*` (Constraints). Odrzucenie rzuca przed
    // wygenerowaniem adresów do wgrania, więc plik nie trafia do UploadThing.
    .middleware(async () => {
      try {
        const session = await requireRole(["ADMIN"])
        return { userId: session.user.id }
      } catch (error) {
        if (error instanceof AppError) {
          throw new UploadThingError({
            code: "FORBIDDEN",
            message: "Brak uprawnień do wgrywania plików",
          })
        }
        throw error
      }
    })
    // Zapis `{url, key}` robi akcja zapisu produktu (D3), nic nie dzieje się po stronie routera.
    .onUploadComplete(() => {}),
} satisfies FileRouter

export type AppFileRouter = typeof fileRouter
