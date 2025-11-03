"use client"

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { formatCurrencyNGN } from "@/lib/currency"
import { elementToPdfBlob } from "@/lib/pdf"
import { sharePdfFile } from "@/lib/share"
import { shareFileToEmail } from "@/lib/email"
import { useToast } from "@/hooks/use-toast"
import Image from "next/image"
import React, { useRef, useState } from "react"

interface PrintPreviewDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  receipt: any
  settings: any
}

export function PrintPreviewDialog({ open, onOpenChange, receipt, settings }: PrintPreviewDialogProps) {
  const { toast } = useToast()
  const printRef = useRef<HTMLDivElement>(null)
  const [sharing, setSharing] = useState(false)
  const [emailSending, setEmailSending] = useState(false)

  const handleShareWhatsApp = async () => {
    if (!printRef.current) return
    setSharing(true)
    try {
      const filename = `Receipt-${receipt?.receiptNo || "MyProof"}.pdf`
      const { file } = await elementToPdfBlob(printRef.current, filename)

      const raw = (receipt?.clientPhone || "").replace(/\D+/g, "")
      const phoneE164 =
        raw.startsWith("0") ? `234${raw.slice(1)}` :
        raw.startsWith("234") ? raw :
        raw || undefined

      // No prefilled text on desktop; mobile share will attach the PDF
      await sharePdfFile(file, filename, { phoneE164 })

    } catch (err) {
      console.error("Share failed:", err)
      toast({
        title: "Sharing failed",
        description: "Couldn’t share the PDF. It has been downloaded instead.",
        variant: "destructive",
      })
    } finally {
      setSharing(false)
    }
  }

  const handleSendEmail = async () => {
    if (!printRef.current) return

    // Use client's email if present; otherwise prompt
    let to = (receipt?.clientEmail || "").trim()
    if (!to) {
      to = window.prompt("Enter recipient email address:")?.trim() || ""
    }
    if (!to) {
      toast({ title: "No email provided", description: "Please enter an email address.", variant: "destructive" })
      return
    }

    setEmailSending(true)
    try {
      const filename = `Receipt-${receipt?.receiptNo || "MyProof"}.pdf`
      const { file } = await elementToPdfBlob(printRef.current, filename)

      const subject = `Receipt ${receipt?.receiptNo || ""} – ${settings?.businessName || "MyProof"}`
      const body = "Please find your receipt details below"

      // Mobile: attaches PDF in Mail/Gmail; Desktop: downloads PDF and opens Gmail compose prefilled
      await shareFileToEmail(file, { to, subject, body })

      toast({ title: "Compose opened", description: "If on desktop, attach the downloaded PDF before sending." })
    } catch (err: any) {
      console.error(err)
      toast({ title: "Couldn’t prepare email", description: err?.message || "Try again.", variant: "destructive" })
    } finally {
      setEmailSending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Preview</DialogTitle>
        </DialogHeader>

        {/* Action row */}
        <div className="mb-4 flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleSendEmail}
            disabled={emailSending}
            title="Send receipt via email"
          >
            {emailSending ? "Preparing…" : "Send via Email"}
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={handleShareWhatsApp}
            disabled={sharing}
            title="Share PDF to WhatsApp"
          >
            {sharing ? "Preparing…" : "Share to WhatsApp"}
          </Button>
        </div>

        <div
          id="print-area"
          ref={printRef}
          className="print:p-0 p-8 bg-white text-black print:shadow-none shadow-lg"
        >
          {/* Header */}
          <div className="text-center mb-6">
            {/* Logo */}
            <div className="flex justify-center">
              <Image
                src="/belfiore logo.png"
                alt={settings?.businessName || "BEL FIORE"}
                width={200}
                height={200}
                className="h-12 w-auto"
                priority
              />
            </div>
            <div className="text-sm mt-2">
              <div>Receipt No: {receipt.receiptNo}</div>
              <div>Date: {new Date(receipt.date).toLocaleString()}</div>
              <div>Branch: {receipt.branch}</div>
            </div>
          </div>

          {/* Client Info */}
          <div className="mb-6">
            <div className="font-semibold">Client's Name & Address:</div>
            <div>{receipt.clientName}</div>
            {receipt.clientAddress && <div>{receipt.clientAddress}</div>}
            {receipt.clientPhone && <div>Phone: {receipt.clientPhone}</div>}
            {receipt.clientEmail && <div>Email: {receipt.clientEmail}</div>}
          </div>

          {/* Items Table */}
          <table className="w-full border-collapse border border-gray-300 mb-6">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-gray-300 p-2 text-left">S/N</th>
                <th className="border border-gray-300 p-2 text-left">DESCRIPTION</th>
                <th className="border border-gray-300 p-2 text-right">QTY</th>
                <th className="border border-gray-300 p-2 text-right">AMOUNT (₦)</th>
              </tr>
            </thead>
            <tbody>
              {receipt.items.map((item: any, index: number) => (
                <tr key={item.id}>
                  <td className="border border-gray-300 p-2">{index + 1}</td>
                  <td className="border border-gray-300 p-2">{item.description}</td>
                  <td className="border border-gray-300 p-2 text-right">{item.qty}</td>
                  <td className="border border-gray-300 p-2 text-right">{formatCurrencyNGN(item.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totals */}
          <div className="mb-6">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span>{formatCurrencyNGN(receipt.totals.subtotal)}</span>
            </div>
            {receipt.totals.discount > 0 && (
              <div className="flex justify-between">
                <span>Discount:</span>
                <span>-{formatCurrencyNGN(receipt.totals.discount)}</span>
              </div>
            )}
            {receipt.totals.vat > 0 && (
              <div className="flex justify-between">
                <span>VAT/TAX:</span>
                <span>{formatCurrencyNGN(receipt.totals.vat)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-lg border-t pt-2">
              <span>TOTAL:</span>
              <span>{formatCurrencyNGN(receipt.totals.total)}</span>
            </div>
          </div>

          {/* Amount in Words */}
          <div className="mb-6">
            <div className="font-semibold">Amount in Words:</div>
            <div className="capitalize">{receipt.amountInWords}</div>
          </div>

          {/* Payment Info */}
          <div className="mb-6">
            <div className="flex items-center gap-4 mb-2">
              <span className="font-semibold">Mode of Payment:</span>
              <div className="flex gap-4">
                <span>Cheque ☐</span>
                <span>Cash ☐</span>
                <span>Transfer ☐</span>
                <span>POS ☐</span>
              </div>
            </div>
            <div>Selected: {receipt.paymentMethod}</div>
            {receipt.reference && <div>Reference: {receipt.reference}</div>}
          </div>

          {/* Signature Lines (only BELFIORE side) */}
          <div className="mt-12 flex justify-end">
            <div className="text-center">
              <div className="h-10 flex items-end justify-center">
                <div className="font-semibold uppercase tracking-wider">
                  {settings?.signatureRight || "BELFIORE"}
                </div>
              </div>
              <div className="border-t border-gray-400 pt-2">
                <div>For: {settings.businessName}</div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="text-center mt-8 text-sm"></div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
