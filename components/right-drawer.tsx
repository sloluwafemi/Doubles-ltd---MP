"use client"

import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetClose } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Mail, MessageCircle, X, Download } from "lucide-react"
import { formatCurrencyNGN } from "@/lib/currency"
import { computeTotals, type Receipt } from "@/lib/totals"

interface RightDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  receipt: Receipt | null
}

export function RightDrawer({ open, onOpenChange, receipt }: RightDrawerProps) {
  if (!receipt) return null

  // ---- SAFER TOTALS: fall back to item.amount math when computeTotals doesn’t match saved rows ----
  const computed = computeTotals(
    receipt.items,
    receipt.receiptDiscountValue,
    receipt.receiptDiscountType,
    receipt.vatPercent,
  )

  const derivedSubtotal = (receipt.items || []).reduce((sum, it: any) => {
    const byAmount = Number(it?.amount ?? 0)
    const byCalc = Number(it?.qty ?? 0) * Number(it?.unitPrice ?? 0)
    // prefer explicit 'amount' if present, else qty*unitPrice
    return sum + (isFinite(byAmount) && byAmount > 0 ? byAmount : byCalc)
  }, 0)

  const needFallback =
    !isFinite(Number(computed.total)) ||
    (Number(computed.total) <= 0 && derivedSubtotal > 0)

  let totals = computed
  if (needFallback) {
    const discType = receipt.receiptDiscountType || "percent"
    const discVal = Number(receipt.receiptDiscountValue || 0)
    const vatPct = Number(receipt.vatPercent || 0)

    const discount =
      discType === "percent" ? (derivedSubtotal * discVal) / 100 : discVal

    const base = Math.max(0, derivedSubtotal - discount)
    const vat = (vatPct / 100) * base
    const total = Math.max(0, base + vat)

    totals = {
      subtotal: derivedSubtotal,
      discount,
      vat,
      total,
    }
  }
  // -----------------------------------------------------------------------------------------------

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Paid":
        return "bg-[#06B6D4]/10 text-[#06B6D4] border-[#06B6D4]/20"
      case "Part-Paid":
        return "bg-amber-100 text-amber-800 border-amber-200"
      case "Unpaid":
        return "bg-red-100 text-red-800 border-red-200"
      default:
        return ""
    }
  }

  const handleEmailShare = () => {
    const subject = encodeURIComponent(`Receipt ${receipt.receiptNo}`)
    const body = encodeURIComponent(
      [
        `Receipt No: ${receipt.receiptNo}`,
        `Date: ${new Date(receipt.date).toLocaleString()}`,
        `Client: ${receipt.clientName}`,
        `Total: ${formatCurrencyNGN(totals.total)}`,
      ].join("\n"),
    )
    window.open(`mailto:?subject=${subject}&body=${body}`, "_blank")
  }

  const handleWhatsAppShare = () => {
    const text = encodeURIComponent(
      [
        `Receipt ${receipt.receiptNo}`,
        `Date: ${new Date(receipt.date).toLocaleString()}`,
        `Client: ${receipt.clientName}`,
        `Total: ${formatCurrencyNGN(totals.total)}`,
      ].join("\n"),
    )
    window.open(`https://wa.me/?text=${text}`, "_blank")
  }

  // PDF export (kept, but now uses the corrected 'totals')
  const pdfMoney = (n: number) =>
    `NGN ${Number(n || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

  const downloadPdf = async () => {
    const [{ jsPDF }, autoTableMod] = await Promise.all([import("jspdf"), import("jspdf-autotable")])
    const autoTable = (autoTableMod as any).default

    const doc = new jsPDF({ unit: "pt" })
    const margin = 48
    const pageWidth = doc.internal.pageSize.getWidth()
    const contentWidth = pageWidth - margin * 2
    let y = margin

    doc.setFont("helvetica", "bold")
    doc.setFontSize(20)
    doc.text("Receipt", margin, y)
    y += 28

    doc.setFont("helvetica", "normal")
    doc.setFontSize(11)
    ;[
      `Receipt No: ${receipt.receiptNo || "-"}`,
      `Date: ${new Date(receipt.date).toLocaleString()}`,
      `Client: ${receipt.clientName || "-"}`,
      `Status: ${receipt.status || "-"}`,
    ].forEach((l) => {
      doc.text(l, margin, y)
      y += 16
    })
    y += 6

    autoTable(doc, {
      startY: y,
      head: [["Description", "Qty", "Amount"]],
      body: receipt.items.map((it) => [
        it.description || "",
        String(it.qty ?? 0),
        pdfMoney(Number(it.amount ?? 0) || (Number(it.qty || 0) * Number(it.unitPrice || 0))),
      ]),
      styles: { font: "helvetica", fontSize: 10, cellPadding: 6 },
      headStyles: { fillColor: [245, 245, 245], textColor: 0, halign: "left" },
      columnStyles: { 1: { halign: "right", cellWidth: 60 }, 2: { halign: "right", cellWidth: 120 } },
      theme: "grid",
      margin: { left: margin, right: margin },
      tableWidth: contentWidth,
    })
    y = (doc as any).lastAutoTable.finalY + 18

    const totalsRows: Array<[string, string]> = [
      ["Subtotal:", pdfMoney(totals.subtotal)],
      ...(totals.discount > 0 ? [["Discount:", `- ${pdfMoney(totals.discount)}`]] : []),
      ...(totals.vat > 0 ? [["VAT:", pdfMoney(totals.vat)]] : []),
      ["Total:", pdfMoney(totals.total)],
      ["Amount Received:", pdfMoney(receipt.amountReceived || 0)],
      ["Balance:", pdfMoney((totals.total || 0) - (receipt.amountReceived || 0))],
    ]

    const totalsTableWidth = Math.min(320, contentWidth)
    autoTable(doc, {
      startY: y,
      head: [["", ""]],
      body: totalsRows,
      styles: { font: "helvetica", fontSize: 11, cellPadding: 6 },
      theme: "plain",
      columnStyles: { 0: { halign: "left" }, 1: { halign: "right" } },
      margin: { left: pageWidth - margin - totalsTableWidth, right: margin },
      tableWidth: totalsTableWidth,
      didParseCell: (data: any) => {
        if (data.section === "body" && totalsRows[data.row.index][0] === "Total:") {
          data.cell.styles.fontStyle = "bold"
        }
      },
    })
    y = (doc as any).lastAutoTable.finalY + 18

    if (receipt.amountInWords) {
      doc.setFont("helvetica", "bold")
      doc.setFontSize(12)
      doc.text("Amount in Words:", margin, y)
      y += 16
      doc.setFont("helvetica", "normal")
      const text = doc.splitTextToSize(receipt.amountInWords.toLowerCase(), contentWidth)
      doc.text(text, margin, y)
    }

    const filename = `Receipt_${receipt.receiptNo || "myproof"}.pdf`
    doc.save(filename)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="h-full w-full sm:max-w-md md:max-w-lg lg:max-w-xl xl:max-w-2xl overflow-y-auto p-0"
      >
        <SheetHeader className="sticky top-0 z-10 bg-background border-b px-6 py-4">
          <div className="flex items-center justify-between gap-3">
            <SheetTitle className="text-base font-semibold">Receipt Details</SheetTitle>

            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground hidden sm:inline">Share to:</span>

              <Button variant="ghost" size="icon" aria-label="Share via email" onClick={handleEmailShare} className="h-8 w-8">
                <Mail className="h-4 w-4" />
              </Button>

              <Button variant="ghost" size="icon" aria-label="Share via WhatsApp" onClick={handleWhatsAppShare} className="h-8 w-8">
                <MessageCircle className="h-4 w-4" />
              </Button>

              <Button variant="ghost" size="icon" aria-label="Download as PDF" onClick={downloadPdf} className="h-8 w-8">
                <Download className="h-4 w-4" />
              </Button>

              <SheetClose asChild>
                <Button variant="ghost" size="icon" aria-label="Close" className="h-8 w-8">
                  <X className="h-4 w-4" />
                </Button>
              </SheetClose>
            </div>
          </div>
        </SheetHeader>

        {/* Body — unchanged */}
        <div className="px-6 py-5 space-y-6">
          {/* Receipt Info */}
          <div className="space-y-3">
            <h3 className="font-medium">Receipt Information</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Receipt No:</span>
                <div className="font-mono">{receipt.receiptNo}</div>
              </div>
              <div>
                <span className="text-muted-foreground">Date:</span>
                <div>{new Date(receipt.date).toLocaleString()}</div>
              </div>
              <div>
                <span className="text-muted-foreground">Branch:</span>
                <div>{receipt.branch}</div>
              </div>
              <div>
                <span className="text-muted-foreground">Handled By:</span>
                <div>{receipt.handledBy}</div>
              </div>
              <div className="col-span-2">
                <span className="text-muted-foreground">Status:</span>
                <div className="mt-1">
                  <Badge className={getStatusColor(receipt.status)}>{receipt.status}</Badge>
                </div>
              </div>
            </div>
          </div>

          {/* Client Info */}
          <div className="space-y-3">
            <h3 className="font-medium">Client Information</h3>
            <div className="space-y-2 text-sm">
              <div>
                <span className="text-muted-foreground">Name:</span>
                <div>{receipt.clientName}</div>
              </div>
              {receipt.clientAddress && (
                <div>
                  <span className="text-muted-foreground">Address:</span>
                  <div>{receipt.clientAddress}</div>
                </div>
              )}
              {receipt.clientPhone && (
                <div>
                  <span className="text-muted-foreground">Phone:</span>
                  <div>{receipt.clientPhone}</div>
                </div>
              )}
              {receipt.clientEmail && (
                <div>
                  <span className="text-muted-foreground">Email:</span>
                  <div>{receipt.clientEmail}</div>
                </div>
              )}
              {receipt.clientId && (
                <div>
                  <span className="text-muted-foreground">Client ID:</span>
                  <div>{receipt.clientId}</div>
                </div>
              )}
            </div>
          </div>

          {/* Items */}
          <div className="space-y-3">
            <h3 className="font-medium">Items</h3>
            <div className="border rounded-lg overflow-hidden overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Description</TableHead>
                    <TableHead className="text-xs text-right">Qty</TableHead>
                    <TableHead className="text-xs text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {receipt.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-sm">{item.description}</TableCell>
                      <TableCell className="text-sm text-right">{item.qty}</TableCell>
                      <TableCell className="text-sm text-right">{formatCurrencyNGN(item.amount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          {/* Totals */}
          <div className="space-y-3">
            <h3 className="font-medium">Totals</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal:</span>
                <span>{formatCurrencyNGN(totals.subtotal)}</span>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Discount:</span>
                  <span>-{formatCurrencyNGN(totals.discount)}</span>
                </div>
              )}
              {totals.vat > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">VAT:</span>
                  <span>{formatCurrencyNGN(totals.vat)}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold text-base border-t pt-2">
                <span>Total:</span>
                <span>{formatCurrencyNGN(totals.total)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Amount Received:</span>
                <span>{formatCurrencyNGN(receipt.amountReceived)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Balance:</span>
                <span className={totals.total - receipt.amountReceived > 0 ? "text-red-600" : "text-green-600"}>
                  {formatCurrencyNGN(totals.total - receipt.amountReceived)}
                </span>
              </div>
            </div>
          </div>

          {/* Payment Info */}
          <div className="space-y-3">
            <h3 className="font-medium">Payment Information</h3>
            <div className="space-y-2 text-sm">
              <div>
                <span className="text-muted-foreground">Payment Method:</span>
                <div>{receipt.paymentMethod}</div>
              </div>
              {receipt.reference && (
                <div>
                  <span className="text-muted-foreground">Reference:</span>
                  <div>{receipt.reference}</div>
                </div>
              )}
              {receipt.amountInWords && (
                <div>
                  <span className="text-muted-foreground">Amount in Words:</span>
                  <div className="capitalize">{receipt.amountInWords}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
