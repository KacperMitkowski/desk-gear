import { render } from "@testing-library/react"
import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl"
import type { ReactElement } from "react"

import { messages as plMessages } from "@/i18n/messages"

type IntlOptions = {
  locale?: string
  messages?: AbstractIntlMessages
}

/**
 * Renderuje element w providerze next-intl. Domyślnie po polsku z komunikatami PL (D10);
 * `locale` i `messages` pozwalają sprawdzić inny język (np. "en" z komunikatem EN).
 */
export function renderWithIntl(
  ui: ReactElement,
  { locale = "pl", messages = plMessages as unknown as AbstractIntlMessages }: IntlOptions = {},
) {
  return render(
    <NextIntlClientProvider locale={locale} messages={messages}>
      {ui}
    </NextIntlClientProvider>,
  )
}
