import { http, HttpResponse } from "msw"

// Stripe: wariant awarii utworzenia sesji Checkout (np. przerwa w działaniu API). Test podaje go przez `server.use(...)`.
export const stripeSessionFailureHandler = http.post(
  "https://api.stripe.com/v1/checkout/sessions",
  () =>
    HttpResponse.json({ error: { type: "api_error", message: "Stripe is down" } }, { status: 500 }),
)

export const handlers = [
  http.get("https://api.example.com/ping", () => {
    return HttpResponse.json({ status: "ok" })
  }),
  // Resend: wysyłka maila (reset hasła). Zwraca to, co prawdziwe API przy sukcesie.
  http.post("https://api.resend.com/emails", () => {
    return HttpResponse.json({ id: "00000000-0000-4000-8000-000000000000" })
  }),
  // Stripe: utworzenie sesji Checkout. Zwraca id i url jak prawdziwe API; testy odczytują wysłane ciało z żądania.
  http.post("https://api.stripe.com/v1/checkout/sessions", () => {
    return HttpResponse.json({
      id: "cs_test_msw",
      object: "checkout.session",
      url: "https://checkout.stripe.com/c/pay/cs_test_msw",
    })
  }),
]
