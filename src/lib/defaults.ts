// Built-in lists, labels and the empty data document.
import type { AppData, Category, Condition, DonationKind, DutyType, Priority, Prefs, Profile, WorkStatus } from './types'

export const DATA_VERSION = 1

export const INCOME_CATEGORIES: [string, string][] = [
  ['infak-harian', 'Infak harian'],
  ['infak-jumat', 'Infak Jumat'],
  ['kotak-amal', 'Infak kotak amal'],
  ['sedekah', 'Sedekah jamaah'],
  ['donasi', 'Donasi masyarakat'],
  ['sumbangan-kegiatan', 'Sumbangan kegiatan'],
  ['wakaf', 'Wakaf uang'],
  ['bantuan', 'Bantuan masyarakat'],
  ['saldo-awal', 'Saldo awal kas'],
  ['lain-masuk', 'Pemasukan lainnya'],
]

export const EXPENSE_CATEGORIES: [string, string][] = [
  ['listrik', 'Listrik'],
  ['air', 'Air'],
  ['kebersihan', 'Kebersihan'],
  ['perawatan', 'Perawatan bangunan'],
  ['perlengkapan', 'Perlengkapan ibadah'],
  ['honor', 'Honorarium petugas'],
  ['kegiatan', 'Kegiatan keagamaan'],
  ['konsumsi', 'Konsumsi'],
  ['perbaikan', 'Perbaikan fasilitas'],
  ['lain-keluar', 'Pengeluaran lainnya'],
]

export function builtInCategories(): Category[] {
  return [
    ...INCOME_CATEGORIES.map(([id, name]) => ({ id, name, type: 'in' as const, builtIn: true })),
    ...EXPENSE_CATEGORIES.map(([id, name]) => ({ id, name, type: 'out' as const, builtIn: true })),
  ]
}

export const DONATION_KINDS: { id: DonationKind; label: string; category: string }[] = [
  { id: 'infak', label: 'Infak', category: 'donasi' },
  { id: 'sedekah', label: 'Sedekah', category: 'sedekah' },
  { id: 'wakaf', label: 'Wakaf', category: 'wakaf' },
  { id: 'kegiatan', label: 'Bantuan kegiatan', category: 'sumbangan-kegiatan' },
  { id: 'pembangunan', label: 'Bantuan pembangunan', category: 'bantuan' },
  { id: 'perlengkapan', label: 'Bantuan perlengkapan', category: 'bantuan' },
]
export const donationLabel = (k: DonationKind) => DONATION_KINDS.find((d) => d.id === k)?.label ?? 'Donasi'

export const MUSHOLA_KINDS = ['Perumahan', 'Kampung', 'Perkantoran', 'Sekolah', 'Pesantren', 'Komunitas', 'Lainnya']

export const INVENTORY_CATEGORIES = [
  'Perlengkapan sholat',
  'Al-Qur\'an & buku',
  'Elektronik',
  'Perabot',
  'Kebersihan',
  'Dapur & konsumsi',
  'Lainnya',
]

export const INVENTORY_EXAMPLES: { name: string; category: string; unit: string }[] = [
  { name: 'Karpet sajadah', category: 'Perlengkapan sholat', unit: 'gulung' },
  { name: 'Mukena', category: 'Perlengkapan sholat', unit: 'stel' },
  { name: 'Sarung', category: 'Perlengkapan sholat', unit: 'helai' },
  { name: 'Al-Qur\'an', category: 'Al-Qur\'an & buku', unit: 'buah' },
  { name: 'Buku Iqra', category: 'Al-Qur\'an & buku', unit: 'buah' },
  { name: 'Sound system', category: 'Elektronik', unit: 'set' },
  { name: 'Mikrofon', category: 'Elektronik', unit: 'buah' },
  { name: 'Kipas angin', category: 'Elektronik', unit: 'buah' },
  { name: 'AC', category: 'Elektronik', unit: 'unit' },
  { name: 'Jam digital', category: 'Elektronik', unit: 'buah' },
  { name: 'Lemari', category: 'Perabot', unit: 'buah' },
  { name: 'Meja', category: 'Perabot', unit: 'buah' },
  { name: 'Kursi', category: 'Perabot', unit: 'buah' },
  { name: 'Sapu & pel', category: 'Kebersihan', unit: 'set' },
]

