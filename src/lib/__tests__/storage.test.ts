// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { exportPayload, parseImport, sanitize } from '../storage'

describe('storage', () => {
  it('drops broken, duplicate and orphan records and repairs amounts', () => {
    const d = sanitize({
      profile: { name: 'Mushola Al-Ikhlas' },
      transactions: [
        { id: 'a', type: 'in', amount: 50_000, date: '2026-12-01', category: 'infak-jumat' },
        { id: 'a', type: 'in', amount: 50_000, date: '2026-12-01', category: 'infak-jumat' },
        { id: 'b', type: 'out', amount: 0, date: '2026-12-01', category: 'listrik' },
        { id: 'c', type: 'out', amount: 12_500.4, date: '2026-12-02', category: 'infak-jumat' },
        { id: 'd', type: 'in', amount: 1, date: '2026-13-01', category: 'infak-jumat' },
        { id: 'e', type: 'in', amount: 5_000, date: '2026-12-03', category: 'sedekah', donation: { kind: 'sedekah', anonymous: false, donorName: '' } },
      ],
      inventory: [{ id: 'i1', name: 'Karpet', qty: 4.6 }, { name: '' }],
      inventoryLogs: [{ id: 'l1', itemId: 'i1', text: 'x' }, { id: 'l2', itemId: 'gone', text: 'y' }],
      people: [{ id: 'p1', name: 'Pak Ahmad', role: 'bendahara' }],
      duties: [{ id: 'd1', date: '2026-12-19', personId: 'p1', personName: 'Pak Ahmad', dutyType: 'imam' }, { id: 'd2', date: '2026-12-19' }],
    })
    expect(d.transactions.map((t) => t.id)).toEqual(['a', 'c', 'e'])
    // a category of the wrong type falls back to "lainnya" of the right type
    expect(d.transactions[1]).toMatchObject({ amount: 12_500, category: 'lain-keluar' })
    // donor without a name becomes anonymous
    expect(d.transactions[2].donation).toMatchObject({ anonymous: true, donorName: '' })
    expect(d.inventory).toHaveLength(1)
    expect(d.inventory[0].qty).toBe(5)
    expect(d.inventoryLogs.map((l) => l.id)).toEqual(['l1'])
    expect(d.duties.map((x) => x.id)).toEqual(['d1'])
    expect(d.categories.length).toBeGreaterThan(15)
  })
  it('round-trips an export, keeps custom categories and leaves the PIN out', () => {
    const d = sanitize({
      profile: { name: 'Mushola' },
      prefs: { pin: { salt: 'aa', hash: 'bb', iterations: 120000 } },
      categories: [{ id: 'k-1', type: 'in', name: 'Infak TPA' }],
      transactions: [{ id: 'a', type: 'in', amount: 10_000, date: '2026-12-01', category: 'k-1' }],
    })
    expect(d.prefs.pin).toBeDefined()
    const text = exportPayload(d)
    expect(text).not.toContain('"hash"')
    const back = parseImport(text)
    expect(back.transactions[0].category).toBe('k-1')
    expect(back.profile.name).toBe('Mushola')
    expect(back.prefs.pin).toBeUndefined()
  })
  it('rejects files that are not app data', () => {
    expect(() => parseImport('not json')).toThrow()
    expect(() => parseImport('{"hello":1}')).toThrow()
    expect(() => parseImport('[1,2]')).toThrow()
  })
})
