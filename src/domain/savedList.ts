import { newId } from './ids'

/**
 * The rules shared by the lists the app remembers for the next invoice: saved clients
 * (PLAN.md §4.12) and saved items (§4.13). An entry is matched by its name, ignoring case
 * and extra spaces, so saving it again updates it rather than adding it twice. Lists are
 * alphabetical and bounded. Every function returns the same array when nothing changes.
 */

export type Saved<D> = D & { id: string }

export interface SavedListRules<D> {
  /** The name an entry is matched and sorted by. */
  name: (entry: D) => string
  /** The entry's details as saved: only its own fields, the name trimmed. */
  details: (entry: D) => D
  /** The most entries the list keeps. */
  max: number
}

/** The name as entries are matched: trimmed, single-spaced, ignoring case. */
export function nameKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('en')
}

export function sameEntry<D>(rules: SavedListRules<D>, a: D, b: D): boolean {
  const left = rules.details(a) as Record<string, unknown>
  const right = rules.details(b) as Record<string, unknown>
  return Object.keys(left).every((key) => left[key] === right[key])
}

/** Alphabetical by name, so a short list always reads the same way. */
export function sortSaved<D>(rules: SavedListRules<D>, list: readonly Saved<D>[]): Saved<D>[] {
  return [...list].sort((a, b) =>
    rules.name(a).trim().localeCompare(rules.name(b).trim(), 'en', { sensitivity: 'base' }),
  )
}

/**
 * The list with this entry saved: added, or, when one of the same name is there, updated
 * to these details. An entry without a name is not saved, and nothing is added to a full
 * list (saved entries still update).
 */
export function saveEntry<D>(
  rules: SavedListRules<D>,
  list: readonly Saved<D>[],
  entry: D,
  makeId: () => string = newId,
): readonly Saved<D>[] {
  const key = nameKey(rules.name(entry))
  if (key === '') return list
  const details = rules.details(entry)
  const existing = list.find((saved) => nameKey(rules.name(saved)) === key)
  if (existing) {
    if (sameEntry(rules, existing, details)) return list
    return sortSaved(
      rules,
      list.map((saved) => (saved === existing ? { ...details, id: saved.id } : saved)),
    )
  }
  if (list.length >= rules.max) return list
  return sortSaved(rules, [...list, { ...details, id: makeId() }])
}

/** The list without the entry of this id. */
export function removeSaved<T extends { id: string }>(
  list: readonly T[],
  id: string,
): readonly T[] {
  return list.some((entry) => entry.id === id) ? list.filter((entry) => entry.id !== id) : list
}

/** The list without any of these ids. */
export function removeSavedMany<T extends { id: string }>(
  list: readonly T[],
  ids: readonly string[],
): readonly T[] {
  const gone = new Set(ids)
  return list.some((entry) => gone.has(entry.id))
    ? list.filter((entry) => !gone.has(entry.id))
    : list
}

/**
 * Puts a removed entry back, as it was. Nothing changes if one of that name has been
 * saved since, or the list is full.
 */
export function restoreSaved<D>(
  rules: SavedListRules<D>,
  list: readonly Saved<D>[],
  entry: Saved<D>,
): readonly Saved<D>[] {
  const key = nameKey(rules.name(entry))
  const taken = list.some((other) => other.id === entry.id || nameKey(rules.name(other)) === key)
  if (taken || list.length >= rules.max) return list
  return sortSaved(rules, [...list, entry])
}

/**
 * The entries from a backup that this list does not have yet, by name, added under new
 * ids. Entries already in the list are left exactly as they are, so an import never
 * changes or removes one. Returns the new list and the ids it added, for an undo.
 */
export function addMissing<D>(
  rules: SavedListRules<D>,
  list: readonly Saved<D>[],
  incoming: readonly D[],
  makeId: () => string = newId,
): { list: readonly Saved<D>[]; added: string[] } {
  const keys = new Set(list.map((entry) => nameKey(rules.name(entry))))
  const additions: Saved<D>[] = []
  for (const entry of incoming) {
    const key = nameKey(rules.name(entry))
    if (key === '' || keys.has(key)) continue
    if (list.length + additions.length >= rules.max) break
    keys.add(key)
    additions.push({ ...rules.details(entry), id: makeId() })
  }
  if (additions.length === 0) return { list, added: [] }
  return {
    list: sortSaved(rules, [...list, ...additions]),
    added: additions.map((entry) => entry.id),
  }
}
