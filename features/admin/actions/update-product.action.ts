"use server"

import { revalidatePath } from "next/cache"
import * as z from "zod"

import { productFormSchema, type ProductFormInput } from "@/features/products/schemas"
import { updateProduct } from "@/features/products/services/product.service"
import type { ActionResult } from "@/lib/actions/action-result"
import { toActionResult } from "@/lib/actions/to-action-result"
import { requireRole } from "@/lib/auth/require-role"

// Edycja produktu z wariantami przez administratora (R23, R26): rola ADMIN przed wszystkim (R26), potem walidacja
// formularza (R31: pusta marka -> null), zapis w jednej transakcji bez ruszania `isFeatured` (R10) i odświeżenie całego
// layoutu, żeby PLP, PDP i lista admina pokazały zmianę (R29). Zajęty slug lub SKU wraca jako błąd pola (R24).
// Warianty z `id` są aktualizowane, bez `id` dodawane; zapisany wariant nigdy nie jest usuwany (D9). Lista `images` jest
// ostateczna: kolejność, główny i `alt` z listy, obrazek spoza niej znika (R6-R10); id, którego nie ma przy tym produkcie,
// kończy zapis błędem pola `images` i niczym w bazie (R11). Element listy to id zapisanego obrazka albo nowy obrazek
// `{url, key}` z UploadThing (zapisywany jako nowy wiersz z `path` = url i `uploadKey` = key, R7): obcy host, niezgodny
// klucz albo brak `UPLOADTHING_TOKEN` to ten sam błąd pola `images` i nic w bazie (R8.1-R8.3). Po udanym zapisie serwis usuwa z UploadThing
// pliki zdjętych obrazków z `uploadKey` (R12.1); błąd usunięcia tylko trafia do logu i Sentry, a akcja zwraca sukces
// (R12.2). Obrazek z seeda (bez `uploadKey`) tylko znika z bazy (R12.3); odrzucony zapis niczego nie usuwa.
export async function updateProductAction(
  id: string,
  input: ProductFormInput,
): Promise<ActionResult<{ id: string }>> {
  return toActionResult(async () => {
    await requireRole(["ADMIN"])
    const productId = z.uuid().parse(id)
    const values = productFormSchema.parse(input)

    const result = await updateProduct(productId, values)

    revalidatePath("/", "layout")
    return result
  })
}
