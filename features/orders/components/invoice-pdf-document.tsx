import path from "node:path"

import { Document, Font, Page, StyleSheet, Text, View } from "@react-pdf/renderer"

import { createLocaleTranslator } from "@/i18n/translator"
import { formatVariantAttributes } from "@/features/cart/format-variant-attributes"
import { formatDate } from "@/lib/date/format"
import { formatMoney } from "@/lib/money/format"

import { INVOICE_SELLER } from "../invoice-seller"
import { VAT_RATE_PERCENT } from "../invoice-vat"
import type { InvoiceDocumentData, InvoiceLine } from "../types"

// Faktura jest zawsze po polsku, bez względu na język żądania (R6.8, D4); dokument zostaje synchroniczny.
const t = createLocaleTranslator("pl")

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
  table: { marginTop: 32 },
  tableHeader: {
    flexDirection: "row",
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLOR_TEXT,
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLOR_BORDER,
  },
  headerCell: { fontSize: 8, lineHeight: 1.25, color: COLOR_MUTED },
  cell: { fontSize: 9, lineHeight: 1.3 },
  cellRight: { textAlign: "right" },
  cellMuted: { color: COLOR_MUTED },
  colPosition: { width: 24 },
  colName: { flex: 1, paddingRight: 8 },
  colQuantity: { width: 30 },
  colUnit: { width: 30, paddingLeft: 6 },
  colUnitNet: { width: 58 },
  colNet: { width: 60 },
  colRate: { width: 36 },
  colVat: { width: 54 },
  colGross: { width: 62 },
  summary: { marginTop: 24, alignItems: "flex-end" },
  summaryRow: { flexDirection: "row", width: 220, justifyContent: "space-between", marginTop: 4 },
  summaryLabel: { fontSize: 11, color: COLOR_MUTED },
  summaryValue: { fontSize: 11 },
  summaryTotal: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLOR_BORDER,
  },
  summaryTotalLabel: { fontSize: 12, fontWeight: 700 },
  summaryTotalValue: { fontSize: 14, fontWeight: 700 },
  payment: { marginTop: 16, alignItems: "flex-end" },
  paymentText: { fontSize: 11, color: COLOR_MUTED },
  paidText: { marginTop: 4, fontSize: 12, fontWeight: 700 },
})

// Nazwa pozycji (R13): produkt z wariantem pod nazwą, dostawa z nazwą metody (jak w podsumowaniu zamówienia).
function lineName(line: InvoiceLine, shippingMethod: string) {
  if (line.kind === "shipping") {
    const key = `orders.details.shippingMethods.${shippingMethod}`
    const label = t(key)
    return {
      title: t("orders.invoicePdf.table.shipping", {
        method: label === key ? shippingMethod : label,
      }),
      variant: "",
    }
  }
  return { title: line.productName, variant: formatVariantAttributes(line.attributes, t) }
}

