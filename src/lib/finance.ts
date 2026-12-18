// ALL money calculations live here, so the dashboard, the finance page and every report
// use the same numbers. Balances are never stored: they are always derived from the
// transactions that currently exist, so editing or deleting a transaction updates them.
import { addDays, addMonths, isISODate, monthEnd, monthKey, monthStart, weekStart, MONTHS } from './date'
import { MAX_AMOUNT, amountError, AMOUNT_ERROR_TEXT } from './money'
import type { Category, ISODate, Transaction, TxType } from './types'

export interface Totals {
  income: number
  expense: number
  balance: number
  count: number
}

export function totals(txs: readonly Transaction[]): Totals {
  let income = 0
  let expense = 0
  for (const t of txs) {
    if (t.type === 'in') income += t.amount
    else expense += t.amount
  }
  return { income, expense, balance: income - expense, count: txs.length }
}

export const inRange = (t: Transaction, from: ISODate, to: ISODate) => t.date >= from && t.date <= to

/** Cash balance at the end of a day (every transaction dated on or before it). */
export function balanceAt(txs: readonly Transaction[], date: ISODate): number {
  let b = 0
  for (const t of txs) if (t.date <= date) b += t.type === 'in' ? t.amount : -t.amount
  return b
}

/** Newest first; same day: latest entered first. */
export function sortTx(txs: readonly Transaction[]): Transaction[] {
  return [...txs].sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1))
}

// ---------- periods ----------

export type PeriodKind = 'harian' | 'mingguan' | 'bulanan' | 'tahunan' | 'kustom'

export interface Period {
  kind: PeriodKind
  from: ISODate
  to: ISODate
  label: string
}

export function periodFor(kind: PeriodKind, anchor: ISODate, customTo?: ISODate): Period {
  const [y, m, d] = anchor.split('-').map(Number)
  switch (kind) {
    case 'harian':
      return { kind, from: anchor, to: anchor, label: `${d} ${MONTHS[m - 1]} ${y}` }
    case 'mingguan': {
      const from = weekStart(anchor)
      const to = addDays(from, 6)
      return { kind, from, to, label: `${rangeLabel(from, to)}` }
    }
    case 'bulanan':
      return { kind, from: monthStart(anchor), to: monthEnd(anchor), label: `${MONTHS[m - 1]} ${y}` }
    case 'tahunan':
      return { kind, from: `${y}-01-01`, to: `${y}-12-31`, label: `Tahun ${y}` }
    case 'kustom': {
      const to = customTo && isISODate(customTo) && customTo >= anchor ? customTo : anchor
      return { kind, from: anchor, to, label: rangeLabel(anchor, to) }
    }
  }
}

export function shiftPeriod(p: Period, dir: -1 | 1): Period {
  switch (p.kind) {
    case 'harian':
      return periodFor('harian', addDays(p.from, dir))
    case 'mingguan':
      return periodFor('mingguan', addDays(p.from, 7 * dir))
    case 'bulanan':
      return periodFor('bulanan', addMonths(p.from, dir))
    case 'tahunan':
      return periodFor('tahunan', `${Number(p.from.slice(0, 4)) + dir}-01-01`)
    case 'kustom':
      return p
  }
}

function rangeLabel(from: ISODate, to: ISODate): string {
  const [y1, m1, d1] = from.split('-').map(Number)
  const [y2, m2, d2] = to.split('-').map(Number)
  if (from === to) return `${d1} ${MONTHS[m1 - 1]} ${y1}`
  if (y1 === y2 && m1 === m2) return `${d1}–${d2} ${MONTHS[m1 - 1]} ${y1}`
  if (y1 === y2) return `${d1} ${MONTHS[m1 - 1]} – ${d2} ${MONTHS[m2 - 1]} ${y1}`
  return `${d1} ${MONTHS[m1 - 1]} ${y1} – ${d2} ${MONTHS[m2 - 1]} ${y2}`
}

// ---------- reports ----------

export interface CategoryLine {
  id: string
  name: string
  type: TxType
  total: number
  count: number
}

export interface Report {
  period: Period
  opening: number // saldo awal: everything before the period
  income: number
  expense: number
  closing: number // saldo akhir = opening + income - expense
  rows: Transaction[] // oldest first, for a ledger
  byCategory: CategoryLine[]
}

export function buildReport(all: readonly Transaction[], period: Period, categories: readonly Category[], categoryId?: string): Report {
  const pick = (t: Transaction) => !categoryId || t.category === categoryId
  let opening = 0
  for (const t of all) if (t.date < period.from) opening += t.type === 'in' ? t.amount : -t.amount
  const rows = all
    .filter((t) => inRange(t, period.from, period.to) && pick(t))
    .sort((a, b) => (a.date === b.date ? a.createdAt - b.createdAt : a.date < b.date ? -1 : 1))
  // A category report shows the cash position of the whole kas, but only lists that category.
  const inPeriod = all.filter((t) => inRange(t, period.from, period.to))
  const tAll = totals(inPeriod)
  const tRows = totals(rows)
  return {
    period,
    opening,
    income: tRows.income,
    expense: tRows.expense,
    closing: opening + tAll.income - tAll.expense,
    rows,
    byCategory: groupByCategory(rows, categories),
  }
}

