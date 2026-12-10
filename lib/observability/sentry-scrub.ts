import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs"

// Sentry nie może dostać sesji ani tokenów: `sendDefaultPii: false` nie usuwa nagłówków i cookies
// z błędów żądań (captureRequestError), a breadcrumby z konsoli niosą pełny link do resetu hasła.
const TOKEN_PARAM = /([?&]token=)[^&\s"']+/g
const FILTERED = "$1[Filtered]"

function redact(value: unknown): unknown {
  return typeof value === "string" ? value.replace(TOKEN_PARAM, FILTERED) : value
}

// beforeSend: bez nagłówków, cookies i query stringa żądania; token wycięty z URL.
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  if (event.request) {
    delete event.request.headers
    delete event.request.cookies
    delete event.request.query_string
    if (event.request.url) event.request.url = redact(event.request.url) as string
  }
  return event
}

// beforeBreadcrumb: token wycięty z wiadomości i argumentów (np. log linku do resetu hasła).
export function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb {
  if (breadcrumb.message) breadcrumb.message = redact(breadcrumb.message) as string
  const args = breadcrumb.data?.arguments
  if (Array.isArray(args) && breadcrumb.data) breadcrumb.data.arguments = args.map(redact)
  return breadcrumb
}
