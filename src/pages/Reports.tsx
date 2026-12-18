import { ChevronLeft, ChevronRight, FileDown, FileSpreadsheet, Share2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { CategoryBars } from '../components/charts'
import { TxRow } from '../components/TxRow'
import { Button, Card, Chip, ChipRow, Empty, IconButton, Input, Label, ListCard, Page, Section, Select } from '../components/ui'
import { monthStart, todayISO } from '../lib/date'
import { buildReport, categoryName, periodFor, shiftPeriod, sortTx, type PeriodKind } from '../lib/finance'
import { rp } from '../lib/money'
import { buildReportPdf, reportCsv, reportFileBase, reportText } from '../lib/reportExport'
import { exportFile, shareText } from '../lib/share'
import { useData } from '../lib/store'
import { toast } from '../lib/toast'

const KINDS: [PeriodKind, string][] = [
  ['harian', 'Harian'],
  ['mingguan', 'Mingguan'],
  ['bulanan', 'Bulanan'],
  ['tahunan', 'Tahunan'],
  ['kustom', 'Rentang'],
]

export default function Reports() {
  const d = useData()
  const today = todayISO()
  const [kind, setKind] = useState<PeriodKind>('bulanan')
  const [anchor, setAnchor] = useState(today)
  const [customFrom, setCustomFrom] = useState(monthStart(today))
  const [customTo, setCustomTo] = useState(today)
  const [category, setCategory] = useState('')
  const [busy, setBusy] = useState(false)

  const period = kind === 'kustom' ? periodFor('kustom', customFrom, customTo) : periodFor(kind, anchor)
  const report = useMemo(() => buildReport(d.transactions, period, d.categories, category || undefined), [d.transactions, d.categories, period.from, period.to, category]) // eslint-disable-line react-hooks/exhaustive-deps
  const catLabel = category ? categoryName(d.categories, category) : undefined
  const ins = report.byCategory.filter((c) => c.type === 'in')
  const outs = report.byCategory.filter((c) => c.type === 'out')

  const move = (dir: -1 | 1) => setAnchor(shiftPeriod(period, dir).from)

  const run = async (fn: () => Promise<string>) => {
    if (busy) return
    setBusy(true)
    try {
      toast(await fn())
    } catch (e) {
      toast((e as Error).message || 'Gagal membuat file.', 'error')
    } finally {
      setBusy(false)
    }
  }
  const base = reportFileBase(d, report)
  const pdf = () => run(() => exportFile(`${base}.pdf`, buildReportPdf(d, report, catLabel), 'application/pdf', 'Bagikan laporan PDF'))
  const csv = () => run(() => exportFile(`${base}.csv`, reportCsv(d, report, catLabel), 'text/csv', 'Bagikan laporan CSV'))
  const share = async () => {
    const r = await shareText('Laporan keuangan', reportText(d, report, catLabel))
    if (r === 'copied') toast('Ringkasan laporan disalin. Tempel di grup WhatsApp.')
  }

  return (
    <Page title="Laporan keuangan" subtitle={d.profile.name || undefined} back>
      <ChipRow className="mb-3">
        {KINDS.map(([k, l]) => (
          <Chip key={k} active={kind === k} onClick={() => setKind(k)}>
            {l}
          </Chip>
        ))}
      </ChipRow>

      {kind === 'kustom' ? (
        <div className="grid grid-cols-2 gap-2">
          <Label label="Dari tanggal">
            <Input type="date" value={customFrom} onChange={(e) => e.target.value && setCustomFrom(e.target.value)} />
          </Label>
          <Label label="Sampai tanggal">
            <Input type="date" value={customTo} onChange={(e) => e.target.value && setCustomTo(e.target.value)} />
          </Label>
        </div>
      ) : (
        <div className="mb-3 flex items-center gap-1 rounded-2xl border border-line bg-surface p-1">
          <IconButton label="Periode sebelumnya" onClick={() => move(-1)}>
            <ChevronLeft size={22} />
          </IconButton>
          <label className="relative flex-1 text-center">
            <span className="block font-semibold">{period.label}</span>
            <span className="block text-xs text-muted">Ketuk untuk memilih tanggal</span>
            <input
              type="date"
              aria-label="Pilih tanggal periode"
              value={anchor}
              onChange={(e) => e.target.value && setAnchor(e.target.value)}
              className="absolute inset-0 opacity-0"
            />
          </label>
          <IconButton label="Periode berikutnya" onClick={() => move(1)}>
            <ChevronRight size={22} />
          </IconButton>
        </div>
      )}

      <Label label="Kategori">
        <Select
          value={category}
          onChange={setCategory}
          options={[{ value: '', label: 'Semua kategori (rekap lengkap)' }, ...d.categories.map((c) => ({ value: c.id, label: `${c.type === 'in' ? 'Pemasukan' : 'Pengeluaran'} · ${c.name}` }))]}
        />
      </Label>

      <Card className="mb-4 p-0">
        <div className="border-b border-line px-4 py-3">
          <p className="text-xs uppercase tracking-wider text-gold">{catLabel ? `Kategori ${catLabel}` : 'Ringkasan'}</p>
          <p className="font-semibold">{period.label}</p>
        </div>
        <dl className="divide-y divide-line">
          <SumRow label="Saldo awal" value={rp(report.opening)} />
          <SumRow label={catLabel ? 'Pemasukan kategori ini' : 'Total pemasukan'} value={`+${rp(report.income)}`} cls="text-in" />
          <SumRow label={catLabel ? 'Pengeluaran kategori ini' : 'Total pengeluaran'} value={`−${rp(report.expense)}`} cls="text-out" />
          <SumRow label={catLabel ? 'Saldo akhir kas' : 'Saldo akhir'} value={rp(report.closing)} cls="text-lg font-bold" />
        </dl>
        {catLabel && <p className="px-4 pb-3 text-xs text-muted">Saldo awal dan akhir adalah posisi kas mushola secara keseluruhan.</p>}
      </Card>

      <div className="mb-6 grid grid-cols-3 gap-2">
        <Button variant="primary" icon={<FileDown size={18} />} onClick={pdf} disabled={busy}>
          PDF
        </Button>
        <Button icon={<FileSpreadsheet size={18} />} onClick={csv} disabled={busy}>
          CSV
        </Button>
        <Button icon={<Share2 size={18} />} onClick={share}>
          Teks
        </Button>
      </div>

      {(ins.length > 0 || outs.length > 0) && (
        <Section title="Rekap per kategori">
          <Card className="space-y-5">
            {ins.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-semibold text-in">Pemasukan · {rp(report.income)}</p>
                <CategoryBars lines={ins} total={report.income} tone="in" />
              </div>
            )}
            {outs.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-semibold text-out">Pengeluaran · {rp(report.expense)}</p>
                <CategoryBars lines={outs} total={report.expense} tone="out" />
              </div>
            )}
          </Card>
        </Section>
      )}

      <Section title={`Rincian transaksi (${report.rows.length})`}>
        {report.rows.length ? (
          <ListCard>
            {sortTx(report.rows).map((t) => (
              <TxRow key={t.id} tx={t} />
            ))}
          </ListCard>
        ) : (
          <Empty title="Tidak ada transaksi pada periode ini" text="Pilih periode lain dengan tombol panah." />
        )}
      </Section>
    </Page>
  )
}

function SumRow({ label, value, cls = '' }: { label: string; value: string; cls?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`font-semibold ${cls}`}>{value}</dd>
    </div>
  )
}
