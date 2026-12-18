// Turns a finance report into a PDF (for printing / sharing with jamaah) and CSV files.
import { fmtDate, todayISO } from './date'
import { donationLabel, roleLabel } from './defaults'
import { categoryName, type Report } from './finance'
import { rp } from './money'
import { A4, PdfDoc, fit, wrap } from './pdf'
import type { AppData, Transaction } from './types'

const GREEN = '#14532d'
const MUTED = '#5b6b61'
const LINE = '#d6dfd9'
const IN = '#047857'
const OUT = '#b45309'

const KIND_TITLE: Record<string, string> = {
  harian: 'Laporan Keuangan Harian',
  mingguan: 'Laporan Keuangan Mingguan',
  bulanan: 'Laporan Keuangan Bulanan',
  tahunan: 'Laporan Keuangan Tahunan',
  kustom: 'Laporan Keuangan',
}

export function reportTitle(r: Report, categoryLabel?: string) {
  return categoryLabel ? `Laporan Kategori: ${categoryLabel}` : KIND_TITLE[r.period.kind]
}

export function reportFileBase(data: AppData, r: Report) {
  const name = (data.profile.name || 'mushola').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `laporan-${name}-${r.period.from}${r.period.to !== r.period.from ? '_' + r.period.to : ''}`
}

function txLabel(t: Transaction, data: AppData) {
  const parts = [t.description || categoryName(data.categories, t.category)]
  if (t.party) parts.push(t.type === 'in' ? `dari ${t.party}` : `kepada ${t.party}`)
  if (t.donation) parts.push(t.donation.anonymous ? `(${donationLabel(t.donation.kind)}, hamba Allah)` : `(${donationLabel(t.donation.kind)}: ${t.donation.donorName})`)
  return parts.join(' ')
}