export const CONDITIONS: { id: Condition; label: string; tone: 'accent' | 'warn' | 'danger' | 'muted' }[] = [
  { id: 'baik', label: 'Baik', tone: 'accent' },
  { id: 'perawatan', label: 'Perlu perawatan', tone: 'warn' },
  { id: 'rusak-ringan', label: 'Rusak ringan', tone: 'warn' },
  { id: 'rusak-berat', label: 'Rusak berat', tone: 'danger' },
  { id: 'tidak-tersedia', label: 'Tidak tersedia', tone: 'muted' },
]
export const conditionOf = (c: Condition) => CONDITIONS.find((x) => x.id === c) ?? CONDITIONS[0]

export const ROLES: [string, string][] = [
  ['ketua', 'Ketua takmir'],
  ['wakil', 'Wakil ketua'],
  ['sekretaris', 'Sekretaris'],
  ['bendahara', 'Bendahara'],
  ['ibadah', 'Seksi ibadah'],
  ['kebersihan', 'Seksi kebersihan'],
  ['perlengkapan', 'Seksi perlengkapan'],
  ['kegiatan', 'Seksi kegiatan'],
  ['imam', 'Imam'],
  ['muazin', 'Muazin'],
  ['relawan', 'Relawan'],
]
export const roleLabel = (id: string) => ROLES.find(([r]) => r === id)?.[1] ?? id

export const DUTY_TYPES: { id: DutyType; label: string }[] = [
  { id: 'imam', label: 'Imam' },
  { id: 'muazin', label: 'Muazin' },
  { id: 'kebersihan', label: 'Petugas kebersihan' },
  { id: 'keamanan', label: 'Petugas keamanan' },
  { id: 'kegiatan', label: 'Petugas kegiatan' },
  { id: 'harian', label: 'Pengurus harian' },
  { id: 'relawan', label: 'Relawan lainnya' },
]
export const dutyLabel = (t: DutyType) => DUTY_TYPES.find((d) => d.id === t)?.label ?? t

export const PRAYERS = ['Subuh', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya', 'Jumat']

export const ACTIVITY_KINDS = [
  'Pengajian rutin',
  'Kajian setelah Subuh',
  'Kajian malam Jumat',
  'Tadarus Al-Qur\'an',
  'Kegiatan Ramadan',
  'Buka puasa bersama',
  'Santunan anak yatim',
  'Peringatan hari besar Islam',
  'Kegiatan sosial',
  'Gotong royong',
  'Rapat pengurus',
  'Lainnya',
]

export const PRIORITIES: { id: Priority; label: string; tone: 'muted' | 'accent' | 'warn' | 'danger' }[] = [
  { id: 'rendah', label: 'Rendah', tone: 'muted' },
  { id: 'sedang', label: 'Sedang', tone: 'accent' },
  { id: 'tinggi', label: 'Tinggi', tone: 'warn' },
  { id: 'darurat', label: 'Darurat', tone: 'danger' },
]
export const priorityOf = (p: Priority) => PRIORITIES.find((x) => x.id === p) ?? PRIORITIES[1]

export const WORK_STATUSES: { id: WorkStatus; label: string; tone: 'muted' | 'accent' | 'warn' | 'gold' }[] = [
  { id: 'belum', label: 'Belum dikerjakan', tone: 'warn' },
  { id: 'proses', label: 'Sedang dikerjakan', tone: 'gold' },
  { id: 'selesai', label: 'Selesai', tone: 'accent' },
  { id: 'ditunda', label: 'Ditunda', tone: 'muted' },
]
export const workStatusOf = (s: WorkStatus) => WORK_STATUSES.find((x) => x.id === s) ?? WORK_STATUSES[0]

export const FACILITY_EXAMPLES = [
  'Atap',
  'Keran air / tempat wudhu',
  'Toilet',
  'Instalasi listrik',
  'Karpet',
  'AC',
  'Sound system',
  'Cat bangunan',
]

export const NOTE_CATEGORIES = ['Rapat pengurus', 'Hasil musyawarah', 'Catatan kegiatan', 'Dokumen', 'Informasi operasional', 'Lainnya']

export const DEFAULT_PROFILE: Profile = { name: '', kind: 'Perumahan', address: '', city: '', contact: '', note: '' }

export const DEFAULT_PREFS: Prefs = {
  theme: 'system',
  onboarded: false,
  lockAfterSec: 60,
  backupNoticeSeen: false,
}

export function createEmptyData(): AppData {
  return {
    version: DATA_VERSION,
    profile: { ...DEFAULT_PROFILE },
    prefs: { ...DEFAULT_PREFS },
    categories: builtInCategories(),
    transactions: [],
    inventory: [],
    inventoryLogs: [],
    people: [],
    duties: [],
    activities: [],
    maintenance: [],
    notes: [],
    log: [],
  }
}
