// Data model. Everything is stored on the device in one JSON document (see storage.ts).
// Amounts are whole Rupiah (integers). Dates are local calendar dates 'YYYY-MM-DD'.

export type ISODate = string
export type Theme = 'system' | 'light' | 'dark'

export interface Stamped {
  id: string
  createdAt: number
  updatedAt: number
}

export interface Profile {
  name: string
  kind: string // perumahan, kampung, perkantoran, sekolah, pesantren, komunitas, lainnya
  address: string
  city: string
  contact: string
  note: string
}

export type TxType = 'in' | 'out'

export type DonationKind = 'infak' | 'sedekah' | 'wakaf' | 'kegiatan' | 'pembangunan' | 'perlengkapan'

/** Donor details on an income transaction. Only what administration needs. */
export interface DonationInfo {
  kind: DonationKind
  anonymous: boolean
  donorName: string // empty when anonymous
}

export interface Transaction extends Stamped {
  type: TxType
  amount: number
  category: string // category id
  date: ISODate
  party: string // sumber (income) or penerima / tujuan (expense)
  description: string
  note: string
  donation?: DonationInfo
  maintenanceId?: string
  activityId?: string
}

export interface Category {
  id: string
  type: TxType
  name: string
  builtIn: boolean
}

export type Condition = 'baik' | 'perawatan' | 'rusak-ringan' | 'rusak-berat' | 'tidak-tersedia'

export interface InventoryItem extends Stamped {
  name: string
  category: string
  qty: number
  unit: string
  condition: Condition
  location: string
  acquiredDate?: ISODate
  source: string
  note: string
}

export type InventoryLogKind = 'tambah' | 'ubah' | 'perawatan'

export interface InventoryLog {
  id: string
  itemId: string
  date: ISODate
  at: number
  kind: InventoryLogKind
  text: string
}

export interface Person extends Stamped {
  name: string
  role: string // jabatan id
  phone: string
  address: string
  startDate?: ISODate
  active: boolean
  note: string
}

export type DutyType = 'imam' | 'muazin' | 'kebersihan' | 'keamanan' | 'kegiatan' | 'harian' | 'relawan'

export interface Duty extends Stamped {
  date: ISODate
  time: string // HH:MM or ''
  dutyType: DutyType
  personId?: string
  personName: string
  task: string
  done: boolean
  doneAt?: number
  seriesId?: string
}

export type ActivityStatus = 'rencana' | 'selesai' | 'batal'

export interface Activity extends Stamped {
  name: string
  kind: string
  date: ISODate
  time: string
  location: string
  pic: string // penanggung jawab
  description: string
  budget?: number
  note: string
  status: ActivityStatus
  doneAt?: number
  result: string
}

export type Priority = 'rendah' | 'sedang' | 'tinggi' | 'darurat'
export type WorkStatus = 'belum' | 'proses' | 'selesai' | 'ditunda'

export interface Maintenance extends Stamped {
  facility: string
  problem: string
  reportDate: ISODate
  priority: Priority
  status: WorkStatus
  estCost?: number
  actualCost?: number
  resolution: string
  finishedDate?: ISODate
}

export interface Note extends Stamped {
  title: string
  category: string
  body: string
  date: ISODate
  important: boolean
}

export interface LogEntry {
  id: string
  at: number
  area: 'keuangan' | 'inventaris' | 'kegiatan' | 'jadwal' | 'pengurus' | 'pemeliharaan' | 'catatan' | 'sistem'
  text: string
}

export interface PinLock {
  salt: string
  hash: string
  iterations: number
  length: number
}

export interface Prefs {
  theme: Theme
  onboarded: boolean
  pin?: PinLock
  lockAfterSec: number // re-lock after the app was in the background this long
  lastAutoSnapshot?: ISODate
  backupNoticeSeen: boolean
  lastExportAt?: number
}

export interface AppData {
  version: number
  profile: Profile
  prefs: Prefs
  categories: Category[]
  transactions: Transaction[]
  inventory: InventoryItem[]
  inventoryLogs: InventoryLog[]
  people: Person[]
  duties: Duty[]
  activities: Activity[]
  maintenance: Maintenance[]
  notes: Note[]
  log: LogEntry[]
}
