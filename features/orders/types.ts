import type { Locale } from "@/i18n/locale"
import type { OrderStatus, Prisma } from "@/lib/generated/prisma"
import type { Money } from "@/lib/money/types"

// Opcje zmiany statusu (R2, R4, R6): bez `changedById` zmiana jest systemowa (null w historii);
// `tx` to transakcja z zewnątrz (np. tworzenie zamówienia), bez niej serwis otwiera własną.
export type ChangeStatusOptions = {
  changedById?: string
  reason?: string
  tx?: Prisma.TransactionClient
}

// Wynik zmiany statusu (D2): nowy status, bez ponownego odczytu z bazy.
export type ChangeStatusOutcome = {
  status: OrderStatus
}

// Adres zamówienia (D1): pola zapisywane bez walidacji formatu; walidację robi checkout (#47).
export type OrderAddress = {
  fullName: string
  line1: string
  line2?: string
  city: string
  postalCode: string
  country: string
}

// Wejście `placeOrder` (D1, D3): kwoty w `Money`, dane zapisywane tak, jak przyszły.
export type PlaceOrderInput = {
  email: string
  shippingMethod: string
  shippingCost: Money
  shippingAddress: OrderAddress
  billingAddress?: OrderAddress
  invoiceRequired: boolean
  vatId?: string
  // Język żądania, w którym złożono zamówienie (R1, R6): wymagany, żeby pominięcie zgłosił `tsc`.
  locale: Locale
}

// Wynik `placeOrder` (D2): tylko to, czego potrzebuje przekierowanie na podziękowanie.
export type PlaceOrderResult = {
  orderId: string
  orderNumber: string
}

// Pozycja zamówienia ze snapshotów (R16, D5): nazwa i atrybuty z chwili zakupu, nie z bieżącego produktu.
export type OrderItemView = {
  id: string
  productName: string
  attributes: Record<string, unknown>
  quantity: number
  unitPrice: Money
}

// Faktura zamówienia (D1): NIP i adres do faktury, w którym `fullName` to nazwa firmy, oraz numer z rekordu faktury
// (`null`, gdy zamówienie go nie ma: PENDING albo opłacone przed wdrożeniem, R19, R21).
export type OrderInvoice = {
  vatId: string
  billingAddress: OrderAddress
  number: string | null
}

// Wpis historii statusów zamówienia (D1): nowy status i moment zmiany.
export type OrderStatusEntry = {
  status: OrderStatus
  changedAt: Date
}

// Zamówienie z pozycjami do strony podziękowania (R16, R18) i szczegółów w koncie (D1); kwoty jako `Money`.
// `statusHistory` od najstarszej zmiany; strona podziękowania go nie pokazuje.
export type OrderView = {
  id: string
  orderNumber: string
  userId: string | null
  email: string
  status: OrderStatus
  // Język, w którym złożono zamówienie (maile, faktura, płatność); strony sklepu używają języka żądania.
  locale: Locale
  createdAt: Date
  statusHistory: OrderStatusEntry[]
  shippingMethod: string
  shippingAddress: OrderAddress
  // `null` dla zamówienia bez faktury, także gdy brakuje NIP-u lub adresu do faktury (R8, D3).
  invoice: OrderInvoice | null
  subtotal: Money
  shipping: Money
  total: Money
  items: OrderItemView[]
}

// Wpis historii statusów w panelu admina (D2): jak `OrderStatusEntry` plus e-mail autora zmiany;
// `null` dla zmiany systemowej i dla usuniętego autora.
export type AdminOrderStatusEntry = OrderStatusEntry & {
  authorEmail: string | null
}

// Zamówienie dla panelu admina (R1, R4, D2): jak `OrderView`, ale zamiast `userId` tylko informacja, czy zamówienie
// ma konto klienta (`hasAccount`), a historia niesie autorów zmian.
export type AdminOrderView = Omit<OrderView, "userId" | "statusHistory"> & {
  hasAccount: boolean
  statusHistory: AdminOrderStatusEntry[]
}

// Kto otwiera stronę podziękowania (R17): zalogowany po userId albo gość z numerem z cookie zamówienia.
export type OrderViewer =
  | { kind: "user"; userId: string }
  | { kind: "guest"; cookieOrderNumber: string | null }

// Kto pobiera PDF faktury (R17): admin dla każdego zamówienia albo widz jak na stronach zamówienia (`OrderViewer`).
export type InvoiceViewer = { kind: "admin" } | OrderViewer

// Rekord faktury zamówienia (R4): numer `FV/<rok>/<n>`, chwila wystawienia i dzień sprzedaży (północ UTC dnia z Europe/Warsaw).
export type InvoiceRecord = {
  number: string
  issuedAt: Date
  saleDate: Date
}

// Kwoty pozycji faktury (R8): brutto, netto, VAT i cena jednostkowa netto; VAT to brutto minus netto.
export type InvoiceLineAmounts = {
  quantity: number
  unitNet: Money
  net: Money
  vat: Money
  gross: Money
}

// Pozycja faktury (R13, R14): produkt ze snapshotu zamówienia albo dostawa (tylko gdy płatna).
export type InvoiceLine =
  | ({
      kind: "product"
      productName: string
      attributes: Record<string, unknown>
    } & InvoiceLineAmounts)
  | ({ kind: "shipping" } & InvoiceLineAmounts)

// Pozycje i sumy faktury (R9): razem netto i VAT to sumy pozycji, razem brutto to `total` zamówienia.
export type InvoiceCalculation = {
  lines: InvoiceLine[]
  totalNet: Money
  totalVat: Money
  totalGross: Money
}

// Treść PDF faktury (R11-R15): rekord faktury, numer zamówienia, nabywca z zapisanego zamówienia, metoda dostawy
// (nazwa pozycji dostawy) i wyliczone pozycje z sumami. `locale` to język zamówienia (R10): teksty, kwoty, daty,
// kraj nabywcy i notka sprzedawcy są w nim, nie w języku żądania.
export type InvoiceDocumentData = {
  locale: Locale
  invoice: InvoiceRecord
  orderNumber: string
  buyer: OrderInvoice
  shippingMethod: string
  calculation: InvoiceCalculation
}

// PDF faktury do pobrania (R16): nazwa pliku załącznika i bajty dokumentu.
export type InvoicePdf = {
  fileName: string
  content: Buffer
}

// Wiersz listy zamówień klienta (R8): tylko to, co pokazuje tabela; kwota jako `Money`, data jako moment.
export type OrderListItem = {
  orderNumber: string
  createdAt: Date
  status: OrderStatus
  total: Money
}

// Strona listy zamówień klienta (R10): pozycje strony i metadane paginacji; `page` to wartość z adresu
// (po zwalidowaniu), więc może być większa niż `pageCount` - wtedy wołający przekierowuje (R12).
export type OrderListPage = {
  items: OrderListItem[]
  total: number
  page: number
  pageCount: number
}

// Wiersz listy zamówień w panelu admina (R2): numer, czas złożenia, e-mail klienta, status i kwota.
export type AdminOrderListItem = {
  orderNumber: string
  createdAt: Date
  email: string
  status: OrderStatus
  total: Money
}

// Strona listy zamówień admina (R4, R5): jak `OrderListPage`; `page` większe niż `pageCount` oznacza przekierowanie.
export type AdminOrderListPage = {
  items: AdminOrderListItem[]
  total: number
  page: number
  pageCount: number
}
