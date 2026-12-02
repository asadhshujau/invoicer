<script setup lang="ts">
import { Eraser } from '@lucide/vue'
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import Button from '@/components/ui/Button.vue'

// Drawing a signature with a finger, a pen or the mouse (PLAN.md §4.10). Strokes are kept
// as points, so a change of size (a phone turned sideways) draws them again rather than
// stretching them. "Use signature" gives a PNG cropped to the ink, on a transparent
// background. Choosing an image file is the way to add one from the keyboard.
const emit = defineEmits<{ done: [image: Blob]; cancel: [] }>()

interface Point {
  x: number
  y: number
}

/** Stroke width in CSS pixels. */
const LINE_WIDTH = 2.5
/** The exported image is drawn at this many pixels per CSS pixel, for a sharp print. */
const EXPORT_SCALE = 2

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const strokes: Point[][] = []
const empty = ref(true)
let current: Point[] | null = null
let ink = '#000'

function context(target: HTMLCanvasElement | null = canvas.value): CanvasRenderingContext2D | null {
  return target?.getContext('2d') ?? null
}

function style(ctx: CanvasRenderingContext2D): void {
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = LINE_WIDTH
  ctx.strokeStyle = ink
  ctx.fillStyle = ink
}

/** A smooth line through the points: curves between the midpoints. */
function drawStroke(ctx: CanvasRenderingContext2D, points: readonly Point[]): void {
  const [first] = points
  if (!first) return
  if (points.length === 1) {
    ctx.beginPath()
    ctx.arc(first.x, first.y, LINE_WIDTH / 2, 0, Math.PI * 2)
    ctx.fill()
    return
  }
  ctx.beginPath()
  ctx.moveTo(first.x, first.y)
  for (let i = 1; i < points.length - 1; i++) {
    const point = points[i] as Point
    const next = points[i + 1] as Point
    ctx.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2)
  }
  const last = points[points.length - 1] as Point
  ctx.lineTo(last.x, last.y)
  ctx.stroke()
}

/** Sizes the canvas to its box at the screen's resolution and draws every stroke. */
function redraw(): void {
  const element = canvas.value
  const ctx = context()
  if (!element || !ctx) return
  const ratio = window.devicePixelRatio || 1
  const { width, height } = element.getBoundingClientRect()
  element.width = Math.round(width * ratio)
  element.height = Math.round(height * ratio)
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  style(ctx)
  for (const stroke of strokes) drawStroke(ctx, stroke)
}

function pointOf(event: PointerEvent): Point {
  const rect = canvas.value?.getBoundingClientRect()
  return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) }
}

function onPointerDown(event: PointerEvent): void {
  if (event.button !== 0) return
  event.preventDefault()
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  current = [pointOf(event)]
  strokes.push(current)
  empty.value = false
  const ctx = context()
  if (ctx) drawStroke(ctx, current)
}

function onPointerMove(event: PointerEvent): void {
  if (!current) return
  // Coalesced events keep a fast stroke smooth instead of cornered.
  const events = event.getCoalescedEvents?.() ?? []
  for (const each of events.length ? events : [event]) current.push(pointOf(each))
  const ctx = context()
  // Only the last few points change the curve's end, so only they are drawn again.
  if (ctx) drawStroke(ctx, current.slice(-4))
}

function onPointerUp(): void {
  current = null
}

function clear(): void {
  strokes.length = 0
  empty.value = true
  redraw()
}

/** The drawing cropped to its ink, with room for the line's width. */
function exportImage(): Promise<Blob | null> {
  const points = strokes.flat()
  if (points.length === 0) return Promise.resolve(null)
  const pad = LINE_WIDTH * 2
  const left = Math.min(...points.map((p) => p.x)) - pad
  const top = Math.min(...points.map((p) => p.y)) - pad
  const width = Math.max(...points.map((p) => p.x)) - left + pad
  const height = Math.max(...points.map((p) => p.y)) - top + pad

  const output = document.createElement('canvas')
  output.width = Math.max(1, Math.round(width * EXPORT_SCALE))
  output.height = Math.max(1, Math.round(height * EXPORT_SCALE))
  const ctx = context(output)
  if (!ctx) return Promise.resolve(null)
  ctx.setTransform(EXPORT_SCALE, 0, 0, EXPORT_SCALE, -left * EXPORT_SCALE, -top * EXPORT_SCALE)
  style(ctx)
  for (const stroke of strokes) drawStroke(ctx, stroke)
  return new Promise((resolve) => output.toBlob(resolve, 'image/png'))
}

async function use(): Promise<void> {
  const image = await exportImage()
  if (image) emit('done', image)
}

const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(redraw)
onMounted(() => {
  // The ink is the sheet's: the canvas carries text-ink, so the colour stays a token.
  if (canvas.value) {
    ink = getComputedStyle(canvas.value).color || ink
    observer?.observe(canvas.value)
  }
  redraw()
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="relative">
      <canvas
        ref="canvas"
        role="img"
        aria-label="Signature drawing area"
        class="block h-44 w-full cursor-crosshair touch-none rounded-control border border-border-strong bg-paper text-ink"
        data-testid="signature-canvas"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
      ></canvas>
      <!-- A guide only: it is not part of the image. -->
      <div
        class="pointer-events-none absolute inset-x-6 bottom-10 border-b border-dashed border-ink-placeholder"
        aria-hidden="true"
      ></div>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <Button variant="ghost" :disabled="empty" @click="clear">
        <Eraser aria-hidden="true" /> Clear
      </Button>
      <div class="ml-auto flex gap-2">
        <Button @click="emit('cancel')">Cancel</Button>
        <Button variant="primary" :disabled="empty" @click="use">Use signature</Button>
      </div>
    </div>
  </div>
</template>
