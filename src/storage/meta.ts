import * as v from 'valibot'
import { SavedClientsSchema } from '@/domain/clients'
import { SavedItemsSchema } from '@/domain/savedItems'
import { connect, type MetaKey, type MetaValues } from './db'

/** Small app-wide values in the `meta` store, each checked when read back. */

const META_SCHEMAS = {
  currentInvoiceId: v.pipe(v.string(), v.minLength(1), v.maxLength(100)),
  lastInvoiceNumber: v.pipe(v.string(), v.maxLength(10_000)),
  printHintSeen: v.boolean(),
  savedClients: SavedClientsSchema,
  savedItems: SavedItemsSchema,
} satisfies { [K in MetaKey]: v.GenericSchema<unknown, MetaValues[K]> }

/** The stored value, or null when it is missing or not of the expected type. */
export async function getMeta<K extends MetaKey>(key: K): Promise<MetaValues[K] | null> {
  const db = await connect()
  const result = v.safeParse(META_SCHEMAS[key], await db.get('meta', key))
  return result.success ? (result.output as MetaValues[K]) : null
}

export async function setMeta<K extends MetaKey>(key: K, value: MetaValues[K]): Promise<void> {
  const db = await connect()
  await db.put('meta', value, key)
}
