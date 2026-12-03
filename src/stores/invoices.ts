import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { todayIso } from '@/domain/dates'
import type { Invoice } from '@/domain/invoice'
import { sortSummaries, summarizeInvoice, type InvoiceSummary } from '@/domain/invoiceList'
import { nextFreeNumber } from '@/domain/numbering'
import { readAllInvoices } from '@/storage/invoiceRepository'
import { useInvoiceStore } from './invoice'

/**
 * The invoice list (PLAN.md §4.14): every stored invoice, read again whenever the list
 * opens or invoices are added or deleted. The open invoice is always the one in memory,
 * which may have changes not saved yet. When storage cannot be used, it is the only one.
 */
export const useInvoicesStore = defineStore('invoices', () => {
  const store = useInvoiceStore()
  /** Every readable stored invoice, as last read. */
  const stored = shallowRef<readonly Invoice[]>([])
  /** Stored invoices this version of the app cannot read: kept, never shown or deleted. */
  const unreadable = ref(0)
  /** The id of every stored record, readable or not. */
  const storedIds = shallowRef<ReadonlySet<string>>(new Set())

  async function load(): Promise<void> {
    if (!store.canPersist) {
      stored.value = []
      unreadable.value = 0
      storedIds.value = new Set()
      return
    }
    try {
      const read = await readAllInvoices()
      stored.value = read.invoices
      unreadable.value = read.unreadable
      storedIds.value = new Set(read.ids)
    } catch (error) {
      console.error('Reading the invoice list failed', error)
    }
  }

  /** The stored invoices other than the open one. */
  const others = computed(() => stored.value.filter((invoice) => invoice.id !== store.invoice.id))

  /** Every invoice, newest first, summarised for the list. */
  const summaries = computed<InvoiceSummary[]>(() => {
    const today = todayIso()
    return sortSummaries([
      summarizeInvoice(store.invoice, today),
      ...others.value.map((invoice) => summarizeInvoice(invoice, today)),
    ])
  })

  /** The number the next invoice gets: after the newest one's, never one in use. */
  const nextNumber = computed(() => nextFreeNumber([store.invoice, ...others.value]))

  /** Whether an invoice of this id is here already, stored or open. */
  function has(id: string): boolean {
    return id === store.invoice.id || storedIds.value.has(id)
  }

  return { stored, others, unreadable, summaries, nextNumber, load, has }
})
