import { http, HttpResponse } from "msw"

export const handlers = [
  http.get("https://api.example.com/ping", () => {
    return HttpResponse.json({ status: "ok" })
  }),
  // Resend: wysyłka maila (reset hasła). Zwraca to, co prawdziwe API przy sukcesie.
  http.post("https://api.resend.com/emails", () => {
    return HttpResponse.json({ id: "00000000-0000-4000-8000-000000000000" })
  }),
]
