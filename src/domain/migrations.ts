import type { Invoice } from './invoice'
import { SCHEMA_VERSION } from './invoice'
import { parseInvoice } from './schema'

/**
 * Stored invoices carry the schemaVersion they were written with. Reading one runs it
 * through every step from that version up to SCHEMA_VERSION, then validates it. The
 * same path serves IndexedDB records and backup files (PLAN.md §5.3).
 *
 * To change the Invoice shape: bump SCHEMA_VERSION, add MIGRATIONS[old version], and add
 * a test that reads a frozen fixture of the old shape (see fixtures/).
 */

type StoredRecord = Record<string, unknown>

/** Upgrades a record of one version to the next. It must not touch schemaVersion. */
export type Migration = (record: StoredRecord) => StoredRecord

/** MIGRATIONS[n] turns a version-n record into a version n + 1 record. */
export const MIGRATIONS: Readonly<Record<number, Migration>> = {}

export type MigrateResult =
  | { ok: true; record: StoredRecord; migrated: boolean }
  | { ok: false; reason: 'newer'; version: number }
  | { ok: false; reason: 'invalid'; issues: string[] }

function isRecord(value: unknown): value is StoredRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Brings a stored record up to `target`. A record from a newer version of the app is
 * reported, never altered, so an older copy of the app cannot damage it.
 */
export function migrateRecord(
  input: unknown,
  target: number = SCHEMA_VERSION,
  steps: Readonly<Record<number, Migration>> = MIGRATIONS,
): MigrateResult {
  if (!isRecord(input)) return { ok: false, reason: 'invalid', issues: ['Not an invoice record'] }

  const version = input.schemaVersion
  if (typeof version !== 'number' || !Number.isSafeInteger(version) || version < 1) {
    return { ok: false, reason: 'invalid', issues: ['schemaVersion: Missing or not a version'] }
  }
  if (version > target) return { ok: false, reason: 'newer', version }

  let record = input
  for (let from = version; from < target; from++) {
    const step = steps[from]
    if (!step) {
      return { ok: false, reason: 'invalid', issues: [`No migration from version ${from}`] }
    }
    record = { ...step(record), schemaVersion: from + 1 }
  }
  return { ok: true, record, migrated: version < target }
}

export type ReadResult =
  | { ok: true; invoice: Invoice; migrated: boolean }
  | { ok: false; reason: 'newer'; version: number }
  | { ok: false; reason: 'invalid'; issues: string[] }

/** Reads a stored invoice of any known version: migrate, then validate. */
export function readStoredInvoice(input: unknown): ReadResult {
  const migration = migrateRecord(input)
  if (!migration.ok) return migration

  const parsed = parseInvoice(migration.record)
  if (!parsed.ok) return { ok: false, reason: 'invalid', issues: parsed.issues }
  return { ok: true, invoice: parsed.invoice, migrated: migration.migrated }
}
