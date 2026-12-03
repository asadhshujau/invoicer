import * as v from 'valibot'
import { CURRENCY_CODES } from './currency'
import { GST_TREATMENTS } from './gst'
import { LIMITS, type CurrencyCode, type GstTreatment, type LineItem } from './invoice'
import {
  addMissing,
  removeSaved,
  removeSavedMany,
  restoreSaved,
  saveEntry,
  type SavedListRules,
} from './savedList'

/**
 * Saved items (PLAN.md §4.13): the things sold before, kept so one can be added as a
 * line instead of typed again. The lines of an invoice are remembered when a PDF is
 * saved or printed, and matched by description, ignoring case and extra spaces, so
 * selling the same book again updates its price rather than adding it twice. The
 * quantity is not kept: it differs every time.
 */

export interface ItemDetails {
  description: string
  details: string
  unitPriceMinor: number
  gstTreatment: GstTreatment
  /** The invoice's currency when it was saved, shown beside the price. Never converted. */
  currency: CurrencyCode
}

export interface SavedItem extends ItemDetails {
  id: string
}

/** Far more than anyone keeps by hand; it bounds what storage and a backup can hold. */
export const MAX_SAVED_ITEMS = 500

export function itemDetails(source: ItemDetails): ItemDetails {
  return {
    description: source.description,
    details: source.details,
    unitPriceMinor: source.unitPriceMinor,
    gstTreatment: source.gstTreatment,
    currency: source.currency,
  }
}

export const ITEM_RULES: SavedListRules<ItemDetails> = {
  name: (item) => item.description,
  details: (item) => ({ ...itemDetails(item), description: item.description.trim() }),
  max: MAX_SAVED_ITEMS,
}

/** A line of an invoice as it is saved. */
export function lineAsItem(line: LineItem, currency: CurrencyCode): ItemDetails {
  return {
    description: line.description,
    details: line.details,
    unitPriceMinor: line.unitPriceMinor,
    gstTreatment: line.gstTreatment,
    currency,
  }
}

/**
 * The list with every described line of an invoice remembered: added, or updated to the
 * line's details when an item of the same description is there. Lines without a
 * description are not remembered. Returns the same array when nothing changes.
 */
export function rememberItems(
  list: readonly SavedItem[],
  lines: readonly LineItem[],
  currency: CurrencyCode,
  makeId?: () => string,
): readonly SavedItem[] {
  return lines.reduce<readonly SavedItem[]>(
    (current, line) => saveEntry(ITEM_RULES, current, lineAsItem(line, currency), makeId),
    list,
  )
}

/** The fields a saved item fills in on a line: everything but the quantity. */
export function itemAsLinePatch(
  item: ItemDetails,
): Pick<LineItem, 'description' | 'details' | 'unitPriceMinor' | 'gstTreatment'> {
  return {
    description: item.description,
    details: item.details,
    unitPriceMinor: item.unitPriceMinor,
    gstTreatment: item.gstTreatment,
  }
}

export const removeItem = removeSaved<SavedItem>
export const removeItems = removeSavedMany<SavedItem>

export function restoreItem(list: readonly SavedItem[], item: SavedItem): readonly SavedItem[] {
  return restoreSaved(ITEM_RULES, list, item)
}

export function addMissingItems(
  list: readonly SavedItem[],
  incoming: readonly ItemDetails[],
  makeId?: () => string,
): { list: readonly SavedItem[]; added: string[] } {
  return addMissing(ITEM_RULES, list, incoming, makeId)
}

/** Whether a saved item matches what was typed in the list's search box. */
export function itemMatches(item: ItemDetails, query: string): boolean {
  const words = query.toLocaleLowerCase('en').split(/\s+/).filter(Boolean)
  const text = `${item.description} ${item.details}`.toLocaleLowerCase('en')
  return words.every((word) => text.includes(word))
}

const text = v.pipe(v.string(), v.maxLength(LIMITS.textLength))

const SavedItemSchema = v.object({
  id: v.pipe(v.string(), v.minLength(1), v.maxLength(100)),
  description: v.pipe(
    text,
    v.check((value) => value.trim() !== '', 'A saved item has a description'),
  ),
  details: text,
  unitPriceMinor: v.pipe(
    v.number(),
    v.safeInteger(),
    v.minValue(0),
    v.maxValue(LIMITS.amountMinor),
  ),
  gstTreatment: v.picklist(Object.keys(GST_TREATMENTS) as GstTreatment[]),
  currency: v.picklist(CURRENCY_CODES),
})

/** The saved items as stored, checked when read back. */
export const SavedItemsSchema = v.pipe(
  v.array(SavedItemSchema),
  v.maxLength(MAX_SAVED_ITEMS),
  v.check(
    (list) => new Set(list.map((item) => item.id)).size === list.length,
    'Each saved item has its own id',
  ),
)

/** The line under an item's description in the list: its details, and a GST treatment other than standard. */
export function itemHint(item: ItemDetails): string {
  const firstLine = item.details
    .split('\n')
    .find((line) => line.trim() !== '')
    ?.trim()
  const treatment = item.gstTreatment === 'standard' ? '' : GST_TREATMENTS[item.gstTreatment].label
  return [firstLine, treatment].filter(Boolean).join(' · ')
}
