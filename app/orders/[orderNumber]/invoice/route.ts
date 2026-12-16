import { getInvoicePdf } from "@/features/orders/services/invoice.service"
import type { InvoiceViewer } from "@/features/orders/types"
import { auth } from "@/lib/auth/auth"
import { readOrderCookie } from "@/lib/orders/order-cookie"

// @react-pdf/renderer i font z dysku działają tylko w runtime Node (D6).
export const runtime = "nodejs"

// Kto pobiera (R17): admin po roli z sesji, zalogowany po userId, gość po numerze z podpisanego cookie zamówienia.
async function getViewer(): Promise<InvoiceViewer> {
  const user = (await auth())?.user
  if (user?.id) return user.role === "ADMIN" ? { kind: "admin" } : { kind: "user", userId: user.id }
  return { kind: "guest", cookieOrderNumber: await readOrderCookie() }
}

// PDF faktury jako załącznik `faktura-FV-<rok>-<n>.pdf` (R16). Każdy przypadek bez dostępu albo bez faktury to ten sam
// pusty 404 (R18). Dokument z danymi nabywcy nie trafia do współdzielonych cache'y.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ orderNumber: string }> },
): Promise<Response> {
  const { orderNumber } = await params
  const pdf = await getInvoicePdf(orderNumber, await getViewer())
  if (!pdf) return new Response(null, { status: 404 })

  return new Response(new Uint8Array(pdf.content), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${pdf.fileName}"`,
      "Cache-Control": "private, no-store",
    },
  })
}
