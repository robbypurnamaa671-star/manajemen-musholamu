// A tiny global store with autosave. Components read it with useData(); every change goes
// through the actions below. Money rules are checked in finance.ts before anything is saved.
import { useSyncExternalStore } from 'react'
import { createEmptyData } from './defaults'
import { findDuplicate, removeTx, upsertTx, validateTx, type Check } from './finance'
import { rp } from './money'
import { clearAllStorage, loadData, saveData } from './storage'
import type { AppData, LogEntry, Prefs, Profile, Transaction } from './types'
import { uid } from './util'

const initial = loadData()
let state: AppData = initial.data
export const startupRecovery = initial.recovered
if (startupRecovery === 'backup') saveData(state)

const listeners = new Set<() => void>()
let saveTimer: ReturnType<typeof setTimeout> | undefined
let saveFailed = false

function emit() {
  listeners.forEach((l) => l())
}

export function flushSave() {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = undefined
  const ok = saveData(state)
  if (ok !== !saveFailed) {
    saveFailed = !ok
    emit()
  }
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(flushSave, 150)
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushSave)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flushSave())
}

export function getData() {
  return state
}

export function setData(updater: (d: AppData) => AppData) {
  state = updater(state)
  scheduleSave()
  emit()
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useData(): AppData {
  return useSyncExternalStore(subscribe, () => state)
}

export function useSaveFailed() {
  return useSyncExternalStore(subscribe, () => saveFailed)
}

function withLog(d: AppData, area: LogEntry['area'], text: string): AppData {
  return { ...d, log: [{ id: uid(), at: Date.now(), area, text }, ...d.log].slice(0, 200) }
}

export function setPrefs(patch: Partial<Prefs>) {
  setData((d) => ({ ...d, prefs: { ...d.prefs, ...patch } }))
}

export function saveProfile(p: Profile) {
  setData((d) => withLog({ ...d, profile: { ...p, name: p.name.trim() } }, 'sistem', 'Profil mushola diperbarui'))
}

// ---------- generic records ----------

type Coll = 'inventory' | 'people' | 'duties' | 'activities' | 'maintenance' | 'notes'
type Item<K extends Coll> = AppData[K][number]

export function upsert<K extends Coll>(coll: K, item: Item<K>, log?: { area: LogEntry['area']; text: string }) {
  const stamped = { ...item, updatedAt: Date.now() }
  setData((d) => {
    const arr = d[coll] as Item<K>[]
    const i = arr.findIndex((x) => x.id === item.id)
    const next = i === -1 ? [stamped, ...arr] : arr.map((x, j) => (j === i ? stamped : x))
    const nd = { ...d, [coll]: next } as AppData
    return log ? withLog(nd, log.area, log.text) : nd
  })
}

export function removeRecord<K extends Coll>(coll: K, id: string, log?: { area: LogEntry['area']; text: string }) {
  setData((d) => {
    let nd = { ...d, [coll]: (d[coll] as Item<K>[]).filter((x) => x.id !== id) } as AppData
    if (coll === 'inventory') nd = { ...nd, inventoryLogs: nd.inventoryLogs.filter((l) => l.itemId !== id) }
    if (coll === 'people') nd = { ...nd, duties: nd.duties.map((x) => (x.personId === id ? { ...x, personId: undefined } : x)) }
    if (coll === 'maintenance') nd = { ...nd, transactions: nd.transactions.map((t) => (t.maintenanceId === id ? { ...t, maintenanceId: undefined } : t)) }
    if (coll === 'activities') nd = { ...nd, transactions: nd.transactions.map((t) => (t.activityId === id ? { ...t, activityId: undefined } : t)) }
    return log ? withLog(nd, log.area, log.text) : nd
  })
}

export function addInventoryLog(itemId: string, kind: 'tambah' | 'ubah' | 'perawatan', text: string, date: string) {
  setData((d) => ({ ...d, inventoryLogs: [{ id: uid(), itemId, kind, text, date, at: Date.now() }, ...d.inventoryLogs] }))
}

export function removeInventoryLog(id: string) {
  setData((d) => ({ ...d, inventoryLogs: d.inventoryLogs.filter((l) => l.id !== id) }))
}

export function log(area: LogEntry['area'], text: string) {
  setData((d) => withLog(d, area, text))
}

// ---------- transactions ----------

export type SaveTxResult = Check | { ok: false; duplicate: Transaction; message: string }

/** Insert or update by id. Asks (via the result) before saving a likely double entry. */
export function saveTx(tx: Transaction, opts: { allowDuplicate?: boolean } = {}): SaveTxResult {
  const r = validateTx(tx, state.categories)
  if (!r.ok) return r
  if (!opts.allowDuplicate) {
    const dup = findDuplicate(state.transactions, tx)
    if (dup) return { ok: false, duplicate: dup, message: 'Transaksi yang sama persis sudah tercatat.' }
  }
  const isNew = !state.transactions.some((t) => t.id === tx.id)
  const stamped: Transaction = {
    ...tx,
    party: tx.party.trim(),
    description: tx.description.trim(),
    note: tx.note.trim(),
    updatedAt: Date.now(),
  }
  if (stamped.donation?.anonymous) stamped.donation = { ...stamped.donation, donorName: '' }
  const verb = isNew ? (tx.type === 'in' ? 'Pemasukan' : 'Pengeluaran') + ' dicatat' : 'Transaksi diubah'
  setData((d) => withLog({ ...d, transactions: upsertTx(d.transactions, stamped) }, 'keuangan', `${verb}: ${rp(tx.amount)}${tx.description ? ' · ' + tx.description.trim() : ''}`))
  return { ok: true }
}

export function deleteTx(id: string) {
  const tx = state.transactions.find((t) => t.id === id)
  if (!tx) return
  setData((d) => withLog({ ...d, transactions: removeTx(d.transactions, id) }, 'keuangan', `Transaksi dihapus: ${rp(tx.amount)}${tx.description ? ' · ' + tx.description : ''}`))
}

export function restoreTx(tx: Transaction) {
  if (state.transactions.some((t) => t.id === tx.id)) return
  setData((d) => withLog({ ...d, transactions: [...d.transactions, tx] }, 'keuangan', `Transaksi dikembalikan: ${rp(tx.amount)}`))
}

export function addCategory(type: 'in' | 'out', name: string): Check {
  const n = name.trim()
  if (!n) return { ok: false, message: 'Nama kategori belum diisi.' }
  if (state.categories.some((c) => c.type === type && c.name.toLowerCase() === n.toLowerCase())) return { ok: false, message: 'Kategori itu sudah ada.' }
  setData((d) => ({ ...d, categories: [...d.categories, { id: 'k-' + uid().slice(0, 8), type, name: n.slice(0, 40), builtIn: false }] }))
  return { ok: true }
}

export function removeCategory(id: string): Check {
  const c = state.categories.find((x) => x.id === id)
  if (!c || c.builtIn) return { ok: false, message: 'Kategori bawaan tidak bisa dihapus.' }
  const used = state.transactions.filter((t) => t.category === id).length
  if (used) return { ok: false, message: `Kategori ini dipakai ${used} transaksi. Pindahkan transaksinya dulu.` }
  setData((d) => ({ ...d, categories: d.categories.filter((x) => x.id !== id) }))
  return { ok: true }
}

// ---------- whole data ----------

/** Replace everything with restored data, keeping this device's PIN and theme. */
export function replaceAll(data: AppData) {
  const keepPin = state.prefs.pin
  setData(() => withLog({ ...data, prefs: { ...data.prefs, pin: keepPin, onboarded: true } }, 'sistem', 'Data dipulihkan dari cadangan'))
  flushSave()
}

export function deleteEverything() {
  clearAllStorage()
  const keep = state.prefs
  const fresh = createEmptyData()
  setData(() => ({ ...fresh, prefs: { ...fresh.prefs, theme: keep.theme } }))
  flushSave()
}
