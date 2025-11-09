// lib/share.ts

type ShareOptions = {
  toEmail?: string;   // recipient for desktop compose
  subject?: string;
  body?: string;
};

/**
 * Share a PDF file.
 * - Mobile (iOS/Android): uses navigator.share with Files — the PDF is attached in the chosen app.
 * - Desktop: downloads the PDF, then opens Gmail compose in a new tab prefilled with to/subject/body.
 */
export async function sharePdfFile(file: File, opts: ShareOptions = {}) {
  // Try native share WITH FILES first (mobile)
  try {
    const nav: any = typeof navigator !== "undefined" ? navigator : null
    if (nav?.share && file) {
      await nav.share({
        title: opts.subject ?? file.name,
        text: "",              // keep empty to avoid text-only fallback
        files: [file] as any,  // key part: attach the PDF
      })
      return true
    }
  } catch (err) {
    // user canceled or unsupported — fall through
    console.warn("navigator.share failed; falling back:", err)
  }

  // Desktop fallback: download the file so user can attach manually if needed
  const url = URL.createObjectURL(file)
  const a = document.createElement("a")
  a.href = url
  a.download = file.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)

  // Open Gmail compose prefilled (cannot auto-attach on web)
  const enc = encodeURIComponent
  const gmail =
    "https://mail.google.com/mail/?view=cm&fs=1" +
    (opts.toEmail ? `&to=${enc(opts.toEmail)}` : "") +
    (opts.subject ? `&su=${enc(opts.subject)}` : "") +
    (opts.body ? `&body=${enc(opts.body)}` : "")
  window.open(gmail, "_blank", "noopener,noreferrer")

  return false
}
