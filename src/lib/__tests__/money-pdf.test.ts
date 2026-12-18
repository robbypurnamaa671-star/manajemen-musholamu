import { describe, expect, it } from 'vitest'
import { builtInCategories, createEmptyData } from '../defaults'
import { buildReport, periodFor } from '../finance'
import { amountError, parseAmount, rp } from '../money'
import { PdfDoc, textWidth, toWinAnsi, wrap } from '../pdf'
import { reportCsv, transactionsCsv } from '../reportExport'
import { buildReportPdf } from '../reportExport'

describe('money', () => {
  it('formats and parses Rupiah as integers', () => {
    expect(rp(1_250_000)).toBe('Rp1.250.000')
    expect(rp(-5000)).toBe('-Rp5.000')
    expect(parseAmount('Rp 1.500.000')).toBe(1_500_000)
    expect(parseAmount('')).toBeNull()
    expect(amountError(0)).toBe('zero')
    expect(amountError(null)).toBe('empty')
    expect(amountError(1)).toBeNull()
  })
})

describe('pdf', () => {
  it('measures Helvetica and wraps text', () => {
    expect(textWidth('a', 1000)).toBe(556)
    expect(textWidth('i', 1000, true)).toBe(278)
    expect(wrap('satu dua tiga empat lima enam', 10, 40).length).toBeGreaterThan(1)
    expect(toWinAnsi('Rp1.000 – “ok” ✓')).toBe('Rp1.000 \x96 "ok" ?')
  })
  it('writes a valid PDF structure with a correct xref', () => {
    const doc = new PdfDoc('Uji (laporan)')
    doc.text(40, 40, 'Halo (dunia) \\ test')
    doc.addPage()
    doc.rect(10, 10, 100, 20, '#14532d')
    const bytes = doc.build()
    const s = Array.from(bytes, (b) => String.fromCharCode(b)).join('')
    expect(s.startsWith('%PDF-1.4')).toBe(true)
    expect(s.trimEnd().endsWith('%%EOF')).toBe(true)
    expect(s).toContain('/Count 2')
    const xref = Number(s.match(/startxref\n(\d+)/)![1])
    expect(s.slice(xref, xref + 4)).toBe('xref')
    // every xref offset points at "N 0 obj"
    const offs = [...s.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]))
    offs.forEach((o, i) => expect(s.slice(o).startsWith(`${i + 1} 0 obj`)).toBe(true))
    expect(s).toContain('(Halo \\(dunia\\) \\\\ test)')
  })
  it('builds a multi-page report PDF and CSVs', () => {
    const data = createEmptyData()
    data.profile.name = 'Mushola Al-Ikhlas'
    data.transactions = Array.from({ length: 80 }, (_, i) => ({
      id: 'x' + i, type: i % 3 ? 'in' : 'out', amount: 10_000 + i, date: '2026-12-' + String((i % 28) + 1).padStart(2, '0'),
      category: i % 3 ? 'infak-harian' : 'listrik', party: '', description: 'Transaksi; ke-' + i, note: '', createdAt: i, updatedAt: i,
    }))
    const r = buildReport(data.transactions, periodFor('bulanan', '2026-12-01'), builtInCategories())
    const pdf = Array.from(buildReportPdf(data, r), (b) => String.fromCharCode(b)).join('')
    expect(Number(pdf.match(/\/Count (\d+)/)![1])).toBeGreaterThan(1)
    expect(pdf).toContain('Halaman 1 dari')
    const csv = transactionsCsv(data, data.transactions)
    expect(csv.split('\r\n')).toHaveLength(82)
    expect(csv).toContain('"Transaksi; ke-0"')
    expect(reportCsv(data, r)).toContain('Saldo akhir;' + r.closing)
  })
})