export function groupByCategory(txs: readonly Transaction[], categories: readonly Category[]): CategoryLine[] {
  const map = new Map<string, CategoryLine>()
  for (const t of txs) {
    const key = t.type + ':' + t.category
    let line = map.get(key)
    if (!line) {
      line = { id: t.category, name: categoryName(categories, t.category), type: t.type, total: 0, count: 0 }
      map.set(key, line)
    }
    line.total += t.amount
    line.count++
  }
  return [...map.values()].sort((a, b) => (a.type === b.type ? b.total - a.total : a.type === 'in' ? -1 : 1))
}

export function categoryName(categories: readonly Category[], id: string): string {
  return categories.find((c) => c.id === id)?.name ?? 'Tanpa kategori'
}

/** Income and expense for each of the last `n` months ending with the month of `end`. */
export function monthlySeries(txs: readonly Transaction[], end: ISODate, n = 6) {
  const keys: string[] = []
  for (let i = n - 1; i >= 0; i--) keys.push(monthKey(addMonths(monthStart(end), -i)))
  const map = new Map(keys.map((k) => [k, { key: k, income: 0, expense: 0 }]))
  for (const t of txs) {
    const row = map.get(monthKey(t.date))
    if (!row) continue
    if (t.type === 'in') row.income += t.amount
    else row.expense += t.amount
  }
  return keys.map((k) => map.get(k)!)
}

// ---------- validation ----------

export type Check = { ok: true } | { ok: false; message: string }

export function validateTx(tx: Transaction, categories: readonly Category[]): Check {
  const e = amountError(tx.amount)
  if (e) return { ok: false, message: AMOUNT_ERROR_TEXT[e] }
  if (!Number.isSafeInteger(tx.amount) || tx.amount > MAX_AMOUNT) return { ok: false, message: 'Nominal harus bilangan bulat Rupiah.' }
  if (!isISODate(tx.date)) return { ok: false, message: 'Tanggal tidak valid.' }
  const cat = categories.find((c) => c.id === tx.category)
  if (!cat) return { ok: false, message: 'Pilih kategori terlebih dahulu.' }
  if (cat.type !== tx.type) return { ok: false, message: 'Kategori tidak sesuai dengan jenis transaksi.' }
  return { ok: true }
}

/**
 * An existing transaction that looks like the same entry typed twice: same type, amount,
 * date and category, and the same description/party. Used to ask before saving a double.
 */
export function findDuplicate(all: readonly Transaction[], tx: Transaction): Transaction | undefined {
  const norm = (s: string) => s.trim().toLowerCase()
  return all.find(
    (t) =>
      t.id !== tx.id &&
      t.type === tx.type &&
      t.amount === tx.amount &&
      t.date === tx.date &&
      t.category === tx.category &&
      norm(t.description) === norm(tx.description) &&
      norm(t.party) === norm(tx.party),
  )
}

/** Insert or replace by id: saving the same transaction twice can never count it twice. */
export function upsertTx(all: readonly Transaction[], tx: Transaction): Transaction[] {
  const i = all.findIndex((t) => t.id === tx.id)
  if (i === -1) return [...all, tx]
  const out = all.slice()
  out[i] = tx
  return out
}

export const removeTx = (all: readonly Transaction[], id: string) => all.filter((t) => t.id !== id)

// ---------- search & filter ----------

export interface TxFilter {
  type?: TxType | 'all'
  from?: ISODate
  to?: ISODate
  category?: string
  query?: string
  donationOnly?: boolean
}

export function filterTx(all: readonly Transaction[], f: TxFilter, categories: readonly Category[]): Transaction[] {
  const q = f.query?.trim().toLowerCase() ?? ''
  const amountQ = q.replace(/^rp\s*/, '').replace(/[.\s]/g, '')
  return sortTx(
    all.filter((t) => {
      if (f.type && f.type !== 'all' && t.type !== f.type) return false
      if (f.from && t.date < f.from) return false
      if (f.to && t.date > f.to) return false
      if (f.category && t.category !== f.category) return false
      if (f.donationOnly && !t.donation) return false
      if (!q) return true
      const hay = [t.description, t.party, t.note, categoryName(categories, t.category), t.donation?.donorName ?? ''].join(' ').toLowerCase()
      if (hay.includes(q)) return true
      return /^\d{3,}$/.test(amountQ) && String(t.amount).includes(amountQ)
    }),
  )
}
