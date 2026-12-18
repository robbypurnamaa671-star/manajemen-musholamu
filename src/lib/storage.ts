// Local persistence. The whole data document is kept in one localStorage key, with a
// mirror copy of the last good save. Daily restore points go to IndexedDB (snapshots.ts).
// Everything read from storage or from a backup file passes through sanitize(), which
// repairs or drops broken records instead of crashing the app.
import { isISODate, todayISO } from './date'
import { DATA_VERSION, DEFAULT_PREFS, DEFAULT_PROFILE, DONATION_KINDS, builtInCategories, createEmptyData } from './defaults'
import { MAX_AMOUNT } from './money'
import type {
  Activity, AppData, Category, Condition, DonationInfo, Duty, DutyType, InventoryItem, InventoryLog, LogEntry,
  Maintenance, Note, Person, PinLock, Priority, Transaction, WorkStatus,
} from './types'
import { uid } from './util'

export const STORAGE_KEY = 'musholamu:data'
const BACKUP_KEY = STORAGE_KEY + ':backup'
const CORRUPT_KEY = STORAGE_KEY + ':corrupt'
export const APP_TAG = 'manajemen-musholamu'

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, max = 500, d = '') => (typeof v === 'string' ? v.slice(0, max) : d)
const time = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : Date.now())
const id = (v: unknown) => (typeof v === 'string' && v.trim() ? v.slice(0, 64) : uid())
const date = (v: unknown) => (isISODate(v) ? v : undefined)
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d)
const hhmm = (v: unknown) => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : '')
/** Whole Rupiah > 0, or undefined. Decimals in hand-edited files are rounded. */
const money = (v: unknown) => {
  const n = typeof v === 'number' ? Math.round(v) : NaN
  return Number.isSafeInteger(n) && n > 0 && n <= MAX_AMOUNT ? n : undefined
}
const optMoney = (v: unknown) => {
  const n = typeof v === 'number' ? Math.round(v) : NaN
  return Number.isSafeInteger(n) && n >= 0 && n <= MAX_AMOUNT ? n : undefined
}
const stamps = (r: Obj) => ({ id: id(r.id), createdAt: time(r.createdAt), updatedAt: time(r.updatedAt) })
const list = (v: unknown) => (Array.isArray(v) ? v : [])

function dedupe<T extends { id: string }>(items: (T | null)[]): T[] {
  const seen = new Set<string>()
  const out: T[] = []
  for (const x of items) {
    if (!x || seen.has(x.id)) continue
    seen.add(x.id)
    out.push(x)
  }
  return out
}

function cleanCategories(v: unknown): Category[] {
  const out = builtInCategories()
  for (const r of list(v)) {
    if (!isObj(r) || r.builtIn === true) continue
    const name = str(r.name, 40).trim()
    if (!name || typeof r.id !== 'string' || out.some((c) => c.id === r.id)) continue
    out.push({ id: r.id, name, type: r.type === 'out' ? 'out' : 'in', builtIn: false })
  }
  return out
}

function cleanDonation(v: unknown): DonationInfo | undefined {
  if (!isObj(v)) return undefined
  const anonymous = v.anonymous === true || !str(v.donorName).trim()
  return {
    kind: oneOf(v.kind, DONATION_KINDS.map((d) => d.id), 'infak'),
    anonymous,
    donorName: anonymous ? '' : str(v.donorName, 80).trim(),
  }
}

function cleanTx(r: unknown, cats: Category[]): Transaction | null {
  if (!isObj(r)) return null
  const amount = money(r.amount)
  const d = date(r.date)
  if (!amount || !d) return null
  const type = r.type === 'out' ? 'out' : 'in'
  const cat = cats.find((c) => c.id === r.category && c.type === type)
  const tx: Transaction = {
    ...stamps(r),
    type,
    amount,
    category: cat ? cat.id : type === 'in' ? 'lain-masuk' : 'lain-keluar',
    date: d,
    party: str(r.party, 120),
    description: str(r.description, 200),
    note: str(r.note, 1000),
  }
  if (type === 'in') {
    const dn = cleanDonation(r.donation)
    if (dn) tx.donation = dn
  }
  if (typeof r.maintenanceId === 'string') tx.maintenanceId = r.maintenanceId
  if (typeof r.activityId === 'string') tx.activityId = r.activityId
  return tx
}

const CONDITIONS: Condition[] = ['baik', 'perawatan', 'rusak-ringan', 'rusak-berat', 'tidak-tersedia']
function cleanItem(r: unknown): InventoryItem | null {
  if (!isObj(r)) return null
  const name = str(r.name, 80).trim()
  if (!name) return null
  const qty = typeof r.qty === 'number' && Number.isFinite(r.qty) ? Math.max(0, Math.min(1_000_000, Math.round(r.qty))) : 1
  return {
    ...stamps(r),
    name,
    category: str(r.category, 40) || 'Lainnya',
    qty,
    unit: str(r.unit, 20) || 'buah',
    condition: oneOf(r.condition, CONDITIONS, 'baik'),
    location: str(r.location, 80),
    acquiredDate: date(r.acquiredDate),
    source: str(r.source, 80),
    note: str(r.note, 1000),
  }
}

