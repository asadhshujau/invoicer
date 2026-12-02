import { readonly, ref } from 'vue'
import { registerSW } from 'virtual:pwa-register'
import { useInvoiceStore } from '@/stores/invoice'

/**
 * What the update toast offers (PLAN.md §4.9):
 * - update: a new version is downloaded and waiting for Update now.
 * - reload: another tab took the update, so this page is running a version whose files
 *   are no longer cached; it needs a reload to keep working (the PDF code, for one, loads
 *   on demand).
 */
export type AppUpdateOffer = 'none' | 'update' | 'reload'

export interface AppUpdateOptions {
  register?: typeof registerSW
  reload?: () => void
}

/**
 * Registers the service worker and decides when the page reloads. It never reloads by
 * itself: only after Update now (or Reload) in this tab, and only once the invoice is
 * saved. A tab that did not ask is told, and waits. Call once, from the app root.
 */
export function useAppUpdate({
  register = registerSW,
  reload = () => window.location.reload(),
}: AppUpdateOptions = {}) {
  const store = useInvoiceStore()
  const offer = ref<AppUpdateOffer>('none')
  /** Saving, or waiting for the new version to take over, after Update now. */
  const busy = ref(false)
  /** The invoice could not be saved, so the update waits rather than lose changes. */
  const saveFailed = ref(false)
  /** Swiped away; a later change of offer shows it again. */
  const dismissed = ref(false)
  /** This tab asked for the update, so this tab reloads when it takes over. */
  let accepted = false

  /** Resolves false when changes that should be kept are still not saved. */
  async function saveFirst(): Promise<boolean> {
    await store.save()
    return !(store.canPersist && store.hasUnsavedChanges)
  }

  function show(next: AppUpdateOffer): void {
    offer.value = next
    busy.value = false
    saveFailed.value = false
    dismissed.value = false
  }

  async function reloadSaved(): Promise<void> {
    // Anything typed while the new version was taking over is saved too.
    if (await saveFirst()) {
      reload()
      return
    }
    busy.value = false
    saveFailed.value = true
  }

  const updateServiceWorker = register({
    onNeedRefresh() {
      // A page already told to reload stays told: it is behind either way.
      if (offer.value !== 'reload') show('update')
    },
    // Without this the plugin reloads every open tab as soon as one of them updates.
    onNeedReload() {
      if (accepted) void reloadSaved()
      else show('reload')
    },
    onRegisterError(error: unknown) {
      // The app works the same without it, only not offline. Nothing for the person to do.
      console.error('The offline service worker could not be registered', error)
    },
  })

  async function accept(): Promise<void> {
    if (busy.value || offer.value === 'none') return
    busy.value = true
    saveFailed.value = false
    if (!(await saveFirst())) {
      busy.value = false
      saveFailed.value = true
      return
    }
    if (offer.value === 'reload') {
      reload()
      return
    }
    accepted = true
    // The new version takes over, then onNeedReload reloads this tab.
    await updateServiceWorker()
  }

  function dismiss(): void {
    // A page whose files are gone cannot be left to break quietly.
    if (offer.value === 'update' && !busy.value) dismissed.value = true
  }

  return {
    offer: readonly(offer),
    busy: readonly(busy),
    saveFailed: readonly(saveFailed),
    dismissed: readonly(dismissed),
    accept,
    dismiss,
  }
}

export type AppUpdate = ReturnType<typeof useAppUpdate>
