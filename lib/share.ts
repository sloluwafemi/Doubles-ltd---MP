// lib/share.ts

export type ShareOptions = {
  phoneE164?: string;   // e.g., "2348012345678"
  toEmail?: string;
  subject?: string;
  body?: string;
};

/** Opens WhatsApp Web (or wa.me deep link) with optional prefilled text. */
export function openWhatsAppWeb({ phoneE164, body }: { phoneE164?: string; body?: string } = {}) {
  const enc = encodeURIComponent(body || "");
  const url = phoneE164 ? `https://wa.me/${phoneE164}?text=${enc}` : `https://wa.me/?text=${enc}`;
  // Same-tab navigation avoids popup blockers/blank tabs
  window.location.href = url;
}

/** Opens Gmail compose in the SAME TAB with prefilled fields (more reliable than mailto:). */
export function openGmailComposeSameTab({ to, subject, body }: { to?: string; subject?: string; body?: string } = {}) {
  const enc = encodeURIComponent;
  const base = "https://mail.google.com/mail/?view=cm&fs=1";
  const url =
    base +
    (to ? `&to=${enc(to)}` : "") +
    (subject ? `&su=${enc(subject)}` : "") +
    (body ? `&body=${enc(body)}` : "");
  window.location.href = url;
}

/**
 * Try native share with file attachment. If it fails, download the file and
 * return false so caller can open Gmail/WhatsApp as a fallback.
 */
export async function shareFile(file: File, opts: ShareOptions = {}) {
  // Attempt native share WITH file attachment
  try {
    // iOS Safari sometimes lies about canShare; just try share() directly.
    if (typeof (navigator as any).share === "function") {
      await (navigator as any).share({
        title: opts.subject ?? file.name,
        text: opts.body ?? "",
        files: [file] as any,
      });
      return true;
    }
  } catch (err) {
    // Either user cancelled or files not supported in the chosen target
    console.warn("Native share failed, falling back:", err);
  }

  // Fallback: download locally so the user can attach manually
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);

  return false;
}
