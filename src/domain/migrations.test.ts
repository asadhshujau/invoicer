import { describe, expect, it } from 'vitest'
import { INVOICE_V1 } from './fixtures/invoice-v1'
import { SCHEMA_VERSION } from './invoice'
import type { Migration } from './migrations'
import { MIGRATIONS, migrateRecord, readStoredInvoice } from './migrations'
import { fullInvoice } from './test-fixtures'

describe('readStoredInvoice', () => {
  it('reads the frozen version-1 record, the shape already stored in browsers', () => {
    const result = readStoredInvoice(structuredClone(INVOICE_V1))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.invoice.schemaVersion).toBe(SCHEMA_VERSION)
    expect(result.invoice.number).toBe('INV-0007')
    expect(result.invoice.items.map((item) => item.gstTreatment)).toEqual([
      'standard',
      'zeroRated',
      'exempt',
    ])
  })

  it('returns a current invoice unchanged and not marked as migrated', () => {
    const invoice = fullInvoice()
    expect(readStoredInvoice(structuredClone(invoice))).toEqual({
      ok: true,
      invoice,
      migrated: false,
    })
  })

  it('reports a record from a newer version without reading it', () => {
    const newer = { ...fullInvoice(), schemaVersion: SCHEMA_VERSION + 1 }
    expect(readStoredInvoice(newer)).toEqual({
      ok: false,
      reason: 'newer',
      version: SCHEMA_VERSION + 1,
    })
  })

  it('reports a record that fails validation, with the reasons', () => {
    const broken = { ...fullInvoice(), currency: 'EUR' }
    const result = readStoredInvoice(broken)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.reason).toBe('invalid')
    expect(result.reason === 'invalid' && result.issues.some((i) => i.startsWith('currency'))).toBe(
      true,
    )
  })

  it.each([
    ['nothing', undefined],
    ['null', null],
    ['a string', 'invoice'],
    ['an array', [fullInvoice()]],
  ])('treats %s as invalid', (_label, input) => {
    expect(readStoredInvoice(input)).toMatchObject({ ok: false, reason: 'invalid' })
  })
})

describe('migrateRecord', () => {
  it('has no steps yet, because version 1 is the first stored shape', () => {
    expect(SCHEMA_VERSION).toBe(1)
    expect(Object.keys(MIGRATIONS)).toEqual([])
  })

  it.each([
    ['missing', undefined],
    ['zero', 0],
    ['fractional', 1.5],
    ['a string', '1'],
  ])('rejects a schemaVersion that is %s', (_label, schemaVersion) => {
    expect(migrateRecord({ schemaVersion })).toMatchObject({ ok: false, reason: 'invalid' })
  })

  // The real steps arrive with the first schema change; these prove the runner with
  // stand-in steps for versions 1 → 2 → 3.
  const steps: Record<number, Migration> = {
    1: (record) => ({ ...record, renamed: record.original, original: undefined }),
    2: (record) => ({ ...record, added: 'default' }),
  }

  it('applies every step in order and stamps the new version', () => {
    const result = migrateRecord({ schemaVersion: 1, original: 'kept' }, 3, steps)
    expect(result).toEqual({
      ok: true,
      migrated: true,
      record: { schemaVersion: 3, renamed: 'kept', original: undefined, added: 'default' },
    })
  })

  it('starts from the record’s own version', () => {
    const result = migrateRecord({ schemaVersion: 2, renamed: 'kept' }, 3, steps)
    expect(result).toEqual({
      ok: true,
      migrated: true,
      record: { schemaVersion: 3, renamed: 'kept', added: 'default' },
    })
  })

  it('does not alter the record it was given', () => {
    const input = { schemaVersion: 1, original: 'kept' }
    migrateRecord(input, 3, steps)
    expect(input).toEqual({ schemaVersion: 1, original: 'kept' })
  })

  it('reports a missing step instead of skipping it', () => {
    const result = migrateRecord({ schemaVersion: 1 }, 3, { 1: steps[1] as Migration })
    expect(result).toEqual({
      ok: false,
      reason: 'invalid',
      issues: ['No migration from version 2'],
    })
  })
})
