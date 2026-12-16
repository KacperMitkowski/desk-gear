import type { ReactElement } from "react"
import { Resend } from "resend"

import { env } from "@/env"

// Załącznik maila: nazwa pliku i jego bajty.
export type EmailAttachment = {
  filename: string
  content: Buffer
}

type SendEmailInput = {
  to: string
  subject: string
  react: ReactElement
  attachments?: EmailAttachment[]
}

// Czy wysyłka przez Resend jest włączona. env.ts gwarantuje, że klucz i nadawca są ustawione razem.
export function isEmailEnabled(): boolean {
  return env.RESEND_API_KEY !== undefined && env.EMAIL_FROM !== undefined
}

// Wysyła mail przez Resend od EMAIL_FROM. Klient powstaje przy wywołaniu, bo klucz jest opcjonalny.
// Resend zwraca błąd API w wyniku (nie rzuca), więc zamieniamy go na wyjątek — wołający łapie jeden rodzaj porażki.
export async function sendEmail({
  to,
  subject,
  react,
  attachments,
}: SendEmailInput): Promise<void> {
  if (env.RESEND_API_KEY === undefined || env.EMAIL_FROM === undefined) {
    throw new Error("Resend nie jest skonfigurowany (RESEND_API_KEY / EMAIL_FROM).")
  }
  const resend = new Resend(env.RESEND_API_KEY)
  const { error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to,
    subject,
    react,
    ...(attachments ? { attachments } : {}),
  })
  if (error) throw new Error(`Resend: ${error.name}: ${error.message}`)
}
