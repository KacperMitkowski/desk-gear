import type { ErrorEvent } from "@sentry/nextjs"
import { describe, expect, it } from "vitest"

import { scrubBreadcrumb, scrubEvent } from "./sentry-scrub"

describe("scrubEvent", () => {
  it("usuwa nagłówki, cookies i query string żądania, a z URL wycina token", () => {
    const event = {
      type: undefined,
      tags: { traceId: "t-1" },
      user: { id: "u-1" },
      request: {
        url: "https://deskgear.test/reset-password?token=sekret&x=1",
        headers: { cookie: "authjs.session-token=abc", "user-agent": "x" },
        cookies: { "authjs.session-token": "abc" },
        query_string: "token=sekret&x=1",
      },
    } as ErrorEvent

    const scrubbed = scrubEvent(event)

    expect(scrubbed.request).toEqual({
      url: "https://deskgear.test/reset-password?token=[Filtered]&x=1",
    })
    expect(scrubbed.tags).toEqual({ traceId: "t-1" })
    expect(scrubbed.user).toEqual({ id: "u-1" })
  })

  it("zostawia zdarzenie bez żądania bez zmian", () => {
    const event = { type: undefined, message: "boom" } as ErrorEvent

    expect(scrubEvent(event)).toEqual({ type: undefined, message: "boom" })
  })
})

describe("scrubBreadcrumb", () => {
  it("wycina token z wiadomości i argumentów logu z linkiem do resetu hasła", () => {
    const link = "https://deskgear.test/reset-password?token=sekret"
    const breadcrumb = {
      category: "console",
      message: `[password-reset] Link do resetu hasła: ${link}`,
      data: { arguments: [`[password-reset] Link do resetu hasła: ${link}`, 42] },
    }

    const scrubbed = scrubBreadcrumb(breadcrumb)

    expect(scrubbed.message).toBe(
      "[password-reset] Link do resetu hasła: https://deskgear.test/reset-password?token=[Filtered]",
    )
    expect(scrubbed.data?.arguments).toEqual([
      "[password-reset] Link do resetu hasła: https://deskgear.test/reset-password?token=[Filtered]",
      42,
    ])
  })

  it("wycina token z URL-i nawigacji oraz fetch i XHR, a zwykłe URL-e zostawia", () => {
    const navigation = scrubBreadcrumb({
      category: "navigation",
      data: { from: "/reset-password?token=sekret", to: "/products?page=2" },
    })
    const fetch = scrubBreadcrumb({
      category: "fetch",
      data: { url: "/api/reset?x=1&token=sekret", method: "GET" },
    })

    expect(navigation.data).toEqual({
      from: "/reset-password?token=[Filtered]",
      to: "/products?page=2",
    })
    expect(fetch.data).toEqual({ url: "/api/reset?x=1&token=[Filtered]", method: "GET" })
  })

  it("zostawia breadcrumb bez tokenu bez zmian", () => {
    const breadcrumb = { category: "console", message: "[site-header] błąd" }

    expect(scrubBreadcrumb(breadcrumb)).toEqual({
      category: "console",
      message: "[site-header] błąd",
    })
  })
})
