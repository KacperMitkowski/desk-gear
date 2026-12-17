import { generateReactHelpers } from "@uploadthing/react"

import type { AppFileRouter } from "@/lib/uploadthing/file-router"

// Hook wgrywania zdjęć produktu (R1, D2) związany z routerem plików: endpoint `productImage` i adres `/api/uploadthing`.
// Import routera jest tylko typowy, więc kod serwera nie trafia do paczki klienta.
export const { useUploadThing } = generateReactHelpers<AppFileRouter>()