// PDF faktury (R12): nagłówek z numerem, daty wystawienia i sprzedaży, numer zamówienia, a pod nimi kolumny
// Sprzedawca (R10, stałe z invoice-seller.ts) i Nabywca (R11, z zapisanego zamówienia). `creationDate` to chwila
// wystawienia, nie bieżąca: od niej zależy też identyfikator pliku, więc każde pobranie daje te same bajty (R5).
export function InvoicePdfDocument({
  invoice,
  orderNumber,
  buyer,
  shippingMethod,
  calculation,
}: InvoiceDocumentData) {
  const title = t("orders.invoicePdf.title", { number: invoice.number })
  const address = buyer.billingAddress
  const vatRate = t("orders.invoicePdf.table.rate", { rate: VAT_RATE_PERCENT })

  return (
    <Document title={title} language="pl-PL" creationDate={invoice.issuedAt}>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>{title}</Text>

        <View style={styles.meta}>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>{t("orders.invoicePdf.issuedAt")}</Text>
            <Text>{formatDate(invoice.issuedAt, "pl")}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>{t("orders.invoicePdf.saleDate")}</Text>
            <Text>{formatDate(invoice.saleDate, "pl")}</Text>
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

        <View style={styles.table}>
          <View style={styles.tableHeader} fixed>
            <Text style={[styles.headerCell, styles.colPosition]}>
              {t("orders.invoicePdf.table.position")}
            </Text>
            <Text style={[styles.headerCell, styles.colName]}>
              {t("orders.invoicePdf.table.name")}
            </Text>
            <Text style={[styles.headerCell, styles.colQuantity, styles.cellRight]}>
              {t("orders.invoicePdf.table.quantity")}
            </Text>
            <Text style={[styles.headerCell, styles.colUnit]}>
              {t("orders.invoicePdf.table.unit")}
            </Text>
            <Text style={[styles.headerCell, styles.colUnitNet, styles.cellRight]}>
              {t("orders.invoicePdf.table.unitNet")}
            </Text>
            <Text style={[styles.headerCell, styles.colNet, styles.cellRight]}>
              {t("orders.invoicePdf.table.net")}
            </Text>
            <Text style={[styles.headerCell, styles.colRate, styles.cellRight]}>
              {t("orders.invoicePdf.table.vatRate")}
            </Text>
            <Text style={[styles.headerCell, styles.colVat, styles.cellRight]}>
              {t("orders.invoicePdf.table.vat")}
            </Text>
            <Text style={[styles.headerCell, styles.colGross, styles.cellRight]}>
              {t("orders.invoicePdf.table.gross")}
            </Text>
          </View>
          {calculation.lines.map((line, index) => {
            const name = lineName(line, shippingMethod)
            return (
              <View key={index} style={styles.tableRow} wrap={false}>
                <Text style={[styles.cell, styles.colPosition]}>{index + 1}</Text>
                <View style={styles.colName}>
                  <Text style={styles.cell}>{name.title}</Text>
                  {name.variant ? (
                    <Text style={[styles.cell, styles.cellMuted]}>{name.variant}</Text>
                  ) : null}
                </View>
                <Text style={[styles.cell, styles.colQuantity, styles.cellRight]}>
                  {line.quantity}
                </Text>
                <Text style={[styles.cell, styles.cellMuted, styles.colUnit]}>
                  {t("orders.invoicePdf.table.unitValue")}
                </Text>
                <Text style={[styles.cell, styles.colUnitNet, styles.cellRight]}>
                  {formatMoney(line.unitNet, "pl")}
                </Text>
                <Text style={[styles.cell, styles.colNet, styles.cellRight]}>
                  {formatMoney(line.net, "pl")}
                </Text>
                <Text style={[styles.cell, styles.colRate, styles.cellRight]}>{vatRate}</Text>
                <Text style={[styles.cell, styles.colVat, styles.cellRight]}>
                  {formatMoney(line.vat, "pl")}
                </Text>
                <Text style={[styles.cell, styles.colGross, styles.cellRight]}>
                  {formatMoney(line.gross, "pl")}
                </Text>
              </View>
            )
          })}
        </View>

        <View style={styles.summary} wrap={false}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>{t("orders.invoicePdf.summary.totalNet")}</Text>
            <Text style={styles.summaryValue}>{formatMoney(calculation.totalNet, "pl")}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>
              {t("orders.invoicePdf.summary.vat", { rate: VAT_RATE_PERCENT })}
            </Text>
            <Text style={styles.summaryValue}>{formatMoney(calculation.totalVat, "pl")}</Text>
          </View>
          <View style={[styles.summaryRow, styles.summaryTotal]}>
            <Text style={styles.summaryTotalLabel}>
              {t("orders.invoicePdf.summary.totalGross")}
            </Text>
            <Text style={styles.summaryTotalValue}>
              {formatMoney(calculation.totalGross, "pl")}
            </Text>
          </View>
          <View style={styles.payment}>
            <Text style={styles.paymentText}>{t("orders.invoicePdf.summary.paymentMethod")}</Text>
            <Text style={styles.paidText}>
              {t("orders.invoicePdf.summary.paid", {
                amount: formatMoney(calculation.totalGross, "pl"),
              })}
            </Text>
          </View>
        </View>
      </Page>
    </Document>
  )
}
