// lib/share.ts
type ShareOptions = {
  phoneE164?: string;   // e.g., "2348012345678"
  message?: string;     // optional prefilled text
};

function openWhatsAppWeb({ phoneE164 }: { phoneE164?: string } = {}) {
  const url = phoneE164 ? `https://wa.me/${phoneE164}` : `https://web.whatsapp.com/`;
  window.open(url, "_blank", "noopener,noreferrer");
}

export async function sharePdfFile(file: File, title?: string, opts?: ShareOptions) {
  const canShareFiles =
    typeof navigator !== "undefined" &&
    !!(navigator as any).canShare &&
    (navigator as any).canShare({ files: [file] as any });

  // Mobile path (Android Chrome): native share sheet -> WhatsApp sends PDF
  if (canShareFiles && typeof (navigator as any).share === "function") {
    try {
      await (navigator as any).share({
        title: title ?? file.name,
        files: [file] as any,
        text: "", // send pure PDF
      });
      return true;
    } catch (err) {
      // If user cancels or it fails, fall through to download
      console.warn("navigator.share failed; falling back to download:", err);
    }
  }

  // Desktop (or unsupported): download the file
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);

  // Then open WhatsApp Web so the user can attach the PDF manually
  openWhatsAppWeb(opts);

  return false;
}
