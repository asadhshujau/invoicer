import { expect, test, type Locator, type Page } from '@playwright/test'

// Logos (Phase 4, PLAN.md §4.4): Add / Replace / Remove for both parties, downscaled and
// stored as Blobs, restored after a reload, and deleted from storage when replaced or
// removed. Runs in the phone and desktop projects.

interface StoredImage {
  id: string
  mime: string
  width: number
  height: number
  size: number
}

const sheet = (page: Page) => page.getByTestId('sheet')
const slot = (page: Page, name: 'Your logo' | 'Client logo') => page.getByRole('group', { name })
const image = (group: Locator) => group.getByTestId('logo-image')

async function open(page: Page) {
  await page.goto('./')
  await expect(sheet(page)).toBeVisible()
}

async function waitForSave(page: Page) {
  await expect(page.getByTestId('save-indicator')).toHaveText('Saved')
}

/** Draws a test image in the browser and returns its bytes. */
async function makeImage(
  page: Page,
  width: number,
  height: number,
  type: 'image/png' | 'image/jpeg' | 'image/webp' = 'image/png',
): Promise<Buffer> {
  const base64 = await page.evaluate(
    async ({ width, height, type }) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      if (!context) throw new Error('No 2D context')
      context.fillStyle = '#0e7490'
      context.fillRect(0, 0, width, height)
      context.fillStyle = '#f59e0b'
      context.fillRect(0, 0, width / 2, height / 2)
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type))
      if (!blob) throw new Error('Could not encode')
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let binary = ''
      for (const byte of bytes) binary += String.fromCharCode(byte)
      return btoa(binary)
    },
    { width, height, type },
  )
  return Buffer.from(base64, 'base64')
}

const SVG = Buffer.from(
  '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="120" height="40"><rect width="120" height="40" fill="#0e7490"/></svg>',
)

/** Picks a file through the slot's button, as the file picker would. */
async function pickFile(
  group: Locator,
  button: 'Add logo' | 'Replace logo',
  file: { name: string; mimeType: string; buffer: Buffer },
) {
  const chooser = group.page().waitForEvent('filechooser')
  await group.getByRole('button', { name: button }).click()
  await (await chooser).setFiles(file)
}

async function storedImages(page: Page): Promise<StoredImage[]> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('invoicer')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'))
    })
    const records = await new Promise<
      { id: string; mime: string; width: number; height: number; blob: Blob }[]
    >((resolve, reject) => {
      const request = db.transaction('assets').objectStore('assets').getAll()
      request.onsuccess = () => resolve(request.result as never)
      request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'))
    })
    db.close()
    return records.map(({ id, mime, width, height, blob }) => ({
      id,
      mime,
      width,
      height,
      size: blob.size,
    }))
  })
}

/** Waits until storage holds exactly `count` images (the sweep follows the save). */
async function expectStoredImages(page: Page, count: number) {
  await expect.poll(async () => (await storedImages(page)).length).toBe(count)
}

