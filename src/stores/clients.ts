import { defineStore } from 'pinia'
import {
  addMissingClients,
  removeClient,
  removeClients,
  rememberClient,
  restoreClient,
  type ClientDetails,
  type SavedClient,
} from '@/domain/clients'
import { getMeta, setMeta } from '@/storage/meta'
import { createSavedList } from './savedList'

/** Saved clients (PLAN.md §4.12), kept as createSavedList describes. */
export const useClientsStore = defineStore('clients', () => {
  const {
    list: clients,
    change,
    load,
  } = createSavedList<SavedClient>('Saved clients', {
    read: () => getMeta('savedClients'),
    write: (list) => setMeta('savedClients', list),
  })

  /** Remembers the client of an invoice that was just saved or printed. */
  function remember(party: ClientDetails): Promise<void> {
    return change((list) => ({ list: rememberClient(list, party), result: undefined }))
  }

  /** Removes a client; resolves with it, for an undo, or null if it was already gone. */
  function remove(id: string): Promise<SavedClient | null> {
    return change((list) => ({
      list: removeClient(list, id),
      result: list.find((client) => client.id === id) ?? null,
    }))
  }

  function restore(client: SavedClient): Promise<void> {
    return change((list) => ({ list: restoreClient(list, client), result: undefined }))
  }

  /** Adds a backup's clients that are not saved yet; resolves with their ids, for an undo. */
  function addFromBackup(incoming: readonly ClientDetails[]): Promise<string[]> {
    return change((list) => {
      const { list: next, added } = addMissingClients(list, incoming)
      return { list: next, result: added }
    })
  }

  function removeMany(ids: readonly string[]): Promise<void> {
    return change((list) => ({ list: removeClients(list, ids), result: undefined }))
  }

  return { clients, load, remember, remove, restore, addFromBackup, removeMany }
})
