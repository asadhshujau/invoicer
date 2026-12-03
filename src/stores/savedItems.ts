import { defineStore } from 'pinia'
import type { CurrencyCode, LineItem } from '@/domain/invoice'
import {
  addMissingItems,
  rememberItems,
  removeItem,
  removeItems,
  restoreItem,
  type ItemDetails,
  type SavedItem,
} from '@/domain/savedItems'
import { getMeta, setMeta } from '@/storage/meta'
import { createSavedList } from './savedList'

/** Saved items (PLAN.md §4.13), kept as createSavedList describes. */
export const useSavedItemsStore = defineStore('savedItems', () => {
  const {
    list: items,
    change,
    load,
  } = createSavedList<SavedItem>('Saved items', {
    read: () => getMeta('savedItems'),
    write: (list) => setMeta('savedItems', list),
  })

  /** Remembers the lines of an invoice that was just saved or printed. */
  function remember(lines: readonly LineItem[], currency: CurrencyCode): Promise<void> {
    return change((list) => ({ list: rememberItems(list, lines, currency), result: undefined }))
  }

  /** Removes an item; resolves with it, for an undo, or null if it was already gone. */
  function remove(id: string): Promise<SavedItem | null> {
    return change((list) => ({
      list: removeItem(list, id),
      result: list.find((item) => item.id === id) ?? null,
    }))
  }

  function restore(item: SavedItem): Promise<void> {
    return change((list) => ({ list: restoreItem(list, item), result: undefined }))
  }

  /** Adds a backup's items that are not saved yet; resolves with their ids, for an undo. */
  function addFromBackup(incoming: readonly ItemDetails[]): Promise<string[]> {
    return change((list) => {
      const { list: next, added } = addMissingItems(list, incoming)
      return { list: next, result: added }
    })
  }

  function removeMany(ids: readonly string[]): Promise<void> {
    return change((list) => ({ list: removeItems(list, ids), result: undefined }))
  }

  return { items, load, remember, remove, restore, addFromBackup, removeMany }
})
