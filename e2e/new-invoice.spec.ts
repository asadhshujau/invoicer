import { expect, test, type Page } from '@playwright/test'
import { openWith } from './helpers'

// New invoice (Phase 7, PLAN.md §4.8): the confirm dialog with Keep my business details,
// the number advancing, the undo restoring everything including logos, and storage
// holding only the current invoice once the undo has gone. Runs in the phone and
// desktop projects.

const SVG = Buffer.from(
  '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="120" height="40"><rect width="120" height="40" fill="#0e7490"/></svg>',
)

const slot = (page: Page, name: 'Your logo' | 'Client logo') => page.getByRole('group', { name })
const logo = (page: Page, name: 'Your logo' | 'Client logo') =>
  slot(page, name).getByTestId('logo-image')
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Start a new invoice?' })

async function addLogo(page: Page, name: 'Your logo' | 'Client logo') {
  const chooser = page.waitForEvent('filechooser')
  await slot(page, name).getByRole('button', { name: 'Add logo' }).click()
  await (await chooser).setFiles({ name: 'logo.svg', mimeType: 'image/svg+xml', buffer: SVG })
  await expect(logo(page, name)).toBeVisible()
}

async function waitForSave(page: Page) {
  await expect(page.getByTestId('save-indicator')).toHaveText('Saved')
}

/** New sits in the top-bar menu on a phone and in the toolbar on a computer. */
async function openNewDialog(page: Page, isMobile: boolean) {
  if (isMobile) {
    await page.getByRole('button', { name: 'More actions' }).click()
    await page.getByRole('menuitem', { name: 'New invoice' }).click()
  } else {
    await page.getByRole('banner').getByRole('button', { name: 'New', exact: true }).click()
  }
  await expect(dialog(page)).toBeVisible()
}

/** How many invoice and image records storage holds. */
async function storedCounts(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('invoicer')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'))
    })
    const count = (store: string) =>
      new Promise<number>((resolve, reject) => {
        const request = db.transaction(store).objectStore(store).count()
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'))
      })
    const result = { invoices: await count('invoices'), images: await count('assets') }
    db.close()
    return result
  })
}

async function startWithLogos(page: Page) {
  await openWith(page)
  await addLogo(page, 'Your logo')
  await addLogo(page, 'Client logo')
  await waitForSave(page)
}

test('New keeps my business details by default and advances the number', async ({
  page,
  isMobile,
}) => {
  await startWithLogos(page)
  await openNewDialog(page, isMobile)
  await expect(
    dialog(page).getByRole('checkbox', { name: 'Keep my business details' }),
  ).toBeChecked()
  await expect(
    dialog(page).getByRole('checkbox', { name: 'Keep client details' }),
  ).not.toBeChecked()
  await expect(dialog(page)).toContainText('numbered INV-0008')
  await dialog(page).getByRole('button', { name: 'Start new invoice' }).click()

  await expect(dialog(page)).toHaveCount(0)
  await expect(page.getByLabel('Invoice no.')).toHaveValue('INV-0008')
  await expect(page.getByLabel('Your business name')).toHaveValue('Coral Reef Studio Pvt Ltd')
  await expect(page.getByLabel('Your TIN')).toHaveValue('1012345GST501')
  await expect(page.getByLabel('Client name')).toHaveValue('')
  await expect(page.getByLabel('Description, line 1')).toHaveValue('')
  await expect(logo(page, 'Your logo')).toBeVisible()
  await expect(logo(page, 'Client logo')).toHaveCount(0)
  await expect(page.getByTestId('toast')).toContainText('New invoice started')

  // Once the undo has gone, only the new invoice and the logo it kept are stored.
  await expect(page.getByTestId('toast')).toHaveCount(0, { timeout: 15_000 })
  await expect.poll(() => storedCounts(page)).toEqual({ invoices: 1, images: 1 })
  await page.reload()
  await expect(page.getByLabel('Invoice no.')).toHaveValue('INV-0008')
  await expect(logo(page, 'Your logo')).toBeVisible()
})

