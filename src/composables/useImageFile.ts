import { ref, type Ref } from 'vue'
import {
  IMAGE_LIMITS,
  SNIFF_BYTES,
  checkImageDimensions,
  checkImageFile,
  isImageMime,
  isVectorMime,
  scaledSize,
  sniffImageType,
  type ImageMime,
  type ImageProblem,
  type ImageSaveResult,
  type PreparedImage,
} from '@/domain/images'

export type PrepareResult =
  { ok: true; image: PreparedImage } | { ok: false; problem: ImageProblem }

/** The size an SVG with no width and height of its own is given, as browsers do. */
const SVG_FALLBACK = { width: 300, height: 150 } as const

/** Re-encoding quality for JPEG and WebP: no visible loss at logo sizes. */
const ENCODE_QUALITY = 0.9

/** Reads the size from the file's header; the pixels are decoded only when drawn. */
function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = url
  })
}

function encode(canvas: HTMLCanvasElement, mime: ImageMime): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, mime, ENCODE_QUALITY))
}

/**
 * Checks a picked, dropped or pasted file and gets it ready to store (PLAN.md §4.4).
 * The type is read from the file's bytes. Raster images over 800 px on the longest side
 * are scaled down, keeping their format where the browser can write it (Safari cannot
 * write WebP, and gives PNG). Smaller images and SVGs are kept as they are.
 * Photos come out upright: browsers apply the camera's orientation when drawing.
 */
export async function prepareImage(file: Blob): Promise<PrepareResult> {
  let mime: ImageMime | null
  try {
    mime = sniffImageType(new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer()))
  } catch {
    return { ok: false, problem: 'unreadable' }
  }
  const fileProblem = checkImageFile(file, mime)
  if (fileProblem || !mime) return { ok: false, problem: fileProblem ?? 'unsupportedType' }

  // Typed by what it is, not by what the browser guessed from the name.
  const typed = file.type === mime ? file : new Blob([file], { type: mime })
  const url = URL.createObjectURL(typed)
  try {
    const image = await loadImage(url)
    if (!image) return { ok: false, problem: 'unreadable' }

    if (isVectorMime(mime)) {
      const width = image.naturalWidth || SVG_FALLBACK.width
      const height = image.naturalHeight || SVG_FALLBACK.height
      return { ok: true, image: { blob: typed, mime, width, height } }
    }

    const { naturalWidth: width, naturalHeight: height } = image
    const sizeProblem = checkImageDimensions(width, height)
    if (sizeProblem) return { ok: false, problem: sizeProblem }

    const target = scaledSize(width, height, IMAGE_LIMITS.maxEdge)
    if (target.width === width && target.height === height) {
      return { ok: true, image: { blob: typed, mime, width, height } }
    }

    const canvas = document.createElement('canvas')
    canvas.width = target.width
    canvas.height = target.height
    const context = canvas.getContext('2d')
    if (!context) return { ok: false, problem: 'unreadable' }
    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, 0, 0, target.width, target.height)
    const blob = await encode(canvas, mime)
    // Release the canvas's memory now rather than whenever it is collected.
    canvas.width = 0
    canvas.height = 0
    if (!blob || !isImageMime(blob.type)) return { ok: false, problem: 'unreadable' }
    return {
      ok: true,
      image: { blob, mime: blob.type, width: target.width, height: target.height },
    }
  } catch {
    return { ok: false, problem: 'unreadable' }
  } finally {
    URL.revokeObjectURL(url)
  }
}

const PROBLEM_MESSAGES: Record<ImageProblem, string> = {
  unsupportedType: 'That file isn’t a PNG, JPEG, WebP or SVG image. Choose one of those.',
  tooLarge: 'That image is over 5 MB. Choose a smaller one.',
  tooManyPixels: 'That image is too large to open on this device. Choose a smaller one.',
  unreadable: 'That image couldn’t be opened. It may be damaged, so try another file.',
}

function saveMessage(result: Exclude<ImageSaveResult, 'ok'>, noun: string): string {
  return result === 'storageFull'
    ? `The ${noun} couldn’t be saved because this device is low on storage. Free up some space and try again.`
    : `The ${noun} couldn’t be saved. Try again.`
}

export interface UseImageFile {
  /** True while a file is being read and stored. */
  busy: Readonly<Ref<boolean>>
  /** What went wrong with the last file, in plain words, or null. */
  message: Ref<string | null>
  /** Prepares the file and hands it to `save`. Resolves true when it was stored. */
  acceptFile: (file: Blob) => Promise<boolean>
  /** Shows the outcome of storing an image some other way, such as an undo. */
  report: (result: ImageSaveResult) => void
}

/**
 * Turning a file into a stored image, with the busy state and the plain-language
 * message an image slot shows. `noun` names the image in messages ("logo").
 */
export function useImageFile(options: {
  noun: string
  save: (image: PreparedImage) => Promise<ImageSaveResult>
}): UseImageFile {
  const busy = ref(false)
  const message = ref<string | null>(null)

  function report(result: ImageSaveResult): void {
    message.value = result === 'ok' ? null : saveMessage(result, options.noun)
  }

  async function acceptFile(file: Blob): Promise<boolean> {
    if (busy.value) return false
    busy.value = true
    message.value = null
    try {
      const prepared = await prepareImage(file)
      if (!prepared.ok) {
        message.value = PROBLEM_MESSAGES[prepared.problem]
        return false
      }
      const result = await options.save(prepared.image)
      report(result)
      return result === 'ok'
    } finally {
      busy.value = false
    }
  }

  return { busy, message, acceptFile, report }
}
