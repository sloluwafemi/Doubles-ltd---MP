// lib/email.ts
type EmailCompose = {
  to?: string;        // recipient email (optional)
  subject?: string;   // email subject
  body?: string;      // email body (plain text)
  preferGmailWeb?: boolean; // on desktop, open Gmail compose instead of mailto:
};

// Opens a compose window without attachment (web cannot pre-attach on desktop).
export function openEmailCompose({ to, subject, body, preferGmailWeb }: EmailCompose = {}) {
  const enc = encodeURIComponent;

  // Try Gmail Web compose for nicer UX on desktop
  if (preferGmailWeb) {
    const base = "https://mail.google.com/mail/?view=cm&fs=1";
    const url =
      base +
      (to ? `&to=${enc(to)}` : "") +
      (subject ? `&su=${enc(subject)}` : "") +
      (body ? `&body=${enc(body)}` : "");
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }

  // Fallback to mailto:
  const mailto =
    "mailto:" +
    (to ? enc(to) : "") +
    `?${[
      subject ? `subject=${enc(subject)}` : "",
      body ? `body=${enc(body)}` : "",
    ]
      .filter(Boolean)
      .join("&")}`;

  window.location.href = mailto;
}

// Share a file to email if supported (mobile); otherwise download and open compose.
export async function shareFileToEmail(file: File, compose: EmailCompose) {
  const canShareFiles =
    typeof navigator !== "undefined" &&
    (navigator as any).canShare &&
    (navigator as any).canShare({ files: [file] as any });

  // Mobile path: opens native share sheet; user chooses Gmail/Mail; file is attached.
  if (canShareFiles && typeof (navigator as any).share === "function") {
    try {
      await (navigator as any).share({
        title: compose.subject || file.name,
        text: compose.body || "",
        files: [file] as any,
      });
      return true;
    } catch {
      // fall through to desktop fallback
    }
  }

  // Desktop or unsupported: download file then open compose (no attachment)
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);

  // Open compose (Gmail web preferred)
  openEmailCompose({
    to: compose.to,
    subject: compose.subject,
    body: compose.body,
    preferGmailWeb: true,
  });

  return false;
}
