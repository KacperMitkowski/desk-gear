"use client"

import { useTranslations } from "next-intl"
import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"

// Wrapper sonnera spięty z next-themes — toasty zmieniają motyw razem z resztą UI.
// Nazwa obszaru dla czytnika ekranu idzie z tłumaczeń (R11), bo domyślna z biblioteki jest po angielsku.
function Toaster(props: ToasterProps) {
  const { theme = "system" } = useTheme()
  const t = useTranslations()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      containerAriaLabel={t("layout.notifications")}
      {...props}
    />
  )
}

export { Toaster }
