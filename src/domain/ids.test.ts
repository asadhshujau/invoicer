import { describe, expect, it } from 'vitest'
import { newId } from './ids'

describe('newId', () => {
  it('makes v4 UUIDs', () => {
    expect(newId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })

  it('does not repeat', () => {
    const ids = new Set(Array.from({ length: 1_000 }, newId))
    expect(ids.size).toBe(1_000)
  })
})