test('a logo is added, downscaled, stored and restored after a reload', async ({ page }) => {
  await open(page)
  const yours = slot(page, 'Your logo')
  await expect(yours.getByRole('button', { name: 'Remove' })).toHaveCount(0)

  await pickFile(yours, 'Add logo', {
    name: 'photo.jpg',
    mimeType: 'image/jpeg',
    buffer: await makeImage(page, 3200, 1600, 'image/jpeg'),
  })
  await expect(image(yours)).toBeVisible()
  await expect(image(yours)).toHaveAttribute('alt', 'Your logo')
  await expect(yours.getByRole('button', { name: 'Replace logo' })).toBeVisible()
  await expect(yours.getByRole('button', { name: 'Remove' })).toBeVisible()
  await waitForSave(page)

  const [stored] = await storedImages(page)
  expect(stored).toMatchObject({ mime: 'image/jpeg', width: 800, height: 400 })

  await page.reload()
  await expect(image(yours)).toBeVisible()
  expect(await image(yours).evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(800)
  // The client's slot is untouched.
  await expect(image(slot(page, 'Client logo'))).toHaveCount(0)
})

test('replacing a logo deletes the old image from storage', async ({ page }) => {
  await open(page)
  const yours = slot(page, 'Your logo')
  await pickFile(yours, 'Add logo', {
    name: 'first.png',
    mimeType: 'image/png',
    buffer: await makeImage(page, 200, 100),
  })
  await waitForSave(page)
  const [first] = await storedImages(page)

  await pickFile(yours, 'Replace logo', {
    name: 'logo.svg',
    mimeType: 'image/svg+xml',
    buffer: SVG,
  })
  await waitForSave(page)
  await expectStoredImages(page, 1)
  const [second] = await storedImages(page)
  expect(second?.id).not.toBe(first?.id)
  expect(second).toMatchObject({ mime: 'image/svg+xml', width: 120, height: 40 })
})

test('removing a logo can be undone, and otherwise deletes the image', async ({ page }) => {
  await open(page)
  const client = slot(page, 'Client logo')
  await pickFile(client, 'Add logo', {
    name: 'client.webp',
    mimeType: 'image/webp',
    buffer: await makeImage(page, 300, 300, 'image/webp'),
  })
  await waitForSave(page)

  await client.getByRole('button', { name: 'Remove' }).click()
  await expect(image(client)).toHaveCount(0)
  await expect(client.getByRole('button', { name: 'Add logo' })).toBeFocused()
  await expect(page.getByTestId('toast')).toContainText('Logo removed')
  await waitForSave(page)
  await expectStoredImages(page, 0)

  await page.getByTestId('toast').getByRole('button', { name: 'Undo' }).click()
  await expect(image(client)).toBeVisible()
  await waitForSave(page)
  await expectStoredImages(page, 1)

  await client.getByRole('button', { name: 'Remove' }).click()
  await waitForSave(page)
  await expectStoredImages(page, 0)
  await page.reload()
  await expect(client.getByRole('button', { name: 'Add logo' })).toBeVisible()
  await expect(image(client)).toHaveCount(0)
})

test('both parties keep their own logos', async ({ page }) => {
  await open(page)
  await pickFile(slot(page, 'Your logo'), 'Add logo', {
    name: 'a.png',
    mimeType: 'image/png',
    buffer: await makeImage(page, 100, 50),
  })
  await pickFile(slot(page, 'Client logo'), 'Add logo', {
    name: 'b.png',
    mimeType: 'image/png',
    buffer: await makeImage(page, 60, 60),
  })
  await waitForSave(page)
  await expectStoredImages(page, 2)
  await page.reload()
  await expect(image(slot(page, 'Your logo'))).toHaveAttribute('width', '100')
  await expect(image(slot(page, 'Client logo'))).toHaveAttribute('width', '60')
})

test('a file that is not a usable image gets a plain message', async ({ page }) => {
  await open(page)
  const yours = slot(page, 'Your logo')

  await pickFile(yours, 'Add logo', {
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('not an image'),
  })
  await expect(yours).toContainText('isn’t a PNG, JPEG, WebP or SVG image')
  await expect(yours.getByRole('button', { name: 'Add logo' })).toHaveAttribute('aria-describedby')

  // A PNG signature followed by padding: the right type, but over 5 MB.
  const big = Buffer.alloc(5 * 1024 * 1024 + 1)
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(big)
  await pickFile(yours, 'Add logo', { name: 'big.png', mimeType: 'image/png', buffer: big })
  await expect(yours).toContainText('over 5 MB')

  // A PNG signature with nothing behind it.
  await pickFile(yours, 'Add logo', {
    name: 'broken.png',
    mimeType: 'image/png',
    buffer: big.subarray(0, 64),
  })
  await expect(yours).toContainText('couldn’t be opened')
  await expect(image(yours)).toHaveCount(0)
  expect(await storedImages(page)).toEqual([])
})

test('logo buttons are thumb-sized on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Touch targets are checked at phone size')
  await open(page)
  const yours = slot(page, 'Your logo')
  await pickFile(yours, 'Add logo', {
    name: 'a.png',
    mimeType: 'image/png',
    buffer: await makeImage(page, 100, 50),
  })
  for (const name of ['Replace logo', 'Remove']) {
    const box = await yours.getByRole('button', { name }).boundingBox()
    expect(box?.height).toBeGreaterThanOrEqual(44)
  }
  const box = await slot(page, 'Client logo')
    .getByRole('button', { name: 'Add logo' })
    .boundingBox()
  expect(box?.height).toBeGreaterThanOrEqual(44)
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBe(0)
})

test('on a computer, an image can be dropped on the slot or pasted into it', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Drop and paste are for computers')
  await open(page)
  const png = (await makeImage(page, 120, 60)).toString('base64')

  await slot(page, 'Your logo').evaluate((element, data) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
    const transfer = new DataTransfer()
    transfer.items.add(new File([bytes], 'dropped.png', { type: 'image/png' }))
    element.dispatchEvent(
      new DragEvent('dragover', { dataTransfer: transfer, bubbles: true, cancelable: true }),
    )
    element.dispatchEvent(
      new DragEvent('drop', { dataTransfer: transfer, bubbles: true, cancelable: true }),
    )
  }, png)
  await expect(image(slot(page, 'Your logo'))).toBeVisible()

  const add = slot(page, 'Client logo').getByRole('button', { name: 'Add logo' })
  await add.focus()
  await add.evaluate((button, data) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
    const transfer = new DataTransfer()
    transfer.items.add(new File([bytes], 'pasted.png', { type: 'image/png' }))
    button.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true }),
    )
  }, png)
  await expect(image(slot(page, 'Client logo'))).toBeVisible()
  await waitForSave(page)
  await expectStoredImages(page, 2)
})

test('the logo prints, its buttons and an empty slot do not', async ({ page }) => {
  await open(page)
  await pickFile(slot(page, 'Your logo'), 'Add logo', {
    name: 'a.png',
    mimeType: 'image/png',
    buffer: await makeImage(page, 100, 50),
  })
  await expect(image(slot(page, 'Your logo'))).toBeVisible()
  // The print view prints the paged view alone (PLAN.md §5.5), not the editing sheet.
  await page.emulateMedia({ media: 'print' })
  const printed = page.locator('[data-print-root]')
  await expect(sheet(page)).toBeHidden()
  await expect(printed.getByRole('img', { name: 'Your logo' })).toBeVisible()
  await expect(printed.getByRole('img', { name: 'Client logo' })).toHaveCount(0)
  await expect(printed.getByRole('button')).toHaveCount(0)
  await expect(printed.getByText('Add logo')).toHaveCount(0)
})
