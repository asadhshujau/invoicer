import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, type EffectScope } from 'vue'
import type { RegisterSWOptions } from 'virtual:pwa-register'
import { useInvoiceStore } from '@/stores/invoice'
import { useAppUpdate, type AppUpdate } from './useAppUpdate'

/**
 * Stands in for the plugin's registerSW: the test plays the service worker's events, and
 * sees whether the update was asked for.
 */
function fakeServiceWorker() {
  let options: RegisterSWOptions = {}
  const skipWaiting = vi.fn(() => Promise.resolve())
  return {
    register: (given?: RegisterSWOptions) => {
      options = given ?? {}
      return skipWaiting
    },
    skipWaiting,
    /** A new version has installed and is waiting. */
    newVersionWaiting: () => options.onNeedRefresh?.(),
    /** The new version has taken over this page (after this tab or another accepted it). */
    newVersionInControl: () => options.onNeedReload?.(),
  }
}

let scope: EffectScope
let sw: ReturnType<typeof fakeServiceWorker>
let reload: ReturnType<typeof vi.fn<() => void>>
let update: AppUpdate

async function startApp(): Promise<void> {
  sw = fakeServiceWorker()
  reload = vi.fn()
  scope = effectScope()
  scope.run(() => {
    update = useAppUpdate({ register: sw.register, reload })
  })
  await useInvoiceStore().load()
}

/** Lets anything a service worker event started run to its end. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 20))

// The store's own saving is tested against IndexedDB in stores/invoice.test.ts; here it
// is the order that matters: saved first, then updated.
beforeEach(() => {
  setActivePinia(createPinia())
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  scope.stop()
  vi.restoreAllMocks()
})

describe('useAppUpdate', () => {
  it('offers nothing until a new version is waiting', async () => {
    await startApp()
    expect(update.offer.value).toBe('none')
    sw.newVersionWaiting()
    expect(update.offer.value).toBe('update')
    expect(reload).not.toHaveBeenCalled()
  })

  it('saves unsaved changes before asking the new version to take over', async () => {
    await startApp()
    const store = useInvoiceStore()
    const save = vi.spyOn(store, 'save')
    store.updateDetails({ notes: 'Typed just now' })
    sw.newVersionWaiting()

    await update.accept()
    expect(sw.skipWaiting).toHaveBeenCalledTimes(1)
    expect(save.mock.invocationCallOrder[0]).toBeLessThan(
      sw.skipWaiting.mock.invocationCallOrder[0] ?? 0,
    )
    expect(store.hasUnsavedChanges).toBe(false)
    // Not yet: the reload waits for the new version to be in control.
    expect(reload).not.toHaveBeenCalled()

    sw.newVersionInControl()
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1))
  })

  it('saves what was typed while the new version took over, then reloads', async () => {
    await startApp()
    const store = useInvoiceStore()
    sw.newVersionWaiting()
    await update.accept()
    store.updateDetails({ notes: 'One more word' })
    expect(store.hasUnsavedChanges).toBe(true)

    sw.newVersionInControl()
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1))
    expect(store.hasUnsavedChanges).toBe(false)
  })

  it('never reloads a tab that did not ask: it offers Reload instead', async () => {
    await startApp()
    sw.newVersionWaiting()
    // Another tab tapped Update now.
    sw.newVersionInControl()
    await settle()
    expect(reload).not.toHaveBeenCalled()
    expect(update.offer.value).toBe('reload')

    // A later "waiting" does not hide that this page is behind.
    sw.newVersionWaiting()
    expect(update.offer.value).toBe('reload')

    await update.accept()
    expect(reload).toHaveBeenCalledTimes(1)
    expect(sw.skipWaiting).not.toHaveBeenCalled()
  })

  it('waits, and says so, when the invoice cannot be saved', async () => {
    await startApp()
    const store = useInvoiceStore()
    store.updateDetails({ notes: 'Not saved' })
    // A save that fails leaves the change unsaved.
    store.save = () => Promise.resolve()
    sw.newVersionWaiting()

    await update.accept()
    expect(update.saveFailed.value).toBe(true)
    expect(update.busy.value).toBe(false)
    expect(sw.skipWaiting).not.toHaveBeenCalled()
    expect(reload).not.toHaveBeenCalled()
  })

  it('updates when this browser cannot save at all, as the toast warned', async () => {
    await startApp()
    const store = useInvoiceStore()
    store.storageIssue = 'unavailable'
    store.updateDetails({ notes: 'Kept in memory only' })
    sw.newVersionWaiting()

    await update.accept()
    expect(update.saveFailed.value).toBe(false)
    expect(sw.skipWaiting).toHaveBeenCalledTimes(1)
  })

  it('can be put off, but not when the page is behind', async () => {
    await startApp()
    sw.newVersionWaiting()
    update.dismiss()
    expect(update.dismissed.value).toBe(true)

    sw.newVersionInControl()
    expect(update.dismissed.value).toBe(false)
    update.dismiss()
    expect(update.dismissed.value).toBe(false)
  })

  it('ignores a second tap while updating', async () => {
    await startApp()
    sw.newVersionWaiting()
    await Promise.all([update.accept(), update.accept()])
    expect(sw.skipWaiting).toHaveBeenCalledTimes(1)
  })
})
