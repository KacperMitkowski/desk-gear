import { cookies } from "next/headers"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("next/headers", () => ({ cookies: vi.fn() }))

import { setLocale } from "./set-locale.action"

const set = vi.fn()

describe("setLocale", () => {
  beforeEach(() => {
    set.mockReset()
    vi.mocked(cookies).mockResolvedValue({ set } as never)
  })

  it.each(["pl", "en"])(
    "zapisuje ciasteczko __dg_locale z wartością %s ważne rok dla całego serwisu",
    async (locale) => {
      await setLocale(locale)

      expect(set).toHaveBeenCalledTimes(1)
      expect(set).toHaveBeenCalledWith(
        "__dg_locale",
        locale,
        expect.objectContaining({ path: "/", maxAge: 60 * 60 * 24 * 365 }),
      )
    },
  )

  it.each(["de", "EN", ""])("nie zapisuje ciasteczka dla nieznanego języka %j", async (locale) => {
    await setLocale(locale)

    expect(set).not.toHaveBeenCalled()
  })
})
