import { describe, expect, it } from 'vitest'
import { createBlankParty } from './defaults'
import { exportFileName, exportTitle } from './fileName'

function named(title: string, number: string, client: string) {
  return { title, number, to: { ...createBlankParty(), name: client } }
}

describe('exportFileName', () => {
  it('names the file from the title, number and client', () => {
    expect(exportFileName(named('TAX INVOICE', 'INV-0007', 'Acme Pvt Ltd'))).toBe(
      'Tax Invoice INV-0007 - Acme Pvt Ltd.pdf',
    )
  })

  it('keeps a title typed in mixed case as it is', () => {
    expect(exportTitle(named('Pro forma Invoice', '12', 'Acme'))).toBe(
      'Pro forma Invoice 12 - Acme',
    )
  })

  it('leaves out the parts that are empty', () => {
    expect(exportTitle(named('INVOICE', 'INV-0001', ''))).toBe('Invoice INV-0001')
    expect(exportTitle(named('INVOICE', '  ', 'Acme'))).toBe('Invoice - Acme')
    expect(exportTitle(named('', '', ''))).toBe('Invoice')
  })

  it('replaces characters that file systems refuse', () => {
    expect(exportTitle(named('INVOICE', 'INV/7', 'A:B "C" <D>|E?*'))).toBe(
      'Invoice INV-7 - A B C D E',
    )
    expect(exportTitle(named('INVOICE', '7', 'Line\none\ttab'))).toBe('Invoice 7 - Line one tab')
  })

  it('keeps letters from any language and title-cases after hyphens', () => {
    expect(exportTitle(named('ÉTAT-RÉSUMÉ', '1', 'Café Malé'))).toBe('État-Résumé 1 - Café Malé')
  })

  it('caps the length and never ends on a space or dot', () => {
    const title = exportTitle(named('INVOICE', 'INV-1', `${'Long name. '.repeat(30)}`))
    expect(title.length).toBeLessThanOrEqual(120)
    expect(title).not.toMatch(/[\s.]$/)
  })
})
