import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTabChannel, type TabChannel } from './tabSync'

const open: TabChannel[] = []
function tab(): TabChannel {
  const channel = createTabChannel()
  open.push(channel)
  return channel
}

afterEach(() => {
  for (const channel of open.splice(0)) channel.close()
  vi.restoreAllMocks()
})

/** Lets queued messages arrive. */
const delivered = () => new Promise((resolve) => setTimeout(resolve, 20))

describe('tab channel', () => {
  it('tells the other tabs about a save, and not the tab that saved', async () => {
    const [first, second, third] = [tab(), tab(), tab()]
    const heard = { first: vi.fn(), second: vi.fn(), third: vi.fn() }
    first.onSavedElsewhere(heard.first)
    second.onSavedElsewhere(heard.second)
    third.onSavedElsewhere(heard.third)

    first.announceSaved('invoice-1')
    await delivered()
    expect(heard.first).not.toHaveBeenCalled()
    expect(heard.second).toHaveBeenCalledWith('invoice-1')
    expect(heard.third).toHaveBeenCalledWith('invoice-1')
  })

  it('stops telling a listener once it stops listening', async () => {
    const [first, second] = [tab(), tab()]
    const heard = vi.fn()
    const stop = second.onSavedElsewhere(heard)
    stop()
    first.announceSaved('invoice-1')
    await delivered()
    expect(heard).not.toHaveBeenCalled()
  })

  it('ignores messages that are not a save', async () => {
    const listener = tab()
    const heard = vi.fn()
    listener.onSavedElsewhere(heard)
    const stranger = new BroadcastChannel('invoicer')
    stranger.postMessage({ type: 'saved' })
    stranger.postMessage({ type: 'deleted', invoiceId: 'x' })
    stranger.postMessage('saved')
    await delivered()
    stranger.close()
    expect(heard).not.toHaveBeenCalled()
  })

  it('does nothing where BroadcastChannel is missing', async () => {
    vi.stubGlobal('BroadcastChannel', undefined)
    const channel = tab()
    const heard = vi.fn()
    channel.onSavedElsewhere(heard)
    expect(() => channel.announceSaved('invoice-1')).not.toThrow()
    await delivered()
    expect(heard).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})
