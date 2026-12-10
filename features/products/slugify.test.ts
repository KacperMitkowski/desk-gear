import { describe, expect, it } from "vitest"

import { slugify } from "./slugify"

describe("slugify", () => {
  it.each([
    ["Klawiatura Żółta Ąę-ŚĆ!", "klawiatura-zolta-ae-sc"],
    ["  --Mysz  Logitech MX 3S--  ", "mysz-logitech-mx-3s"],
    ["Łódź, Ńó: źćż", "lodz-no-zcz"],
    ["!!!", ""],
  ])("zamienia nazwę %j na slug %j", (name, slug) => {
    expect(slugify(name)).toBe(slug)
  })
})