export function buildReportPdf(data: AppData, r: Report, categoryLabel?: string): Uint8Array {
  const title = reportTitle(r, categoryLabel)
  const doc = new PdfDoc(`${title} - ${data.profile.name || 'Mushola'}`)
  const M = 40
  const right = A4.w - M
  const bottom = A4.h - 60
  let y = 0

  const header = (first: boolean) => {
    y = M + 6
    doc.text(M, y, data.profile.name || 'Mushola', { size: first ? 16 : 11, bold: true, color: GREEN })
    if (first) {
      const addr = [data.profile.address, data.profile.city].filter(Boolean).join(', ')
      if (addr) {
        y += 15
        doc.text(M, y, fit(addr, 9.5, right - M), { size: 9.5, color: MUTED })
      }
      y += 10
      doc.rect(M, y, right - M, 2, GREEN)
      y += 26
      doc.text(M, y, title, { size: 14, bold: true })
      y += 16
      doc.text(M, y, `Periode: ${r.period.label}`, { size: 10, color: MUTED })
      y += 18
    } else {
      doc.text(right, y, `${title} · ${r.period.label}`, { size: 9, color: MUTED, align: 'right' })
      y += 8
      doc.line(M, y, right, y, LINE)
      y += 16
    }
  }
  header(true)

  // summary boxes
  const boxes: [string, number, string][] = [
    ['Saldo awal', r.opening, '#111111'],
    [categoryLabel ? 'Pemasukan kategori' : 'Total pemasukan', r.income, IN],
    [categoryLabel ? 'Pengeluaran kategori' : 'Total pengeluaran', r.expense, OUT],
    [categoryLabel ? 'Saldo akhir kas' : 'Saldo akhir', r.closing, GREEN],
  ]
  const gap = 8
  const bw = (right - M - gap * 3) / 4
  boxes.forEach(([label, v, color], i) => {
    const x = M + i * (bw + gap)
    doc.rect(x, y, bw, 46, '#f3f7f4', LINE)
    doc.text(x + 8, y + 16, label, { size: 8.5, color: MUTED })
    doc.text(x + 8, y + 34, fit(rp(v), 12, bw - 14, true), { size: 12, bold: true, color })
  })
  y += 62
  if (categoryLabel) {
    doc.text(M, y, 'Saldo awal dan saldo akhir adalah posisi kas mushola secara keseluruhan.', { size: 8.5, color: MUTED })
    y += 16
  }

  const ensure = (h: number, onNew?: () => void) => {
    if (y + h > bottom) {
      doc.addPage()
      header(false)
      onNew?.()
    }
  }

  // category summary
  if (r.byCategory.length) {
    doc.text(M, y, 'Ringkasan per kategori', { size: 11, bold: true })
    y += 8
    for (const c of r.byCategory) {
      ensure(18)
      y += 15
      doc.text(M + 4, y, `${c.type === 'in' ? 'Pemasukan' : 'Pengeluaran'} · ${c.name}`, { size: 9.5 })
      doc.text(right - 120, y, `${c.count} transaksi`, { size: 9, color: MUTED, align: 'right' })
      doc.text(right - 4, y, rp(c.total), { size: 9.5, bold: true, color: c.type === 'in' ? IN : OUT, align: 'right' })
      doc.line(M, y + 5, right, y + 5, '#e8eeea')
    }
    y += 26
  }

  // ledger
  const cols = { no: M + 4, date: M + 24, desc: M + 80, cat: M + 250, inn: M + 370, out: M + 445, bal: right - 4 }
  const tableHead = () => {
    doc.rect(M, y - 12, right - M, 18, GREEN)
    const o = { size: 8.5, bold: true, color: '#ffffff' }
    doc.text(cols.no, y, 'No', o)
    doc.text(cols.date, y, 'Tanggal', o)
    doc.text(cols.desc, y, 'Keterangan', o)
    doc.text(cols.cat, y, 'Kategori', o)
    doc.text(cols.inn, y, 'Masuk', { ...o, align: 'right' })
    doc.text(cols.out, y, 'Keluar', { ...o, align: 'right' })
    doc.text(cols.bal, y, categoryLabel ? '' : 'Saldo', { ...o, align: 'right' })
    y += 10
  }
  ensure(60)
  doc.text(M, y, 'Rincian transaksi', { size: 11, bold: true })
  y += 20
  tableHead()
  if (!r.rows.length) {
    y += 16
    doc.text(M + 4, y, 'Tidak ada transaksi pada periode ini.', { size: 9.5, color: MUTED })
    y += 10
  }
  let bal = r.opening
  r.rows.forEach((t, i) => {
    const lines = wrap(txLabel(t, data), 8.5, cols.cat - cols.desc - 8, 3)
    const h = 6 + lines.length * 11
    ensure(h + 4, () => {
      y += 4
      tableHead()
    })
    if (i % 2 === 1) doc.rect(M, y, right - M, h + 2, '#f6f9f7')
    const base = y + 12
    bal += t.type === 'in' ? t.amount : -t.amount
    doc.text(cols.no, base, String(i + 1), { size: 8.5, color: MUTED })
    doc.text(cols.date, base, fmtDate(t.date, { short: true }), { size: 8.5 })
    lines.forEach((l, j) => doc.text(cols.desc, base + j * 11, l, { size: 8.5 }))
    doc.text(cols.cat, base, fit(categoryName(data.categories, t.category), 8.5, cols.inn - cols.cat - 60), { size: 8.5, color: MUTED })
    if (t.type === 'in') doc.text(cols.inn, base, rp(t.amount), { size: 8.5, color: IN, align: 'right' })
    else doc.text(cols.out, base, rp(t.amount), { size: 8.5, color: OUT, align: 'right' })
    if (!categoryLabel) doc.text(cols.bal, base, rp(bal), { size: 8.5, align: 'right' })
    y += h + 2
  })
  doc.line(M, y + 2, right, y + 2, GREEN, 1)
  y += 16
  doc.text(cols.desc, y, 'Jumlah', { size: 9, bold: true })
  doc.text(cols.inn, y, rp(r.income), { size: 9, bold: true, color: IN, align: 'right' })
  doc.text(cols.out, y, rp(r.expense), { size: 9, bold: true, color: OUT, align: 'right' })
  if (!categoryLabel) doc.text(cols.bal, y, rp(r.closing), { size: 9, bold: true, align: 'right' })
  y += 30

  // signatures
  ensure(110)
  const active = data.people.filter((p) => p.active)
  const ketua = active.find((p) => p.role === 'ketua')
  const bendahara = active.find((p) => p.role === 'bendahara')
  const city = data.profile.city ? `${data.profile.city}, ` : ''
  doc.text(right - 150, y, `${city}${fmtDate(todayISO())}`, { size: 9.5, align: 'center' })
  y += 16
  const sig = (x: number, role: string, name?: string) => {
    doc.text(x, y, role, { size: 9.5, align: 'center' })
    doc.line(x - 70, y + 58, x + 70, y + 58, '#999999')
    doc.text(x, y + 72, name ?? '(....................................)', { size: 9.5, bold: !!name, align: 'center' })
  }
  doc.text(M + 110, y - 16, 'Mengetahui,', { size: 9.5, align: 'center' })
  sig(M + 110, roleLabel('ketua'), ketua?.name)
  sig(right - 150, roleLabel('bendahara'), bendahara?.name)

  // footer on every page
  const printed = `Dicetak ${fmtDate(todayISO())} dari aplikasi Manajemen Musholamu`
  for (let i = 0; i < doc.pageCount; i++) {
    doc.usePage(i)
    doc.line(M, A4.h - 36, right, A4.h - 36, LINE)
    doc.text(M, A4.h - 24, printed, { size: 8, color: MUTED })
    doc.text(right, A4.h - 24, `Halaman ${i + 1} dari ${doc.pageCount}`, { size: 8, color: MUTED, align: 'right' })
  }
  return doc.build()
}

