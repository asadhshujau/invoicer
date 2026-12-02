/**
 * Phase 5 trial (PLAN.md §7): capture invoice pages as images and place them in a PDF,
 * with either candidate library, so the choice can be made on a real Android phone.
 * Not part of the app's build; published on its own for the trial (PLAN.md §5.6).
 */

export type CaptureLibrary = 'html2canvas-pro' | 'modern-screenshot'
export type ImageFormat = 'jpeg-92' | 'jpeg-85' | 'png'

export interface TrialOptions {
  library: CaptureLibrary
  dpi: number
  format: ImageFormat
  /** Page size in millimetres. */
  widthMm: number
  heightMm: number
}

export interface PageResult {
  captureMs: number
  encodeMs: number
  widthPx: number
  heightPx: number
  imageBytes: number
  /** An object URL of the captured image, for the on-screen comparison. */
  url: string
}

export interface TrialResult {
  options: TrialOptions
  pages: PageResult[]
  pdfMs: number
  totalMs: number
  pdf: Blob
}

const CSS_PX_PER_INCH = 96

async function capture(
  library: CaptureLibrary,
  element: HTMLElement,
  scale: number,
): Promise<HTMLCanvasElement> {
  if (library === 'html2canvas-pro') {
    const { default: html2canvas } = await import('html2canvas-pro')
    return html2canvas(element, { scale, backgroundColor: '#ffffff', logging: false })
  }
  const { domToCanvas } = await import('modern-screenshot')
  return domToCanvas(element, { scale, backgroundColor: '#ffffff' })
}

function encode(canvas: HTMLCanvasElement, format: ImageFormat): Promise<Blob> {
  const [type, quality] =
    format === 'png' ? ['image/png', undefined] : ['image/jpeg', format === 'jpeg-92' ? 0.92 : 0.85]
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('The page image could not be made.'))),
      type,
      quality,
    )
  })
}

/** Everything that the page shows is loaded, so nothing is captured half-drawn. */
async function whenLoaded(pages: readonly HTMLElement[]): Promise<void> {
  await document.fonts.ready
  const images = pages.flatMap((page) => [...page.querySelectorAll('img')])
  await Promise.all(images.map((image) => image.decode().catch(() => undefined)))
}

/**
 * Captures the pages one at a time, freeing each canvas before the next, so a phone
 * holds at most one page image in memory besides the PDF being built.
 */
export async function buildPdf(
  pages: readonly HTMLElement[],
  options: TrialOptions,
  onProgress: (done: number) => void,
): Promise<TrialResult> {
  const started = performance.now()
  const { jsPDF } = await import('jspdf')
  await whenLoaded(pages)

  const scale = options.dpi / CSS_PX_PER_INCH
  const { widthMm, heightMm } = options
  const pdf = new jsPDF({
    unit: 'mm',
    format: [widthMm, heightMm],
    orientation: 'portrait',
    compress: true,
  })
  const results: PageResult[] = []

  for (const [index, page] of pages.entries()) {
    const t0 = performance.now()
    const canvas = await capture(options.library, page, scale)
    const t1 = performance.now()
    const blob = await encode(canvas, options.format)
    const t2 = performance.now()
    const bytes = new Uint8Array(await blob.arrayBuffer())

    if (index > 0) pdf.addPage([widthMm, heightMm], 'portrait')
    pdf.addImage(
      bytes,
      options.format === 'png' ? 'PNG' : 'JPEG',
      0,
      0,
      widthMm,
      heightMm,
      undefined,
      'FAST',
    )

    results.push({
      captureMs: t1 - t0,
      encodeMs: t2 - t1,
      widthPx: canvas.width,
      heightPx: canvas.height,
      imageBytes: blob.size,
      url: URL.createObjectURL(blob),
    })
    // Releases the page's pixels now rather than whenever the collector runs.
    canvas.width = 0
    canvas.height = 0
    onProgress(index + 1)
  }

  const t3 = performance.now()
  const file = pdf.output('blob')
  const finished = performance.now()
  return {
    options,
    pages: results,
    pdfMs: finished - t3,
    totalMs: finished - started,
    pdf: file,
  }
}
