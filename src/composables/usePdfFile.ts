import type { PageSizeInfo } from '@/domain/page'

/**
 * The PDF file (PLAN.md §4.7, §5.5): each page of the paged view is captured as a PNG at
 * 200 dpi with html2canvas-pro and placed on a PDF page of the same size with jsPDF.
 * Both libraries were chosen in the Phase 5 trial on an Android phone. They are loaded
 * only when the export sheet opens, never with the app.
 */

const DPI = 200
const CSS_PX_PER_INCH = 96

type Libraries = [typeof import('jspdf'), typeof import('html2canvas-pro')]
let loading: Promise<Libraries> | null = null

/** Starts loading the PDF code, once. A failed load can be tried again. */
export function loadPdfLibraries(): Promise<Libraries> {
  loading ??= Promise.all([import('jspdf'), import('html2canvas-pro')]).catch((error: unknown) => {
    loading = null
    throw error
  })
  return loading
}

export class PdfError extends Error {
  constructor(
    message: string,
    readonly reason: 'load' | 'memory' | 'capture',
  ) {
    super(message)
    this.name = 'PdfError'
  }
}

function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    // A canvas too large for the device's memory yields no image rather than an error.
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new PdfError('The page image could not be made.', 'memory')),
      'image/png',
    )
  })
}

export interface PdfProgress {
  /** The page just captured, as an image, so it can be shown while the rest are made. */
  pageImage: Blob
  index: number
}

/**
 * Builds the PDF from the given page elements, one page at a time so a phone holds only
 * one page's pixels besides the PDF. The pages must be in the document, unscaled.
 */
export async function makePdfFile(
  pages: readonly HTMLElement[],
  size: PageSizeInfo,
  onPage: (progress: PdfProgress) => void,
  signal?: AbortSignal,
): Promise<Blob> {
  let libraries: Libraries
  try {
    libraries = await loadPdfLibraries()
  } catch {
    throw new PdfError('The PDF tools could not be loaded.', 'load')
  }
  const [{ jsPDF }, { default: html2canvas }] = libraries
  const { widthMm, heightMm } = size
  const pdf = new jsPDF({
    unit: 'mm',
    format: [widthMm, heightMm],
    orientation: 'portrait',
    compress: true,
  })

  for (const [index, page] of pages.entries()) {
    signal?.throwIfAborted()
    let canvas: HTMLCanvasElement
    try {
      canvas = await html2canvas(page, {
        scale: DPI / CSS_PX_PER_INCH,
        backgroundColor: '#ffffff',
        logging: false,
      })
    } catch {
      throw new PdfError('A page could not be captured.', 'capture')
    }
    try {
      const image = await toPng(canvas)
      signal?.throwIfAborted()
      if (index > 0) pdf.addPage([widthMm, heightMm], 'portrait')
      pdf.addImage(
        new Uint8Array(await image.arrayBuffer()),
        'PNG',
        0,
        0,
        widthMm,
        heightMm,
        undefined,
        'FAST',
      )
      onPage({ pageImage: image, index })
    } finally {
      // Frees the page's pixels now rather than whenever the collector runs.
      canvas.width = 0
      canvas.height = 0
    }
  }
  return pdf.output('blob')
}