// ---------- CSV ----------

const csvCell = (v: string | number) => {
  const s = String(v)
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Semicolon-separated with a BOM, which Excel in Indonesian locale opens in columns. */
export function transactionsCsv(data: AppData, txs: readonly Transaction[]): string {
  const head = ['Tanggal', 'Jenis', 'Kategori', 'Nominal (Rp)', 'Sumber/Penerima', 'Keterangan', 'Catatan', 'Jenis donasi', 'Nama donatur', 'ID']
  const rows = [...txs]
    .sort((a, b) => (a.date === b.date ? a.createdAt - b.createdAt : a.date < b.date ? -1 : 1))
    .map((t) => [
      t.date,
      t.type === 'in' ? 'Pemasukan' : 'Pengeluaran',
      categoryName(data.categories, t.category),
      t.amount,
      t.party,
      t.description,
      t.note,
      t.donation ? donationLabel(t.donation.kind) : '',
      t.donation ? (t.donation.anonymous ? 'Hamba Allah (anonim)' : t.donation.donorName) : '',
      t.id,
    ])
  return '\uFEFF' + [head, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n') + '\r\n'
}

export function reportCsv(data: AppData, r: Report, categoryLabel?: string): string {
  const lines: (string | number)[][] = [
    [data.profile.name || 'Mushola'],
    [reportTitle(r, categoryLabel)],
    ['Periode', r.period.label],
    ['Saldo awal', r.opening],
    ['Total pemasukan', r.income],
    ['Total pengeluaran', r.expense],
    ['Saldo akhir', r.closing],
    [],
    ['Tanggal', 'Jenis', 'Kategori', 'Keterangan', 'Masuk (Rp)', 'Keluar (Rp)', 'Saldo (Rp)'],
  ]
  let bal = r.opening
  for (const t of r.rows) {
    bal += t.type === 'in' ? t.amount : -t.amount
    lines.push([t.date, t.type === 'in' ? 'Pemasukan' : 'Pengeluaran', categoryName(data.categories, t.category), txLabel(t, data), t.type === 'in' ? t.amount : '', t.type === 'out' ? t.amount : '', categoryLabel ? '' : bal])
  }
  return '\uFEFF' + lines.map((r) => r.map(csvCell).join(';')).join('\r\n') + '\r\n'
}

/** Plain-text summary for WhatsApp groups. */
export function reportText(data: AppData, r: Report, categoryLabel?: string): string {
  const out = [
    `*${reportTitle(r, categoryLabel)}*`,
    `${data.profile.name || 'Mushola'}`,
    `Periode: ${r.period.label}`,
    '',
    `Saldo awal: ${rp(r.opening)}`,
    `Pemasukan: ${rp(r.income)}`,
    `Pengeluaran: ${rp(r.expense)}`,
    `Saldo akhir: ${rp(r.closing)}`,
  ]
  if (r.byCategory.length) {
    out.push('', 'Rincian per kategori:')
    for (const c of r.byCategory) out.push(`${c.type === 'in' ? '+' : '-'} ${c.name}: ${rp(c.total)}`)
  }
  out.push('', 'Jazakumullahu khairan atas amanah dan partisipasi jamaah.')
  return out.join('\n')
}
