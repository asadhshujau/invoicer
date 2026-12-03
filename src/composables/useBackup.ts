import { backupFileName } from '@/domain/fileName'
import { MAX_BACKUP_BYTES, parseBackup, withNewIds, type BackupProblem } from '@/domain/backup'
import { todayIso } from '@/domain/dates'
import { dropMissingImages } from '@/domain/images'
import type { HeldImage } from '@/stores/assets'
import { useClientsStore } from '@/stores/clients'
import { useInvoiceStore } from '@/stores/invoice'
import { useSavedItemsStore } from '@/stores/savedItems'
import { useUiStore, type BackupDialog } from '@/stores/ui'
import { prepareImage } from './useImageFile'
import { downloadFile } from './useShare'
import { useSwapUndo } from './useSwapUndo'

const PROBLEMS: Record<BackupProblem | 'unreadable', string> = {
  tooLarge:
    'That file is too large to be an Invoicer backup. Choose the .json file Download backup saved.',
  notBackup: 'That file isn’t an Invoicer backup. Choose the .json file Download backup saved.',
  newer:
    'That backup was made by a newer version of Invoicer. Reload the page to get the new version, then try again.',
  damaged: 'That backup is damaged, so it can’t be imported. Try another copy of it.',
  unreadable: 'That file couldn’t be read. Try again, or choose another copy.',
}

function problem(title: string, message: string): BackupDialog {
  return { kind: 'problem', title, message }
}

/** Opens the file picker and resolves with the chosen file, or null if none was chosen. */
function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.hidden = true
    const done = (file: File | null) => {
      input.remove()
      resolve(file)
    }
    input.addEventListener('change', () => done(input.files?.[0] ?? null), { once: true })
    input.addEventListener('cancel', () => done(null), { once: true })
    // In the page, so every browser opens the picker for it.
    document.body.append(input)
    input.click()
  })
}

/**
 * Backup and example data (PLAN.md §4.10): Download backup saves the invoice, its
 * images and the saved clients and items as one .json file. Import backup checks a file
 * as strictly as stored data, then asks before it replaces the invoice; Load example
 * does not ask. Both can be undone
 * like New, and the replaced invoice is deleted once the undo is no longer on offer.
 */
export function useBackup() {
  const store = useInvoiceStore()
  const clients = useClientsStore()
  const items = useSavedItemsStore()
  const ui = useUiStore()
  const { offerSwapUndo } = useSwapUndo()

  async function downloadBackup(): Promise<void> {
    try {
      await Promise.all([clients.load(), items.load()])
      const file = await store.backupFile({ clients: clients.clients, items: items.items })
      const blob = new Blob([JSON.stringify(file)], { type: 'application/json' })
      downloadFile(blob, backupFileName(store.invoice, todayIso()))
    } catch (error) {
      console.error('Making the backup failed', error)
      ui.backupDialog = problem(
        'Backup not saved',
        'The backup couldn’t be made. Try again; your invoice is still saved in this browser.',
      )
    }
  }

  /** Reads a chosen file and, if it is a backup that can be used, asks to import it. */
  async function readBackupFile(file: File): Promise<void> {
    const title = 'Can’t import that file'
    if (file.size > MAX_BACKUP_BYTES) {
      ui.backupDialog = problem(title, PROBLEMS.tooLarge)
      return
    }
    let text: string
    try {
      text = await file.text()
    } catch {
      ui.backupDialog = problem(title, PROBLEMS.unreadable)
      return
    }
    const parsed = parseBackup(text)
    if (!parsed.ok) {
      ui.backupDialog = problem(title, PROBLEMS[parsed.problem])
      return
    }

    // Each image is checked and sized again, exactly as a picked logo is.
    const images: HeldImage[] = []
    const unusable = new Set<string>()
    for (const image of parsed.images) {
      const prepared = await prepareImage(new Blob([image.bytes as BlobPart], { type: image.mime }))
      if (prepared.ok) images.push({ id: image.id, ...prepared.image })
      else unusable.add(image.id)
    }
    dropMissingImages(parsed.invoice, unusable)
    const renamed = withNewIds(parsed.invoice, images)
    ui.backupDialog = {
      kind: 'confirm',
      invoice: renamed.invoice,
      images: renamed.images,
      skippedImages: parsed.skippedImages + unusable.size,
      clients: parsed.clients,
      items: parsed.items,
    }
  }

  async function chooseBackup(): Promise<void> {
    const file = await pickFile('.json,application/json')
    if (file) await readBackupFile(file)
  }

  async function confirmImport(): Promise<void> {
    const pending = ui.backupDialog
    if (pending?.kind !== 'confirm') return
    ui.backupDialog = null
    const { replaced, result } = await store.importInvoice(pending.invoice, pending.images)
    // Only clients and items not saved yet are added, so the undo takes exactly those away.
    const [addedClients, addedItems] = await Promise.all([
      clients.addFromBackup(pending.clients),
      items.addFromBackup(pending.items),
    ])
    offerSwapUndo('Backup imported', replaced, () => {
      void clients.removeMany(addedClients)
      void items.removeMany(addedItems)
    })
    if (result !== 'ok') {
      ui.backupDialog = problem(
        'Images not saved',
        result === 'storageFull'
          ? 'The invoice was imported, but its images couldn’t be saved because this device is low on storage. Free up some space and import it again.'
          : 'The invoice was imported, but its images couldn’t be saved. Import it again to try once more.',
      )
    }
  }

  function loadExample(): void {
    offerSwapUndo('Example loaded', store.loadExample())
  }

  return { downloadBackup, chooseBackup, readBackupFile, confirmImport, loadExample }
}
