import { createHmac, timingSafeEqual } from "node:crypto"

// Wartość cookie zamówienia gościa: `{numer}.{wygaśnięcie w sekundach epoki}.{podpis}`. Numery zamówień są kolejne,
// więc sam numer nie może upoważniać: podpis HMAC dowodzi, że cookie wydał serwer przy składaniu zamówienia,
// a podpisany termin zamyka dostęp po 24 h niezależnie od maxAge po stronie przeglądarki.

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url")
}

export function signOrderCookie(
  orderNumber: string,
  expiresAtSeconds: number,
  secret: string,
): string {
  const payload = `${orderNumber}.${expiresAtSeconds}`
  return `${payload}.${sign(payload, secret)}`
}

// Numer zamówienia z ważnego cookie albo null dla podrobionego, uszkodzonego lub wygasłego.
export function verifyOrderCookie(
  value: string | undefined,
  nowSeconds: number,
  secret: string,
): string | null {
  if (!value) return null
  const signatureStart = value.lastIndexOf(".")
  if (signatureStart <= 0) return null
  const payload = value.slice(0, signatureStart)
  const expected = Buffer.from(sign(payload, secret))
  const actual = Buffer.from(value.slice(signatureStart + 1))
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null

  const expiresStart = payload.lastIndexOf(".")
  if (expiresStart <= 0) return null
  const expiresAtSeconds = Number(payload.slice(expiresStart + 1))
  if (!Number.isInteger(expiresAtSeconds) || expiresAtSeconds <= nowSeconds) return null
  return payload.slice(0, expiresStart)
}
