// lib/pdf.ts
// Generate a PDF Blob from a DOM node (A4 portrait) using html2canvas + jsPDF
// Works well with your existing print preview UI.

export async function elementToPdfBlob(el: HTMLElement, filename = "receipt.pdf"): Promise<{ blob: Blob; file: File; }> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas"),
    import("jspdf"),
  ]);

  // Scale up for crisper text on mobile shares
  const scale = 2;

  const canvas = await html2canvas(el, {
    scale,
    windowWidth: el.scrollWidth,
    windowHeight: el.scrollHeight,
    backgroundColor: "#ffffff",
    useCORS: true,
  });

  // Fit to A4 portrait
  const imgData = canvas.toDataURL("image/jpeg", 0.95);
  const pdf = new jsPDF({ orientation: "p", unit: "pt", format: "a4" });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  // Compute scaled image size to fit page
  const imgWidth = pageWidth;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;

  let y = 0;
  if (imgHeight <= pageHeight) {
    pdf.addImage(imgData, "JPEG", 0, 0, imgWidth, imgHeight, undefined, "FAST");
  } else {
    // If content is longer than one page, slice into multiple pages
    let remainingHeight = imgHeight;
    const pageCanvas = document.createElement("canvas");
    const pageCtx = pageCanvas.getContext("2d")!;
    const pageHeightPx = Math.floor((pageHeight * canvas.height) / imgHeight);
    const pageWidthPx = canvas.width;

    pageCanvas.width = pageWidthPx;
    pageCanvas.height = pageHeightPx;

    let sY = 0;
    while (remainingHeight > 0) {
      pageCtx.clearRect(0, 0, pageWidthPx, pageHeightPx);
      pageCtx.drawImage(canvas, 0, sY, pageWidthPx, pageHeightPx, 0, 0, pageWidthPx, pageHeightPx);
      const pageImg = pageCanvas.toDataURL("image/jpeg", 0.95);
      if (y === 0) {
        pdf.addImage(pageImg, "JPEG", 0, 0, imgWidth, pageHeight, undefined, "FAST");
      } else {
        pdf.addPage();
        pdf.addImage(pageImg, "JPEG", 0, 0, imgWidth, pageHeight, undefined, "FAST");
      }
      remainingHeight -= pageHeight;
      sY += pageHeightPx;
      y += pageHeight;
    }
  }

  const blob = pdf.output("blob");
  const file = new File([blob], filename, { type: "application/pdf" });
  return { blob, file };
}
