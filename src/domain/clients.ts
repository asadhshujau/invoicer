import * as v from 'valibot'
import { newId } from './ids'
import { LIMITS, type Party } from './invoice'

/**
 * Saved clients (PLAN.md §4.12): the clients invoiced before, kept so one can be chosen
 * for Bill to instead of typed again. A client is remembered when a PDF is saved or
 * printed, and matched by name, ignoring case and extra spaces, so invoicing the same
 * shop again updates its details rather than adding it twice.
 */

/** A client's details as they are written on the invoice. */
export type ClientDetails = Omit<Party, 'logoAssetId'>

export interface SavedClient extends ClientDetails {
  id: string
}

/** Far more than anyone keeps by hand; it bounds what storage and a backup can hold. */
export const MAX_SAVED_CLIENTS = 200

const DETAIL_KEYS = ['name', 'address', 'tin', 'email', 'phone'] as const

/** The name as clients are matched: trimmed, single-spaced, ignoring case. */
export function clientKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('en')
}

/** The details of a party, or of a saved client, as written on the invoice. */
export function clientDetails(source: ClientDetails): ClientDetails {
  return {
    name: source.name,
    address: source.address,
    tin: source.tin,
    email: source.email,
    phone: source.phone,
  }
}

export function sameDetails(a: ClientDetails, b: ClientDetails): boolean {
  return DETAIL_KEYS.every((key) => a[key] === b[key])
}

/** Alphabetical by name, so a short list always reads the same way. */
export function sortClients(list: readonly SavedClient[]): SavedClient[] {
  return [...list].sort((a, b) =>
    a.name.trim().localeCompare(b.name.trim(), 'en', { sensitivity: 'base' }),
  )
}

/**
 * The list with this party remembered: added, or, when a client of the same name is
 * there, updated to these details. A party without a name is not remembered, and the
 * list is returned unchanged (the same array) when nothing changes or it is full.
 */
export function rememberClient(
  list: readonly SavedClient[],
  party: ClientDetails,
  makeId: () => string = newId,
): readonly SavedClient[] {
  const key = clientKey(party.name)
  if (key === '') return list
  const details = { ...clientDetails(party), name: party.name.trim() }
  const existing = list.find((client) => clientKey(client.name) === key)
  if (existing) {
    if (sameDetails(existing, details)) return list
    return sortClients(
      list.map((client) => (client === existing ? { ...details, id: client.id } : client)),
    )
  }
  if (list.length >= MAX_SAVED_CLIENTS) return list
  return sortClients([...list, { ...details, id: makeId() }])
}

/** The list without the client of this id. */
export function removeClient(list: readonly SavedClient[], id: string): readonly SavedClient[] {
  return list.some((client) => client.id === id) ? list.filter((client) => client.id !== id) : list
}

/**
 * Puts a removed client back, as it was. Nothing changes if a client of that name has
 * been saved since, or the list is full.
 */
export function restoreClient(
  list: readonly SavedClient[],
  client: SavedClient,
): readonly SavedClient[] {
  const key = clientKey(client.name)
  const taken = list.some((other) => other.id === client.id || clientKey(other.name) === key)
  if (taken || list.length >= MAX_SAVED_CLIENTS) return list
  return sortClients([...list, client])
}

/**
 * The clients from a backup that this list does not have yet, by name, added under new
 * ids. Clients already in the list are left exactly as they are, so an import never
 * changes or removes one. Returns the new list and the ids it added, for an undo.
 */
export function addMissingClients(
  list: readonly SavedClient[],
  incoming: readonly ClientDetails[],
  makeId: () => string = newId,
): { list: readonly SavedClient[]; added: string[] } {
  const keys = new Set(list.map((client) => clientKey(client.name)))
  const additions: SavedClient[] = []
  for (const client of incoming) {
    const key = clientKey(client.name)
    if (key === '' || keys.has(key)) continue
    if (list.length + additions.length >= MAX_SAVED_CLIENTS) break
    keys.add(key)
    additions.push({ ...clientDetails(client), name: client.name.trim(), id: makeId() })
  }
  if (additions.length === 0) return { list, added: [] }
  return { list: sortClients([...list, ...additions]), added: additions.map((client) => client.id) }
}

/** The list without any of these ids. */
export function removeClients(
  list: readonly SavedClient[],
  ids: readonly string[],
): readonly SavedClient[] {
  const gone = new Set(ids)
  return list.some((client) => gone.has(client.id))
    ? list.filter((client) => !gone.has(client.id))
    : list
}

/** The line under a client's name in the list: where they are, or how to reach them. */
export function clientHint(client: ClientDetails): string {
  const firstLine = client.address.split('\n').find((line) => line.trim() !== '')
  return (firstLine ?? (client.tin || client.email || client.phone)).trim()
}

const text = v.pipe(v.string(), v.maxLength(LIMITS.textLength))
const name = v.pipe(
  text,
  v.check((value) => value.trim() !== '', 'A saved client has a name'),
)

const SavedClientSchema = v.object({
  id: v.pipe(v.string(), v.minLength(1), v.maxLength(100)),
  name,
  address: text,
  tin: text,
  email: text,
  phone: text,
})

/** The saved clients as stored, checked when read back. */
export const SavedClientsSchema = v.pipe(
  v.array(SavedClientSchema),
  v.maxLength(MAX_SAVED_CLIENTS),
  v.check(
    (list) => new Set(list.map((client) => client.id)).size === list.length,
    'Each saved client has its own id',
  ),
)
