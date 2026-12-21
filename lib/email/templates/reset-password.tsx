import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components"

import type { Locale } from "@/i18n/locale"
import { createLocaleTranslator } from "@/i18n/translator"

type ResetPasswordEmailProps = {
  resetLink: string
  locale: Locale
}

// Mail z linkiem do zmiany hasła (D5). Style inline — klienci pocztowi nie czytają klas Tailwinda.
export function ResetPasswordEmail({ resetLink, locale }: ResetPasswordEmailProps) {
  const t = createLocaleTranslator(locale)
  return (
    <Html lang={locale}>
      <Head />
      <Preview>{t("auth.resetEmail.preview")}</Preview>
      <Body style={{ backgroundColor: "#f4f4f5", fontFamily: "Arial, sans-serif", margin: 0 }}>
        <Container
          style={{ backgroundColor: "#ffffff", margin: "24px auto", maxWidth: 480, padding: 24 }}
        >
          <Heading as="h1" style={{ fontSize: 22, margin: "0 0 16px" }}>
            {t("auth.resetEmail.heading")}
          </Heading>
          <Text style={{ fontSize: 15, lineHeight: "22px" }}>{t("auth.resetEmail.intro")}</Text>
          <Section style={{ margin: "24px 0" }}>
            <Button
              href={resetLink}
              style={{
                backgroundColor: "#18181b",
                borderRadius: 6,
                color: "#ffffff",
                fontSize: 15,
                padding: "12px 20px",
              }}
            >
              {t("auth.resetEmail.button")}
            </Button>
          </Section>
          <Text style={{ fontSize: 14, lineHeight: "20px" }}>{t("auth.resetEmail.validity")}</Text>
          <Text style={{ color: "#71717a", fontSize: 14, lineHeight: "20px" }}>
            {t("auth.resetEmail.ignore")}
          </Text>
        </Container>
      </Body>
    </Html>
  )
}
