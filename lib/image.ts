// lib/image.ts
// Converts any HTML element into a PNG image file using html2canvas.
// Works fully client-side, no backend required.

export async function elementToImageFile(
  el: HTMLElement,
  filename = "receipt.png",
  scale = 2
) {
  // Dynamically import html2canvas (lightweight on build)
  const { default: html2canvas } = await import("html2canvas")

  // Render the element to a canvas
  const canvas = await html2canvas(el, {
    scale,
    useCORS: true,
    backgroundColor: "#ffffff",
    windowWidth: el.scrollWidth,
    windowHeight: el.scrollHeight,
  })

  // Convert to PNG Blob
  const blob: Blob = await new Promise((resolve) =>
    canvas.toBlob((b) => resolve(b as Blob), "image/png", 0.95)
  )

  // Create a File object
  const file = new File([blob], filename, { type: "image/png" })

  return { blob, file }
}
