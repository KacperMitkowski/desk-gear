import { test, expect } from "@playwright/test"

test("homepage loads", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("heading", { name: "DESKGEAR" })).toBeVisible()

  await page.getByRole("main").getByRole("link", { name: "Przeglądaj produkty" }).click()
  await expect(page).toHaveURL(/\/products$/)
})
