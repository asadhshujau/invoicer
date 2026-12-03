import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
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

/**
 * Saved clients (PLAN.md §4.12). Each change reads the stored list first and writes the
 * result straight away, one change at a time, so a client saved in another tab is never
 * lost. When storage cannot be used, the list is kept in memory, like the invoice.
 */
export const useClientsStore = defineStore('clients', () => {
  const clients = shallowRef<readonly SavedClient[]>([])
  let canPersist = true
  let queue: Promise<unknown> = Promise.resolve()

  async function read(): Promise<readonly SavedClient[]> {
    if (!canPersist) return clients.value
    try {
      return (await getMeta('savedClients')) ?? []
    } catch (error) {
      console.error('Saved clients could not be read', error)
      canPersist = false
      return clients.value
    }
  }

  /** One change after another, each on the list as stored. */
  function change<T>(
    recipe: (list: readonly SavedClient[]) => { list: readonly SavedClient[]; result: T },
  ): Promise<T> {
    const run = queue.then(async () => {
      const current = await read()
      const { list, result } = recipe(current)
      clients.value = list
      if (canPersist && list !== current) {
        try {
          await setMeta(
            'savedClients',
            list.map((client) => ({ ...client })),
          )
        } catch (error) {
          console.error('Saved clients could not be stored', error)
        }
      }
      return result
    })
    queue = run.catch(() => undefined)
    return run
  }

  /** Reads the stored list, as on opening the app or the list (another tab may have changed it). */
  function load(): Promise<void> {
    return change((list) => ({ list, result: undefined }))
  }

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