function cleanItemLog(r: unknown, itemIds: Set<string>): InventoryLog | null {
  if (!isObj(r) || typeof r.itemId !== 'string' || !itemIds.has(r.itemId)) return null
  return {
    id: id(r.id),
    itemId: r.itemId,
    date: date(r.date) ?? todayISO(),
    at: time(r.at),
    kind: oneOf(r.kind, ['tambah', 'ubah', 'perawatan'] as const, 'ubah'),
    text: str(r.text, 500) || 'Perubahan data',
  }
}

function cleanPerson(r: unknown): Person | null {
  if (!isObj(r)) return null
  const name = str(r.name, 80).trim()
  if (!name) return null
  return {
    ...stamps(r),
    name,
    role: str(r.role, 40) || 'relawan',
    phone: str(r.phone, 30),
    address: str(r.address, 200),
    startDate: date(r.startDate),
    active: r.active !== false,
    note: str(r.note, 500),
  }
}

const DUTY_TYPES: DutyType[] = ['imam', 'muazin', 'kebersihan', 'keamanan', 'kegiatan', 'harian', 'relawan']
function cleanDuty(r: unknown, personIds: Set<string>): Duty | null {
  if (!isObj(r)) return null
  const d = date(r.date)
  if (!d) return null
  const personId = typeof r.personId === 'string' && personIds.has(r.personId) ? r.personId : undefined
  const personName = str(r.personName, 80).trim()
  if (!personId && !personName) return null
  const done = r.done === true
  return {
    ...stamps(r),
    date: d,
    time: hhmm(r.time),
    dutyType: oneOf(r.dutyType, DUTY_TYPES, 'relawan'),
    personId,
    personName: personName || 'Petugas',
    task: str(r.task, 200),
    done,
    doneAt: done ? time(r.doneAt) : undefined,
    seriesId: typeof r.seriesId === 'string' ? r.seriesId : undefined,
  }
}

function cleanActivity(r: unknown): Activity | null {
  if (!isObj(r)) return null
  const name = str(r.name, 100).trim()
  const d = date(r.date)
  if (!name || !d) return null
  const status = oneOf(r.status, ['rencana', 'selesai', 'batal'] as const, 'rencana')
  return {
    ...stamps(r),
    name,
    kind: str(r.kind, 60) || 'Lainnya',
    date: d,
    time: hhmm(r.time),
    location: str(r.location, 100),
    pic: str(r.pic, 80),
    description: str(r.description, 1000),
    budget: money(r.budget),
    note: str(r.note, 1000),
    status,
    doneAt: status === 'selesai' ? time(r.doneAt) : undefined,
    result: str(r.result, 1000),
  }
}

function cleanMaintenance(r: unknown): Maintenance | null {
  if (!isObj(r)) return null
  const facility = str(r.facility, 80).trim()
  if (!facility) return null
  const status = oneOf<WorkStatus>(r.status, ['belum', 'proses', 'selesai', 'ditunda'], 'belum')
  return {
    ...stamps(r),
    facility,
    problem: str(r.problem, 1000),
    reportDate: date(r.reportDate) ?? todayISO(),
    priority: oneOf<Priority>(r.priority, ['rendah', 'sedang', 'tinggi', 'darurat'], 'sedang'),
    status,
    estCost: optMoney(r.estCost),
    actualCost: optMoney(r.actualCost),
    resolution: str(r.resolution, 1000),
    finishedDate: status === 'selesai' ? date(r.finishedDate) : undefined,
  }
}

function cleanNote(r: unknown): Note | null {
  if (!isObj(r)) return null
  const title = str(r.title, 120).trim()
  const body = str(r.body, 20000)
  if (!title && !body.trim()) return null
  return {
    ...stamps(r),
    title: title || 'Tanpa judul',
    category: str(r.category, 40) || 'Lainnya',
    body,
    date: date(r.date) ?? todayISO(),
    important: r.important === true,
  }
}

function cleanLog(r: unknown): LogEntry | null {
  if (!isObj(r) || typeof r.text !== 'string') return null
  return {
    id: id(r.id),
    at: time(r.at),
    area: oneOf(r.area, ['keuangan', 'inventaris', 'kegiatan', 'jadwal', 'pengurus', 'pemeliharaan', 'catatan', 'sistem'] as const, 'sistem'),
    text: r.text.slice(0, 200),
  }
}

function cleanPin(v: unknown): PinLock | undefined {
  if (!isObj(v)) return undefined
  if (typeof v.salt !== 'string' || typeof v.hash !== 'string' || !v.salt || !v.hash) return undefined
  const it = typeof v.iterations === 'number' && v.iterations >= 1000 ? Math.round(v.iterations) : 100_000
  const length = v.length === 4 || v.length === 5 || v.length === 6 ? v.length : 0
  return { salt: v.salt, hash: v.hash, iterations: it, length }
}

