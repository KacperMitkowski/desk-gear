import { z } from "zod"

const POSTAL_CODE_PATTERN = /^\d{2}-\d{3}$/

// Własny kod błędu schematu (POZIOM 2 kaskady); tekst: errors.INVALID_POSTAL_CODE w i18n/pl/common/errors.json.
const INVALID_POSTAL_CODE_MESSAGE = JSON.stringify({ code: "INVALID_POSTAL_CODE" })

// Klawiatura numeryczna na iPhonie nie ma myślnika: pięć cyfr bez niego zapisujemy jako 00-000.
export function normalizePostalCode(value: string): string {
  return /^\d{5}$/.test(value) ? `${value.slice(0, 2)}-${value.slice(2)}` : value
}

// Dane wysyłki zamówienia; pozostałe komunikaty błędów pochodzą z globalnej mapy błędów Zoda.
export const shippingAddressSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  line1: z.string().trim().min(3).max(200),
  // Pusty ciąg (także po obcięciu spacji) oznacza brak drugiej linii adresu.
  line2: z
    .string()
    .trim()
    .max(200)
    .transform((value) => (value === "" ? undefined : value))
    .optional(),
  city: z.string().trim().min(2).max(100),
  postalCode: z
    .string()
    .trim()
    .transform(normalizePostalCode)
    .pipe(z.string().regex(POSTAL_CODE_PATTERN, INVALID_POSTAL_CODE_MESSAGE)),
})

export const placeOrderSchema = z.object({
  email: z.string().trim().pipe(z.email()),
  shippingAddress: shippingAddressSchema,
})

export type PlaceOrderInput = z.infer<typeof placeOrderSchema>
