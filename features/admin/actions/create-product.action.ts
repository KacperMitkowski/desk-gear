"use server"

import { revalidatePath } from "next/cache"

import { productFormSchema, type ProductFormInput } from "@/features/products/schemas"
import { createProduct } from "@/features/products/services/product.service"
import type { ActionResult } from "@/lib/actions/action-result"
import { toActionResult } from "@/lib/actions/to-action-result"
import { requireRole } from "@/lib/auth/require-role"

// Utworzenie produktu z wariantami przez administratora (R23, R26, R27): rola ADMIN przed wszystkim (R26), potem
// walidacja formularza (R31: pusta marka -> null), zapis w jednej transakcji i odświeżenie całego layoutu, żeby PLP,
// PDP i lista admina pokazały zmianę (R29). Zajęty slug lub SKU wraca jako błąd pola (R24). Wgrane obrazki `{url, key}` z listy `images` zapisują się w tej samej transakcji (R9.1); lista z id obrazka albo z obrazkiem spoza naszej aplikacji UploadThing to błąd pola `images` i nic w bazie (R9.2, R8). Zwraca id nowego produktu.
export async function createProductAction(
  input: ProductFormInput,
): Promise<ActionResult<{ id: string }>> {
  return toActionResult(async () => {
    await requireRole(["ADMIN"])
    const values = productFormSchema.parse(input)

    const { id } = await createProduct(values)

    revalidatePath("/", "layout")
    return { id }
  })
}
