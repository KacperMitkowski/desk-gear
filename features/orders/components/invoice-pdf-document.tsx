import path from "node:path"

import { Document, Font, Page, StyleSheet, Text, View } from "@react-pdf/renderer"

import { t } from "@/i18n/translate"
import { formatDate } from "@/lib/date/format"

import { INVOICE_SELLER } from "../invoice-seller"
import type { InvoiceDocumentData } from "../types"

// Standardowe fonty PDF nie mają polskich znaków, więc PDF używa Roboto z repo (D6). Ścieżka od katalogu
// projektu: next.config.ts dołącza te pliki do funkcji route'a (outputFileTracingIncludes).
const FONT_FAMILY = "Roboto"
const FONTS_DIR = path.join(process.cwd(), "features", "orders", "fonts")
Font.register({
  family: FONT_FAMILY,
  fonts: [
    { src: path.join(FONTS_DIR, "Roboto-Regular.ttf"), fontWeight: 400 },
    { src: path.join(FONTS_DIR, "Roboto-Bold.ttf"), fontWeight: 700 },
  ],
})
// Bez dzielenia wyrazów: domyślne reguły są angielskie i łamałyby polskie słowa w złych miejscach.
Font.registerHyphenationCallback((word) => [word])

// Kolory tokenów sklepu (foreground, muted-foreground, border) w hex, bo PDF nie zna zmiennych CSS.
const COLOR_TEXT = "#09090b"
const COLOR_MUTED = "#71717a"
const COLOR_BORDER = "#e4e4e7"

const styles = StyleSheet.create({
  page: {
    paddingVertical: 48,
    paddingHorizontal: 48,
    fontFamily: FONT_FAMILY,
    fontSize: 12,
    lineHeight: 1.33,
    color: COLOR_TEXT,
  },
  title: { fontSize: 22, fontWeight: 700, lineHeight: 1.27 },
  meta: { marginTop: 16 },
  metaRow: { flexDirection: "row", marginTop: 4 },
  metaLabel: { width: 128, fontSize: 11, color: COLOR_MUTED },
  parties: {
    flexDirection: "row",
    marginTop: 32,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: COLOR_BORDER,
  },
  party: { flex: 1 },
  partyGap: { width: 32 },
  partyLabel: {
    marginBottom: 8,
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: COLOR_MUTED,
  },
  partyName: { fontWeight: 700 },
  note: { marginTop: 8, fontSize: 11, color: COLOR_MUTED },
})

// PDF faktury (R12): nagłówek z numerem, daty wystawienia i sprzedaży, numer zamówienia, a pod nimi kolumny
// Sprzedawca (R10, stałe z invoice-seller.ts) i Nabywca (R11, z zapisanego zamówienia). `creationDate` to chwila
// wystawienia, nie bieżąca: od niej zależy też identyfikator pliku, więc każde pobranie daje te same bajty (R5).
export function InvoicePdfDocument({ invoice, orderNumber, buyer }: InvoiceDocumentData) {
  const title = t("orders.invoicePdf.title", { number: invoice.number })
  const address = buyer.billingAddress

  return (
    <Document title={title} language="pl-PL" creationDate={invoice.issuedAt}>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>{title}</Text>

        <View style={styles.meta}>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>{t("orders.invoicePdf.issuedAt")}</Text>
            <Text>{formatDate(invoice.issuedAt)}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>{t("orders.invoicePdf.saleDate")}</Text>
            <Text>{formatDate(invoice.saleDate)}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>{t("orders.invoicePdf.orderNumber")}</Text>
            <Text>{orderNumber}</Text>
          </View>
        </View>

        <View style={styles.parties}>
          <View style={styles.party}>
            <Text style={styles.partyLabel}>{t("orders.invoicePdf.seller")}</Text>
            <Text style={styles.partyName}>{INVOICE_SELLER.name}</Text>
            <Text>{INVOICE_SELLER.street}</Text>
            <Text>{INVOICE_SELLER.postalCity}</Text>
            <Text>{t("orders.invoicePdf.vatId", { vatId: INVOICE_SELLER.vatId })}</Text>
            <Text style={styles.note}>{INVOICE_SELLER.note}</Text>
          </View>
          <View style={styles.partyGap} />
          <View style={styles.party}>
            <Text style={styles.partyLabel}>{t("orders.invoicePdf.buyer")}</Text>
            <Text style={styles.partyName}>{address.fullName}</Text>
            <Text>{address.line1}</Text>
            {address.line2 ? <Text>{address.line2}</Text> : null}
            <Text>
              {t("orders.details.address.postalCity", {
                postalCode: address.postalCode,
                city: address.city,
              })}
            </Text>
            <Text>{address.country}</Text>
            <Text>{t("orders.invoicePdf.vatId", { vatId: buyer.vatId })}</Text>
          </View>
        </View>
      </Page>
    </Document>
  )
}
