import { UTApi } from "uploadthing/server"

import { env } from "@/env"
import { reportError } from "@/lib/observability/report-error"

// Usuwa z UploadThing pliki o podanych kluczach (R12.1). Wołane po udanym zapisie produktu, więc nigdy nie rzuca:
// błąd UploadThing (także brak `UPLOADTHING_TOKEN`) jest tylko logowany i raportowany do Sentry, a zapis zostaje (R12.2).
// Pusta lista nie woła UploadThing.
export async function deleteUploadThingFiles(keys: string[]): Promise<void> {
  if (keys.length === 0) return
  try {
    const result = await new UTApi({ token: env.UPLOADTHING_TOKEN }).deleteFiles(keys, {
      keyType: "fileKey",
    })
    if (!result.success) throw new Error("UploadThing nie usunął plików")
  } catch (error) {
    console.error("[uploadthing] Nie udało się usunąć plików", { keys, error })
    await reportError(error, { source: "uploadthing-delete-files" })
  }
}
