import { shallowRef, type ShallowRef } from 'vue'

/**
 * The storage side of a remembered list (saved clients, saved items). Each change reads
 * the stored list first and writes the result straight away, one change at a time, so an
 * entry saved in another tab is never lost. When storage cannot be used, the list is kept
 * in memory, like the invoice.
 */
export interface SavedListStorage<T> {
  read: () => Promise<readonly T[] | null>
  write: (list: T[]) => Promise<void>
}

export interface SavedListState<T> {
  list: ShallowRef<readonly T[]>
  /** One change after another, each on the list as stored. */
  change: <R>(recipe: (list: readonly T[]) => { list: readonly T[]; result: R }) => Promise<R>
  /** Reads the stored list, as on opening the app or the list (another tab may have changed it). */
  load: () => Promise<void>
}

export function createSavedList<T extends object>(
  what: string,
  storage: SavedListStorage<T>,
): SavedListState<T> {
  const list = shallowRef<readonly T[]>([])
  let canPersist = true
  let queue: Promise<unknown> = Promise.resolve()

  async function read(): Promise<readonly T[]> {
    if (!canPersist) return list.value
    try {
      return (await storage.read()) ?? []
    } catch (error) {
      console.error(`${what} could not be read`, error)
      canPersist = false
      return list.value
    }
  }

  function change<R>(
    recipe: (current: readonly T[]) => { list: readonly T[]; result: R },
  ): Promise<R> {
    const run = queue.then(async () => {
      const current = await read()
      const next = recipe(current)
      list.value = next.list
      if (canPersist && next.list !== current) {
        try {
          await storage.write(next.list.map((entry) => ({ ...entry })))
        } catch (error) {
          console.error(`${what} could not be stored`, error)
        }
      }
      return next.result
    })
    queue = run.catch(() => undefined)
    return run
  }

  function load(): Promise<void> {
    return change((current) => ({ list: current, result: undefined }))
  }

  return { list, change, load }
}
