/**
 * Sharing the PDF file to other apps (PLAN.md D11) with the browser's Web Share API.
 * Sharing must start from a direct tap, so the file is made first and shared at once.
 */

/** Whether this browser can share a PDF file. Where it cannot, only Save is offered. */
export function canShareFiles(): boolean {
  if (typeof navigator.canShare !== 'function' || typeof navigator.share !== 'function') {
    return false
  }
  try {
    const probe = new File(['%PDF-1.4'], 'invoice.pdf', { type: 'application/pdf' })
    return navigator.canShare({ files: [probe] })
  } catch {
    return false
  }
}

export type ShareResult = 'shared' | 'cancelled' | 'failed'

export async function shareFile(file: File, title: string): Promise<ShareResult> {
  try {
    await navigator.share({ files: [file], title })
    return 'shared'
  } catch (error) {
    // Closing the share sheet without picking an app is not a failure.
    return error instanceof DOMException && error.name === 'AbortError' ? 'cancelled' : 'failed'
  }
}

/** Saves a file through the browser's download, which on Android lands in Downloads. */
export function downloadFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  // The download has its own copy by the time the click has been handled.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
