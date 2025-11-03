// lib/email.ts

type EmailCompose = {
  to?: string;
  subject?: string;
  body?: string;
  // force Gmail compose in the SAME TAB to avoid popup blockers
  sameTab?: boolean;
};

const enc = encodeURIComponent;

function isIOS() {
  return typeof navigator !== "undefined" && /iPad|iPhone|iPod/.test(navigator.userAgent);
}
function isAndroid() {
  return typeof navigator !== "undefined" && /Android/.test(navigator.userAgent);
}
function isMobile() {
  return isIOS() || isAndroid();
}

// Navigate current tab to Gmail compose (avoids popup blocking)
function openGmailComposeSameTab({ to, subject, body }: EmailCompose = {}) {
  const base = "https://mail.google.com/mail/?view=cm&fs=1";
  const url =
    base +
    (to ? `&to=${enc(to)}` : "") +
    (subject ? `&su=${enc(subject)}` : "") +
    (body ? `&body=${enc(body)}` : "");
  window.location.href = url;
}

// Fallback to mailto: (no attachments)
function openMailto({ to, subject, body }: EmailCompose = {}) {
  const url =
    "mailto:" +
    (to ? enc(to) : "") +
    `?${[
      subject ? `subject=${enc(subject)}` : "",
      body ? `body=${enc(body)}` : "",
    ]
      .filter(Boolean)
      .join("&")}`;
  window.location.href = url;
}

// Share a file to the user's email app if supported (mobile);
// otherwise download the file, then open Gmail compose in the SAME TAB.
export async function shareFileToEmail(file: File, compose: EmailCompose) {
  const canShareFiles =
    typeof navigator !== "undefined" &&
    (navigator as any).canShare &&
    (navigator as any).canShare({ files: [file] as any });

  // MOBILE: try native share (lets user pick Gmail/Mail; many apps attach the file)
  if (canShareFiles && typeof (navigator as any).share === "function") {
    try {
      await (navigator as any).share({
        title: compose.subject || file.name,
        text: compose.body || "",
        files: [file] as any,
      });
      // NOTE: iOS cannot prefill "To" when using the share sheet — platform limitation.
      return true;
    } catch {
      // continue to desktop fallback
    }
  }

  // DESKTOP (or unsupported mobile): download file, then open Gmail compose in same tab
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);

  // Prefer Gmail compose in the SAME TAB to avoid popup blocking
  openGmailComposeSameTab({
    to: compose.to,
    subject: compose.subject,
    body: compose.body,
  });

  return false;
}
