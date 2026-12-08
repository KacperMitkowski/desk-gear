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

// NIP wpisany lub wklejony ze spacjami, myślnikami i prefiksem "PL" zapisujemy jako same cyfry (R4, D4).
export function normalizeNip(value: string): string {
  return value.replace(/[\s-]/g, "").replace(/^pl/i, "")
}

// Własne kody błędu NIP (POZIOM 2 kaskady); teksty: errors.INVALID_NIP_LENGTH i errors.INVALID_NIP w i18n/pl/common/errors.json.
// Pusty NIP używa kodu `invalid_type`, czyli tekstu "To pole jest wymagane" (D5).
const NIP_REQUIRED_MESSAGE = JSON.stringify({ code: "invalid_type" })
const INVALID_NIP_LENGTH_MESSAGE = JSON.stringify({ code: "INVALID_NIP_LENGTH" })
const INVALID_NIP_MESSAGE = JSON.stringify({ code: "INVALID_NIP" })

const NIP_WEIGHTS = [6, 5, 7, 2, 3, 4, 5, 6, 7]

// Suma kontrolna NIP (R5): cyfry 1-9 z wagami, suma mod 11 równa 10. cyfrze; suma mod 11 równa 10 jest niepoprawna.
function hasValidNipChecksum(nip: string): boolean {
  const sum = NIP_WEIGHTS.reduce((acc, weight, index) => acc + weight * Number(nip[index]), 0)
  return sum % 11 === Number(nip[9])
}

const nipSchema = z
  .string()
  .transform(normalizeNip)
  .pipe(
    z.string().superRefine((nip, ctx) => {
      if (nip === "") {
        ctx.addIssue({ code: "custom", message: NIP_REQUIRED_MESSAGE })
      } else if (!/^\d{10}$/.test(nip)) {
        ctx.addIssue({ code: "custom", message: INVALID_NIP_LENGTH_MESSAGE })
      } else if (!hasValidNipChecksum(nip)) {
        ctx.addIssue({ code: "custom", message: INVALID_NIP_MESSAGE })
      }
    }),
  )

// Adres faktury wpisany osobno (R8): reguły adresu dostawy, bez nazwy (tę niesie nazwa firmy) i bez kraju.
const invoiceAddressSchema = shippingAddressSchema.omit({ fullName: true })

const shippingBase = z.object({
  email: z.string().trim().pipe(z.email()),
  shippingAddress: shippingAddressSchema,
})

const invoiceBase = shippingBase.extend({
  invoiceRequired: z.literal(true),
  // Nazwa firmy trafia do `billingAddress.fullName` (D2); limit 2-200 (D3).
  companyName: z.string().trim().min(2).max(200),
  vatId: nipSchema,
})

// Wariant wybiera `mode` wyliczony przed parsowaniem: pola faktury poza wybranym wariantem
// nie są ani walidowane, ani zwracane (R11, D8).
const placeOrderVariants = z.discriminatedUnion("mode", [
  shippingBase.extend({ mode: z.literal("none") }),
  invoiceBase.extend({ mode: z.literal("sameAddress") }),
  invoiceBase.extend({ mode: z.literal("ownAddress"), billingAddress: invoiceAddressSchema }),
])

export type ParsedShippingAddress = z.output<typeof shippingAddressSchema>

// Wynik parsowania: bez faktury tylko `email` i `shippingAddress`, z fakturą także pola zamówienia (R12).
export type ParsedPlaceOrder =
  | { email: string; shippingAddress: ParsedShippingAddress; invoiceRequired?: undefined }
  | {
      email: string
      shippingAddress: ParsedShippingAddress
      invoiceRequired: true
      vatId: string
      billingAddress: ParsedShippingAddress
    }

// Wejście formularza i akcji: pola faktury są opcjonalne, bez nich zamówienie jest bez faktury.
export type PlaceOrderInput = {
  email: string
  shippingAddress: {
    fullName: string
    line1: string
    line2?: string
    city: string
    postalCode: string
  }
  invoiceRequired?: boolean
  companyName?: string
  vatId?: string
  billingSameAsShipping?: boolean
  billingAddress?: {
    line1: string
    line2?: string
    city: string
    postalCode: string
  }
}

function withMode(input: unknown): unknown {
  if (typeof input !== "object" || input === null) return input
  const values = input as Record<string, unknown>
  if (values.invoiceRequired !== true) return { ...values, mode: "none" }
  return { ...values, mode: values.billingSameAsShipping === false ? "ownAddress" : "sameAddress" }
}

// Wspólny schemat formularza i akcji (R12): bez faktury zwraca tylko `email` i `shippingAddress`,
// z fakturą dodaje `invoiceRequired: true`, 10-cyfrowy `vatId` i `billingAddress` (R7, R8).
export const placeOrderSchema = z.preprocess(
  withMode,
  placeOrderVariants.transform((data): ParsedPlaceOrder => {
    if (data.mode === "none") {
      return { email: data.email, shippingAddress: data.shippingAddress }
    }
    const { email, shippingAddress, vatId } = data
    const address =
      data.mode === "ownAddress"
        ? data.billingAddress
        : {
            line1: shippingAddress.line1,
            line2: shippingAddress.line2,
            city: shippingAddress.city,
            postalCode: shippingAddress.postalCode,
          }
    const { line2, ...rest } = address
    return {
      email,
      shippingAddress,
      invoiceRequired: true,
      vatId,
      billingAddress: {
        fullName: data.companyName,
        ...rest,
        ...(line2 === undefined ? {} : { line2 }),
      },
    }
  }),
) as unknown as z.ZodType<ParsedPlaceOrder, PlaceOrderInput>