test('New without keeping details clears everything but still advances the number', async ({
  page,
  isMobile,
}) => {
  await startWithLogos(page)
  await openNewDialog(page, isMobile)
  await dialog(page).getByRole('checkbox', { name: 'Keep my business details' }).uncheck()
  await dialog(page).getByRole('button', { name: 'Start new invoice' }).click()

  await expect(page.getByLabel('Invoice no.')).toHaveValue('INV-0008')
  await expect(page.getByLabel('Your business name')).toHaveValue('')
  await expect(page.getByLabel('Client name')).toHaveValue('')
  await expect(logo(page, 'Your logo')).toHaveCount(0)
  await expect(logo(page, 'Client logo')).toHaveCount(0)

  await expect(page.getByTestId('toast')).toHaveCount(0, { timeout: 15_000 })
  await expect.poll(() => storedCounts(page)).toEqual({ invoices: 1, images: 0 })
  await page.reload()
  await expect(page.getByLabel('Invoice no.')).toHaveValue('INV-0008')
  await expect(page.getByLabel('Your business name')).toHaveValue('')
})

test('Keep client details starts another invoice to the same client', async ({
  page,
  isMobile,
}) => {
  await startWithLogos(page)
  await openNewDialog(page, isMobile)
  await dialog(page).getByRole('checkbox', { name: 'Keep client details' }).check()
  await expect(dialog(page)).toContainText('The lines, payments and notes are cleared')
  await dialog(page).getByRole('button', { name: 'Start new invoice' }).click()

  await expect(page.getByLabel('Invoice no.')).toHaveValue('INV-0008')
  await expect(page.getByLabel('Client name')).toHaveValue('Acme Pvt Ltd')
  await expect(page.getByLabel('Client address')).toHaveValue('H. Sunrise\nMalé')
  await expect(page.getByLabel('Your business name')).toHaveValue('Coral Reef Studio Pvt Ltd')
  await expect(page.getByLabel('Description, line 1')).toHaveValue('')
  await expect(logo(page, 'Client logo')).toBeVisible()
  await expect(logo(page, 'Your logo')).toBeVisible()

  await expect(page.getByTestId('toast')).toHaveCount(0, { timeout: 15_000 })
  await expect.poll(() => storedCounts(page)).toEqual({ invoices: 1, images: 2 })
  await page.reload()
  await expect(page.getByLabel('Client name')).toHaveValue('Acme Pvt Ltd')
  await expect(logo(page, 'Client logo')).toBeVisible()
})

test('Undo puts the previous invoice back in full, logos included', async ({ page, isMobile }) => {
  await startWithLogos(page)
  await openNewDialog(page, isMobile)
  await dialog(page).getByRole('checkbox', { name: 'Keep my business details' }).uncheck()
  await dialog(page).getByRole('button', { name: 'Start new invoice' }).click()
  await expect(page.getByLabel('Invoice no.')).toHaveValue('INV-0008')
  await waitForSave(page)

  await page.getByTestId('toast').getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByLabel('Invoice no.')).toHaveValue('INV-0007')
  await expect(page.getByLabel('Your business name')).toHaveValue('Coral Reef Studio Pvt Ltd')
  await expect(page.getByLabel('Client name')).toHaveValue('Acme Pvt Ltd')
  await expect(page.getByLabel('Description, line 1')).toHaveValue('Service item 1')
  await expect(logo(page, 'Your logo')).toBeVisible()
  await expect(logo(page, 'Client logo')).toBeVisible()

  await waitForSave(page)
  await expect.poll(() => storedCounts(page)).toEqual({ invoices: 1, images: 2 })
  await page.reload()
  await expect(page.getByLabel('Invoice no.')).toHaveValue('INV-0007')
  await expect(logo(page, 'Client logo')).toBeVisible()
})

test('Cancel leaves the invoice as it was', async ({ page, isMobile }) => {
  await openWith(page)
  await openNewDialog(page, isMobile)
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(page.getByLabel('Invoice no.')).toHaveValue('INV-0007')
  await expect(page.getByLabel('Client name')).toHaveValue('Acme Pvt Ltd')
  // Focus goes back to what opened the dialog: on a phone, the menu's button, since the
  // menu item has gone.
  const opener = isMobile
    ? page.getByRole('button', { name: 'More actions' })
    : page.getByRole('banner').getByRole('button', { name: 'New', exact: true })
  await expect(opener).toBeFocused()
})
