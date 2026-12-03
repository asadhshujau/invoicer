import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ClientDetails } from '@/domain/clients'
import { connect } from '@/storage/db'
import { getMeta, setMeta } from '@/storage/meta'
import { makeStorageUnavailable, simulateReload, useFreshDatabase } from '@/storage/test-utils'
import { useClientsStore } from './clients'
import { useInvoiceStore } from './invoice'

// Saved clients (PLAN.md §4.12): remembered on export, chosen for Bill to, removed with
// an undo, and kept in the browser across reloads.

function details(name: string, overrides: Partial<ClientDetails> = {}): ClientDetails {
  return { name, address: '', tin: '', email: '', phone: '', ...overrides }
}

async function openStore() {
  setActivePinia(createPinia())
  const clients = useClientsStore()
  await clients.load()
  return clients
}

const names = (clients: ReturnType<typeof useClientsStore>) =>
  clients.clients.map((client) => client.name)

beforeEach(useFreshDatabase)

describe('saved clients', () => {
  it('starts empty, and keeps remembered clients across a reload', async () => {
    let clients = await openStore()
    expect(clients.clients).toEqual([])
    await clients.remember(details('Novelty Bookshop'))
    await clients.remember(details('Book Corner', { address: 'Malé' }))

    await simulateReload()
    clients = await openStore()
    expect(names(clients)).toEqual(['Book Corner', 'Novelty Bookshop'])
    expect(clients.clients[0]?.address).toBe('Malé')
  })

  it('updates a client invoiced again under the same name', async () => {
    const clients = await openStore()
    await clients.remember(details('Book Corner', { phone: '111' }))
    await clients.remember(details('book corner', { phone: '222' }))
    expect(clients.clients).toHaveLength(1)
    expect(clients.clients[0]?.phone).toBe('222')
  })

  it('removes a client and restores it with the undo, in storage too', async () => {
    let clients = await openStore()
    await clients.remember(details('Book Corner'))
    await clients.remember(details('Novelty'))
    const id = clients.clients[0]?.id ?? ''

    const removed = await clients.remove(id)
    expect(removed?.name).toBe('Book Corner')
    expect(names(clients)).toEqual(['Novelty'])
    expect((await getMeta('savedClients'))?.map((client) => client.name)).toEqual(['Novelty'])

    if (removed) await clients.restore(removed)
    await simulateReload()
    clients = await openStore()
    expect(names(clients)).toEqual(['Book Corner', 'Novelty'])
    expect(clients.clients[0]?.id).toBe(id)
  })

  it('never loses a client another tab saved in the meantime', async () => {
    const clients = await openStore()
    await clients.remember(details('Book Corner'))
    // Another tab adds a client straight to storage.
    await setMeta('savedClients', [
      ...((await getMeta('savedClients')) ?? []),
      { ...details('From the other tab'), id: 'other' },
    ])
    await clients.remember(details('Novelty'))
    expect(names(clients)).toEqual(['Book Corner', 'From the other tab', 'Novelty'])
  })

  it('applies changes made at the same time one after another', async () => {
    const clients = await openStore()
    await Promise.all([
      clients.remember(details('A')),
      clients.remember(details('B')),
      clients.remember(details('C')),
    ])
    expect((await getMeta('savedClients'))?.map((client) => client.name)).toEqual(['A', 'B', 'C'])
  })

  it('ignores a stored list that is not valid, rather than failing', async () => {
    const db = await connect()
    await db.put('meta', [{ name: 'no id' }], 'savedClients')
    const clients = await openStore()
    expect(clients.clients).toEqual([])
  })

  it('works in memory when storage cannot be used', async () => {
    await makeStorageUnavailable()
    const clients = await openStore()
    await clients.remember(details('Book Corner'))
    expect(names(clients)).toEqual(['Book Corner'])
    const removed = await clients.remove(clients.clients[0]?.id ?? '')
    expect(clients.clients).toEqual([])
    if (removed) await clients.restore(removed)
    expect(names(clients)).toEqual(['Book Corner'])
  })

  it('adds a backup’s clients that are missing, and takes exactly those back', async () => {
    const clients = await openStore()
    await clients.remember(details('Book Corner', { phone: 'mine' }))
    const added = await clients.addFromBackup([
      details('Book Corner', { phone: 'theirs' }),
      details('Novelty'),
    ])
    expect(names(clients)).toEqual(['Book Corner', 'Novelty'])
    expect(clients.clients[0]?.phone).toBe('mine')

    await clients.removeMany(added)
    expect(names(clients)).toEqual(['Book Corner'])
  })
})

describe('choosing a client for Bill to', () => {
  it('fills in Bill to, and puts back what it replaced', async () => {
    setActivePinia(createPinia())
    const store = useInvoiceStore()
    await store.load()
    store.updateParty('to', { name: 'Old shop', address: 'Somewhere' })

    const previous = store.fillClient(details('Book Corner', { address: 'Malé', tin: '1012' }))
    expect(store.invoice.to).toEqual({
      ...details('Book Corner', { address: 'Malé', tin: '1012' }),
      logoAssetId: null,
    })

    store.fillClient(previous)
    expect(store.invoice.to).toEqual({
      ...details('Old shop', { address: 'Somewhere' }),
      logoAssetId: null,
    })
  })
})
