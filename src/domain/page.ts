import type { PageSize } from './invoice'

/** Paper sizes the sheet is laid out on (PLAN.md D5), in millimetres. */
export interface PageSizeInfo {
  label: string
  widthMm: number
  heightMm: number
}

export const PAGE_SIZES: Record<PageSize, PageSizeInfo> = {
  a4: { label: 'A4', widthMm: 210, heightMm: 297 },
  letter: { label: 'US Letter', widthMm: 215.9, heightMm: 279.4 },
}