/** Validate and repair anything that claims to be app data. Throws if it is not recognisable. */
export function sanitize(raw: unknown): AppData {
  if (!isObj(raw)) throw new Error('Ini bukan file data Manajemen Musholamu.')
  const known = ['transactions', 'inventory', 'people', 'activities', 'duties', 'notes', 'maintenance']
  if (!isObj(raw.profile) && !known.some((k) => Array.isArray(raw[k]))) throw new Error('File ini tidak berisi data Manajemen Musholamu.')

  const p = isObj(raw.profile) ? raw.profile : {}
  const profile = {
    ...DEFAULT_PROFILE,
    name: str(p.name, 80),
    kind: str(p.kind, 40) || DEFAULT_PROFILE.kind,
    address: str(p.address, 200),
    city: str(p.city, 80),
    contact: str(p.contact, 80),
    note: str(p.note, 500),
  }

  const pr = isObj(raw.prefs) ? raw.prefs : {}
  const prefs = { ...DEFAULT_PREFS }
  prefs.theme = oneOf(pr.theme, ['system', 'light', 'dark'] as const, 'system')
  prefs.onboarded = pr.onboarded !== false
  prefs.pin = cleanPin(pr.pin)
  prefs.lockAfterSec = typeof pr.lockAfterSec === 'number' && pr.lockAfterSec >= 0 ? Math.min(3600, Math.round(pr.lockAfterSec)) : 60
  prefs.lastAutoSnapshot = date(pr.lastAutoSnapshot)
  prefs.backupNoticeSeen = pr.backupNoticeSeen === true
  prefs.lastExportAt = typeof pr.lastExportAt === 'number' ? pr.lastExportAt : undefined

  const categories = cleanCategories(raw.categories)
  const inventory = dedupe(list(raw.inventory).map(cleanItem))
  const itemIds = new Set(inventory.map((i) => i.id))
  const people = dedupe(list(raw.people).map(cleanPerson))
  const personIds = new Set(people.map((x) => x.id))

  return {
    version: DATA_VERSION,
    profile,
    prefs,
    categories,
    transactions: dedupe(list(raw.transactions).map((t) => cleanTx(t, categories))),
    inventory,
    inventoryLogs: dedupe(list(raw.inventoryLogs).map((l) => cleanItemLog(l, itemIds))),
    people,
    duties: dedupe(list(raw.duties).map((d) => cleanDuty(d, personIds))),
    activities: dedupe(list(raw.activities).map(cleanActivity)),
    maintenance: dedupe(list(raw.maintenance).map(cleanMaintenance)),
    notes: dedupe(list(raw.notes).map(cleanNote)),
    log: dedupe(list(raw.log).map(cleanLog)).slice(0, 200),
  }
}

export interface LoadResult {
  data: AppData
  recovered: 'none' | 'backup' | 'reset'
}

export function loadData(): LoadResult {
  let text: string | null = null
  try {
    text = localStorage.getItem(STORAGE_KEY)
  } catch {
    return { data: createEmptyData(), recovered: 'none' }
  }
  if (!text) return { data: createEmptyData(), recovered: 'none' }
  try {
    return { data: sanitize(JSON.parse(text)), recovered: 'none' }
  } catch {
    try {
      localStorage.setItem(CORRUPT_KEY, text)
    } catch { /* storage full */ }
    try {
      const b = localStorage.getItem(BACKUP_KEY)
      if (b) return { data: sanitize(JSON.parse(b)), recovered: 'backup' }
    } catch { /* fall through */ }
    return { data: createEmptyData(), recovered: 'reset' }
  }
}

let lastGood: string | null = null

export function saveData(data: AppData): boolean {
  try {
    const text = JSON.stringify(data)
    if (text === lastGood) return true
    localStorage.setItem(STORAGE_KEY, text)
    try {
      localStorage.setItem(BACKUP_KEY, text)
    } catch { /* the mirror is best effort */ }
    lastGood = text
    return true
  } catch {
    return false
  }
}

export function clearAllStorage() {
  for (const k of [STORAGE_KEY, BACKUP_KEY, CORRUPT_KEY]) {
    try {
      localStorage.removeItem(k)
    } catch { /* ignore */ }
  }
  lastGood = null
}

/** Backup file contents. The PIN is left out so a shared backup never carries it. */
export function exportPayload(data: AppData) {
  const { pin: _pin, ...prefs } = data.prefs
  return JSON.stringify({ app: APP_TAG, exportedAt: new Date().toISOString(), ...data, prefs }, null, 2)
}

export function parseImport(text: string): AppData {
  let raw: unknown
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('File bukan JSON yang valid.')
  }
  return sanitize(raw)
}
