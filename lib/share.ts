// lib/share.ts
// Unified file sharing helper for images or PDFs (works with PNG best on mobile)

type ShareOptions = {
  phoneE164?: string;   // e.g., "2348012345678"
  toEmail?: string;     // optional email address
  subject?: string;
  body?: string;
  message?: string;     // optional WhatsApp prefilled text
};

function openWhatsAppWeb({ phoneE164 }: { phoneE164?: string } = {}) {
  const url = phoneE164 ? `https://wa.me/${phoneE164}` : `https://web.whatsapp.com/`;
  window.open(url, "_blank", "noopener,noreferrer");
}

function openGmailComposeSameTab({ to, subject, body }: { to?: string; subject?: string; body?: string } = {}) {
  const enc = encodeURIComponent;
  const base = "https://mail.google.com/mail/?view=cm&fs=1";
  const url =
    base +
    (to ? `&to=${enc(to)}` : "") +
    (subject ? `&su=${enc(subject)}` : "") +
    (body ? `&body=${enc(body)}` : "");
  window.location.href = url;
}

export async function shareFile(file: File, opts: ShareOptions = {}) {
  const canShareFiles =
    typeof navigator !== "undefined" &&
    (navigator as any).canShare &&
    (navigator as any).canShare({ files: [file] as any });

  // ✅ Mobile path: native share sheet
  if (canShareFiles && typeof (navigator as any).share === "function") {
    try {
      await (navigator as any).share({
        title: opts.subject ?? file.name,
        text: opts.body ?? "",
        files: [file] as any,
      });
      return true;
    } catch (err) {
      console.warn("Native share failed, falling back:", err);
    }
  }

  // 💻 Desktop fallback: download file first
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);

  // open WhatsApp or Gmail compose
  if (opts.phoneE164) {
    openWhatsAppWeb({ phoneE164: opts.phoneE164 });
  } else if (opts.toEmail) {
    openGmailComposeSameTab({ to: opts.toEmail, subject: opts.subject, body: opts.body });
  }

  return false;
}
