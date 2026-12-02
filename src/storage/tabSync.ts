import * as v from 'valibot'

/**
 * Tells the app's other open tabs that the stored invoice has changed (PLAN.md §4.11),
 * so a tab in the background can load the latest before it is edited again, instead of
 * overwriting it. Only the fact of a save travels, never the invoice: each tab reads it
 * from storage. Where BroadcastChannel is missing, tabs simply are not told.
 */

const CHANNEL_NAME = 'invoicer'

const SavedMessage = v.object({
  type: v.literal('saved'),
  invoiceId: v.pipe(v.string(), v.maxLength(100)),
})

export type SavedElsewhere = (invoiceId: string) => void

export interface TabChannel {
  /** Tells the other tabs this one has just saved the invoice. */
  announceSaved(invoiceId: string): void
  /** Calls `listener` when another tab saves. Returns a function that stops listening. */
  onSavedElsewhere(listener: SavedElsewhere): () => void
  close(): void
}

/**
 * A channel to the other tabs. One object both sends and listens, because a
 * BroadcastChannel does not hear its own messages: a tab is never told about itself.
 */
export function createTabChannel(): TabChannel {
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(CHANNEL_NAME) : null
  const listeners = new Set<SavedElsewhere>()

  channel?.addEventListener('message', (event: MessageEvent<unknown>) => {
    const message = v.safeParse(SavedMessage, event.data)
    if (!message.success) return
    for (const listener of listeners) listener(message.output.invoiceId)
  })

  return {
    announceSaved(invoiceId) {
      try {
        channel?.postMessage({ type: 'saved', invoiceId })
      } catch (error) {
        // The save itself worked; the other tabs catch up when they are reloaded.
        console.error('Telling other tabs about the save failed', error)
      }
    },
    onSavedElsewhere(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    close() {
      listeners.clear()
      channel?.close()
    },
  }
}

let shared: TabChannel | null = null

/** The app's one channel, opened on first use. */
export function tabChannel(): TabChannel {
  shared ??= createTabChannel()
  return shared
}
