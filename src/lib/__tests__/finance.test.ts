import { describe, expect, it } from 'vitest'
import { builtInCategories } from '../defaults'
import { balanceAt, buildReport, filterTx, findDuplicate, monthlySeries, periodFor, removeTx, shiftPeriod, sortTx, totals, upsertTx, validateTx } from '../finance'
import type { Transaction } from '../types'

const cats = builtInCategories()
let n = 0
const tx = (type: 'in' | 'out', amount: number, date: string, category = type === 'in' ? 'infak-jumat' : 'listrik', extra: Partial<Transaction> = {}): Transaction => ({
  id: 't' + ++n, type, amount, date, category, party: '', description: '', note: '', createdAt: n, updatedAt: n, ...extra,
})

const ledger = () => [
  tx('in', 1_000_000, '2026-10-31', 'saldo-awal'),
  tx('in', 250_000, '2026-11-06'),
  tx('out', 175_000, '2026-11-20'),
  tx('in', 300_000, '2026-12-01'),
  tx('out', 50_000, '2026-12-01', 'kebersihan'),
  tx('in', 120_000, '2026-12-18', 'kotak-amal'),
]

describe('totals and balance', () => {
  it('balance = income - expense, in whole Rupiah', () => {
    const t = totals(ledger())
    expect(t).toEqual({ income: 1_670_000, expense: 225_000, balance: 1_445_000, count: 6 })
    expect(Number.isInteger(t.balance)).toBe(true)
  })
  it('balanceAt counts only transactions on or before the day', () => {
    const l = ledger()
    expect(balanceAt(l, '2026-10-30')).toBe(0)
    expect(balanceAt(l, '2026-11-30')).toBe(1_075_000)
    expect(balanceAt(l, '2026-12-01')).toBe(1_325_000)
  })
  it('editing and deleting change the balance; saving twice never doubles', () => {
    let l = ledger()
    const edited = { ...l[2], amount: 75_000 }
    l = upsertTx(l, edited)
    l = upsertTx(l, edited)
    expect(l).toHaveLength(6)
    expect(totals(l).balance).toBe(1_545_000)
    l = removeTx(l, l[0].id)
    expect(totals(l).balance).toBe(545_000)
  })
})

describe('periods', () => {
  it('weeks start on Monday and months handle their real length', () => {
    expect(periodFor('mingguan', '2026-12-18')).toMatchObject({ from: '2026-12-14', to: '2026-12-20' })
    expect(periodFor('bulanan', '2028-02-10')).toMatchObject({ from: '2028-02-01', to: '2028-02-29' })
    expect(periodFor('tahunan', '2026-05-05')).toMatchObject({ from: '2026-01-01', to: '2026-12-31' })
    expect(shiftPeriod(periodFor('bulanan', '2026-01-31'), -1)).toMatchObject({ from: '2025-12-01', to: '2025-12-31' })
    expect(shiftPeriod(periodFor('mingguan', '2026-12-31'), 1)).toMatchObject({ from: '2027-01-04' })
  })
  it('custom range never ends before it starts', () => {
    expect(periodFor('kustom', '2026-12-10', '2026-12-01')).toMatchObject({ from: '2026-12-10', to: '2026-12-10' })
  })
})

describe('reports', () => {
  it('monthly report: opening + income - expense = closing', () => {
    const r = buildReport(ledger(), periodFor('bulanan', '2026-12-05'), cats)
    expect(r.opening).toBe(1_075_000)
    expect(r.income).toBe(420_000)
    expect(r.expense).toBe(50_000)
    expect(r.closing).toBe(1_445_000)
    expect(r.rows.map((t) => t.date)).toEqual(['2026-12-01', '2026-12-01', '2026-12-18'])
    expect(r.byCategory[0]).toMatchObject({ type: 'in', name: 'Infak Jumat', total: 300_000 })
  })
  it('month boundary: the last day belongs to its own month', () => {
    const r = buildReport(ledger(), periodFor('bulanan', '2026-10-01'), cats)
    expect(r.income).toBe(1_000_000)
    expect(r.closing).toBe(1_000_000)
    const nov = buildReport(ledger(), periodFor('bulanan', '2026-11-01'), cats)
    expect(nov.opening).toBe(1_000_000)
  })
  it('category report lists one category but keeps the real cash position', () => {
    const r = buildReport(ledger(), periodFor('tahunan', '2026-01-01'), cats, 'infak-jumat')
    expect(r.rows).toHaveLength(2)
    expect(r.income).toBe(550_000)
    expect(r.expense).toBe(0)
    expect(r.closing).toBe(1_445_000)
  })
  it('daily report with no transactions', () => {
    const r = buildReport(ledger(), periodFor('harian', '2026-12-02'), cats)
    expect(r).toMatchObject({ opening: 1_325_000, income: 0, expense: 0, closing: 1_325_000 })
  })
  it('monthly series covers the last n months, including empty ones', () => {
    const s = monthlySeries(ledger(), '2026-12-18', 4)
    expect(s.map((m) => m.key)).toEqual(['2026-09', '2026-10', '2026-11', '2026-12'])
    expect(s[0]).toMatchObject({ income: 0, expense: 0 })
    expect(s[3]).toMatchObject({ income: 420_000, expense: 50_000 })
  })
})

describe('validation', () => {
  const base = tx('in', 10_000, '2026-12-18')
  it('rejects zero, negative, fractional and wrong-category amounts', () => {
    expect(validateTx(base, cats).ok).toBe(true)
    expect(validateTx({ ...base, amount: 0 }, cats).ok).toBe(false)
    expect(validateTx({ ...base, amount: -5 }, cats).ok).toBe(false)
    expect(validateTx({ ...base, amount: 10.5 }, cats).ok).toBe(false)
    expect(validateTx({ ...base, category: 'listrik' }, cats).ok).toBe(false)
    expect(validateTx({ ...base, category: 'nope' }, cats).ok).toBe(false)
    expect(validateTx({ ...base, date: '2026-02-30' }, cats).ok).toBe(false)
  })
  it('finds a likely double entry but not the record itself', () => {
    const l = ledger()
    const again = { ...l[1], id: 'new' }
    expect(findDuplicate(l, again)?.id).toBe(l[1].id)
    expect(findDuplicate(l, l[1])).toBeUndefined()
    expect(findDuplicate(l, { ...again, amount: 250_001 })).toBeUndefined()
  })
})

describe('filter and search', () => {
  const l = [
    ...ledger(),
    tx('in', 500_000, '2026-12-10', 'wakaf', { description: 'Wakaf karpet', donation: { kind: 'wakaf', anonymous: false, donorName: 'Pak Ahmad' } }),
  ]
  it('filters by type, date range, category and donation', () => {
    expect(filterTx(l, { type: 'out' }, cats)).toHaveLength(2)
    expect(filterTx(l, { from: '2026-12-01', to: '2026-12-31' }, cats)).toHaveLength(4)
    expect(filterTx(l, { category: 'kebersihan' }, cats)).toHaveLength(1)
    expect(filterTx(l, { donationOnly: true }, cats)).toHaveLength(1)
  })
  it('searches text, category names, donors and amounts', () => {
    expect(filterTx(l, { query: 'ahmad' }, cats)).toHaveLength(1)
    expect(filterTx(l, { query: 'listrik' }, cats)).toHaveLength(1)
    expect(filterTx(l, { query: 'Rp 175.000' }, cats)).toHaveLength(1)
  })
  it('sorts newest first', () => {
    expect(sortTx(l)[0].date).toBe('2026-12-18')
  })
})
