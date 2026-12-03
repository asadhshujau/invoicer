import { describe, expect, it } from 'vitest'
import * as v from 'valibot'
import {
  addMissingClients,
  clientHint,
  clientKey,
  MAX_SAVED_CLIENTS,
  rememberClient,
  removeClient,
  removeClients,
  restoreClient,
  SavedClientsSchema,
  type ClientDetails,
  type SavedClient,
} from './clients'

function details(name: string, overrides: Partial<ClientDetails> = {}): ClientDetails {
  return { name, address: '', tin: '', email: '', phone: '', ...overrides }
}

function counter() {
  let next = 0
  return () => `id-${++next}`
}

function names(list: readonly SavedClient[]): string[] {
  return list.map((client) => client.name)
}

describe('clientKey', () => {
  it('ignores case, outer spaces and repeated spaces', () => {
    expect(clientKey('  Book   Corner ')).toBe(clientKey('book corner'))
    expect(clientKey('Book Corner')).not.toBe(clientKey('Book Corners'))
  })
})

describe('rememberClient', () => {
  it('adds a new client, with the name trimmed, keeping the list alphabetical', () => {
    const makeId = counter()
    let list: readonly SavedClient[] = []
    list = rememberClient(list, details(' Novelty Bookshop '), makeId)
    list = rememberClient(list, details('asrafee Bookshop'), makeId)
    list = rememberClient(list, details('Book Corner'), makeId)
    expect(names(list)).toEqual(['asrafee Bookshop', 'Book Corner', 'Novelty Bookshop'])
    expect(list.map((client) => client.id).sort()).toEqual(['id-1', 'id-2', 'id-3'])
  })

  it('updates the client of the same name instead of adding it twice', () => {
    const makeId = counter()
    const first = rememberClient([], details('Book Corner', { phone: '111' }), makeId)
    const second = rememberClient(first, details('book  corner', { phone: '222' }), makeId)
    expect(second).toHaveLength(1)
    expect(second[0]).toEqual({ ...details('book  corner', { phone: '222' }), id: 'id-1' })
  })

  it('returns the same list when nothing changes', () => {
    const list = rememberClient([], details('Book Corner', { address: 'Malé' }), counter())
    expect(rememberClient(list, details('Book Corner', { address: 'Malé' }))).toBe(list)
  })

  it('does not remember a client without a name', () => {
    const list: readonly SavedClient[] = []
    expect(rememberClient(list, details('   ', { address: 'Malé' }))).toBe(list)
  })

  it('stops adding at the limit, but still updates', () => {
    const makeId = counter()
    const full = Array.from({ length: MAX_SAVED_CLIENTS }, (_, i) => ({
      ...details(`Shop ${i}`),
      id: makeId(),
    }))
    expect(rememberClient(full, details('One more'))).toBe(full)
    expect(rememberClient(full, details('Shop 3', { phone: '1' }))).not.toBe(full)
  })
})

describe('removing and restoring', () => {
  const makeId = counter()
  const list = [details('Book Corner'), details('Novelty')].reduce<readonly SavedClient[]>(
    (acc, client) => rememberClient(acc, client, makeId),
    [],
  )

  it('removes a client and puts it back as it was', () => {
    const [corner] = list
    if (!corner) throw new Error('no client')
    const without = removeClient(list, corner.id)
    expect(names(without)).toEqual(['Novelty'])
    expect(restoreClient(without, corner)).toEqual(list)
  })

  it('leaves the list alone when removing an id it does not have', () => {
    expect(removeClient(list, 'missing')).toBe(list)
  })

  it('does not restore a client whose name has been saved again since', () => {
    const [corner] = list
    if (!corner) throw new Error('no client')
    const resaved = rememberClient(
      removeClient(list, corner.id),
      details('Book Corner', { phone: '9' }),
    )
    expect(restoreClient(resaved, corner)).toBe(resaved)
  })

  it('removes several at once', () => {
    expect(
      removeClients(
        list,
        list.map((client) => client.id),
      ),
    ).toEqual([])
    expect(removeClients(list, ['missing'])).toBe(list)
  })
})

describe('addMissingClients', () => {
  it('adds only clients not saved yet, under new ids, never changing one already there', () => {
    const existing = rememberClient([], details('Book Corner', { phone: 'mine' }), () => 'mine')
    const { list, added } = addMissingClients(
      existing,
      [
        details('BOOK CORNER', { phone: 'theirs' }),
        details('Novelty'),
        details('novelty '),
        details(''),
      ],
      counter(),
    )
    expect(added).toEqual(['id-1'])
    expect(list).toEqual([
      { ...details('Book Corner', { phone: 'mine' }), id: 'mine' },
      { ...details('Novelty'), id: 'id-1' },
    ])
  })

  it('returns the same list when there is nothing to add', () => {
    const existing = rememberClient([], details('Book Corner'), counter())
    expect(addMissingClients(existing, [details('book corner')]).list).toBe(existing)
  })
})

describe('clientHint', () => {
  it('shows the first line of the address, or else the TIN, email or phone', () => {
    expect(clientHint(details('A', { address: '\nMajeedhee Magu\nMalé' }))).toBe('Majeedhee Magu')
    expect(clientHint(details('A', { tin: '1012', phone: '777' }))).toBe('1012')
    expect(clientHint(details('A', { phone: '777' }))).toBe('777')
    expect(clientHint(details('A'))).toBe('')
  })
})

describe('SavedClientsSchema', () => {
  it('accepts a saved list and refuses blank names and repeated ids', () => {
    const client = { ...details('Book Corner'), id: 'a' }
    expect(v.is(SavedClientsSchema, [client])).toBe(true)
    expect(v.is(SavedClientsSchema, [{ ...client, name: ' ' }])).toBe(false)
    expect(v.is(SavedClientsSchema, [client, { ...client, name: 'Other' }])).toBe(false)
    expect(v.is(SavedClientsSchema, [{ name: 'No id' }])).toBe(false)
  })
})
