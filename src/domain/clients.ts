import * as v from 'valibot'
import { LIMITS, type Party } from './invoice'
import {
  addMissing,
  nameKey,
  removeSaved,
  removeSavedMany,
  restoreSaved,
  saveEntry,
  sortSaved,
  type SavedListRules,
} from './savedList'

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

export const CLIENT_RULES: SavedListRules<ClientDetails> = {
  name: (client) => client.name,
  details: (client) => ({ ...clientDetails(client), name: client.name.trim() }),
  max: MAX_SAVED_CLIENTS,
}

/** The name as clients are matched: trimmed, single-spaced, ignoring case. */
export const clientKey = nameKey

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
  return (Object.keys(clientDetails(a)) as (keyof ClientDetails)[]).every(
    (key) => a[key] === b[key],
  )
}

/** Alphabetical by name, so a short list always reads the same way. */
export function sortClients(list: readonly SavedClient[]): SavedClient[] {
  return sortSaved(CLIENT_RULES, list)
}

/**
 * The list with this party remembered: added, or, when a client of the same name is
 * there, updated to these details. A party without a name is not remembered, and the
 * list is returned unchanged (the same array) when nothing changes or it is full.
 */
export function rememberClient(
  list: readonly SavedClient[],
  party: ClientDetails,
  makeId?: () => string,
): readonly SavedClient[] {
  return saveEntry(CLIENT_RULES, list, clientDetails(party), makeId)
}

/** The list without the client of this id. */
export const removeClient = removeSaved<SavedClient>

/**
 * Puts a removed client back, as it was. Nothing changes if a client of that name has
 * been saved since, or the list is full.
 */
export function restoreClient(
  list: readonly SavedClient[],
  client: SavedClient,
): readonly SavedClient[] {
  return restoreSaved(CLIENT_RULES, list, client)
}

/**
 * The clients from a backup that this list does not have yet, by name, added under new
 * ids. Clients already in the list are left exactly as they are, so an import never
 * changes or removes one. Returns the new list and the ids it added, for an undo.
 */
export function addMissingClients(
  list: readonly SavedClient[],
  incoming: readonly ClientDetails[],
  makeId?: () => string,
): { list: readonly SavedClient[]; added: string[] } {
  return addMissing(CLIENT_RULES, list, incoming.map(clientDetails), makeId)
}

/** The list without any of these ids. */
export const removeClients = removeSavedMany<SavedClient>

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
