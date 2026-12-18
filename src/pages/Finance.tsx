import { ArrowDownLeft, ArrowUpRight, Download, FileText, Receipt, SlidersHorizontal } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { MonthlyBars } from '../components/charts'
import { TxRow } from '../components/TxRow'
import { Button, Card, Chip, ChipRow, Empty, IconButton, Input, Label, ListCard, Page, SearchInput, Section, Segmented, Select, Stat } from '../components/ui'
import { addMonths, fmtDate, monthEnd, monthStart, relDay, todayISO } from '../lib/date'
import { filterTx, inRange, monthlySeries, totals, type TxFilter } from '../lib/finance'
import { rp } from '../lib/money'
import { transactionsCsv } from '../lib/reportExport'
import { exportFile } from '../lib/share'
import { openTx } from '../lib/sheets'
import { useData } from '../lib/store'
import { toast } from '../lib/toast'

type Range = 'bulan-ini' | 'bulan-lalu' | 'tahun-ini' | 'semua' | 'pilih'

function rangeDates(r: Range, from: string, to: string): { from?: string; to?: string } {
  const t = todayISO()
  if (r === 'bulan-ini') return { from: monthStart(t), to: monthEnd(t) }
  if (r === 'bulan-lalu') {
    const p = addMonths(monthStart(t), -1)
    return { from: p, to: monthEnd(p) }
  }
  if (r === 'tahun-ini') return { from: t.slice(0, 4) + '-01-01', to: t.slice(0, 4) + '-12-31' }
  if (r === 'pilih') return { from: from || undefined, to: to || undefined }
  return {}
}

export default function Finance() {
  const d = useData()
  const nav = useNavigate()
  const today = todayISO()
  const [type, setType] = useState<'all' | 'in' | 'out'>('all')
  const [range, setRange] = useState<Range>('semua')
  const [from, setFrom] = useState(monthStart(today))
  const [to, setTo] = useState(today)
  const [category, setCategory] = useState('')
  const [query, setQuery] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [limit, setLimit] = useState(60)

  const all = useMemo(() => totals(d.transactions), [d.transactions])
  const month = useMemo(() => totals(d.transactions.filter((t) => inRange(t, monthStart(today), monthEnd(today)))), [d.transactions, today])
  const series = useMemo(() => monthlySeries(d.transactions, today, 6), [d.transactions, today])

  const filter: TxFilter = { type, category: category || undefined, query, ...rangeDates(range, from, to) }
  const filterKey = JSON.stringify(filter)
  const list = useMemo(() => filterTx(d.transactions, JSON.parse(filterKey) as TxFilter, d.categories), [d.transactions, d.categories, filterKey])
  const listTotals = totals(list)
  const filtered = type !== 'all' || range !== 'semua' || !!category || !!query.trim()

  const catOptions = [
    { value: '', label: 'Semua kategori' },
    ...d.categories.filter((c) => type === 'all' || c.type === type).map((c) => ({ value: c.id, label: `${c.type === 'in' ? '↓' : '↑'} ${c.name}` })),
  ]

  const exportCsv = async () => {
    if (!list.length) return toast('Tidak ada transaksi untuk diekspor.', 'error')
    const msg = await exportFile(`transaksi-${today}.csv`, transactionsCsv(d, list), 'text/csv', 'Bagikan data transaksi')
    toast(msg)
  }

  // group by date for the history list
  const shown = list.slice(0, limit)
  const groups: { date: string; items: typeof list }[] = []
  for (const t of shown) {
    const g = groups[groups.length - 1]
    if (g && g.date === t.date) g.items.push(t)
    else groups.push({ date: t.date, items: [t] })
  }

  return (
    <Page
      title="Keuangan"
      subtitle="Kas, pemasukan, dan pengeluaran"
      actions={
        <IconButton label="Laporan keuangan" onClick={() => nav('/keuangan/laporan')}>
          <FileText size={21} />
        </IconButton>
      }
    >
      <Card className="mb-3">
        <p className="text-xs text-muted">Total saldo kas</p>
        <p className={all.balance < 0 ? 'text-[28px] font-bold text-danger' : 'text-[28px] font-bold text-accent-strong dark:text-accent'}>{rp(all.balance)}</p>
        <p className="text-xs text-muted">
          Dari {all.count} transaksi · masuk {rp(all.income)} · keluar {rp(all.expense)}
        </p>
      </Card>
      <div className="mb-3 grid grid-cols-3 gap-2">
        <Stat label="Masuk bulan ini" value={rp(month.income)} tone="in" className="p-3 [&>div:nth-child(2)]:text-[15px]" />
        <Stat label="Keluar bulan ini" value={rp(month.expense)} tone="out" className="p-3 [&>div:nth-child(2)]:text-[15px]" />
        <Stat label="Saldo bulan ini" value={rp(month.balance)} className="p-3 [&>div:nth-child(2)]:text-[15px]" />
      </div>
      <div className="mb-6 grid grid-cols-2 gap-2">
        <Button variant="primary" size="lg" icon={<ArrowDownLeft size={19} />} onClick={() => openTx({ type: 'in' })}>
          Pemasukan
        </Button>
        <Button size="lg" icon={<ArrowUpRight size={19} />} className="border-out/40 text-out" onClick={() => openTx({ type: 'out' })}>
          Pengeluaran
        </Button>
      </div>

      <Section title="6 bulan terakhir">
        <Card>
          <MonthlyBars data={series} />
        </Card>
      </Section>

      <Section
        title="Riwayat transaksi"
        action={
          <div className="flex gap-1">
            <IconButton label="Ekspor CSV" onClick={exportCsv} className="h-9 w-9">
              <Download size={18} />
            </IconButton>
            <IconButton label="Filter" active={showFilters} onClick={() => setShowFilters((v) => !v)} className="h-9 w-9">
              <SlidersHorizontal size={18} />
            </IconButton>
          </div>
        }
      >
        <SearchInput value={query} onChange={setQuery} placeholder="Cari keterangan, sumber, donatur, nominal…" />
        <Segmented
          className="mt-3"
          value={type}
          onChange={(v) => {
            setType(v)
            setCategory('')
          }}
          options={[
            { value: 'all', label: 'Semua' },
            { value: 'in', label: 'Pemasukan' },
            { value: 'out', label: 'Pengeluaran' },
          ]}
        />
        <ChipRow className="mt-3">
          {(
            [
              ['semua', 'Semua waktu'],
              ['bulan-ini', 'Bulan ini'],
              ['bulan-lalu', 'Bulan lalu'],
              ['tahun-ini', 'Tahun ini'],
              ['pilih', 'Pilih tanggal'],
            ] as [Range, string][]
          ).map(([v, l]) => (
            <Chip key={v} active={range === v} onClick={() => setRange(v)}>
              {l}
            </Chip>
          ))}
        </ChipRow>
        {range === 'pilih' && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Label label="Dari">
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </Label>
            <Label label="Sampai">
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </Label>
          </div>
        )}
        {(showFilters || category) && (
          <div className="mt-3">
            <Select value={category} onChange={setCategory} options={catOptions} />
          </div>
        )}
        {filtered && (
          <p className="mt-3 text-xs text-muted">
            {list.length} transaksi · masuk {rp(listTotals.income)} · keluar {rp(listTotals.expense)}
          </p>
        )}
        <div className="mt-3 space-y-4">
          {groups.map((g) => (
            <div key={g.date}>
              <p className="mb-1.5 px-1 text-xs font-medium text-muted">
                {dayHeader(g.date)}
              </p>
              <ListCard>
                {g.items.map((t) => (
                  <TxRow key={t.id} tx={t} showDate={false} />
                ))}
              </ListCard>
            </div>
          ))}
        </div>
        {list.length > limit && (
          <Button className="mt-3 w-full" onClick={() => setLimit((n) => n + 100)}>
            Tampilkan lebih banyak ({list.length - limit} lagi)
          </Button>
        )}
        {!list.length &&
          (d.transactions.length ? (
            <Empty title="Tidak ada transaksi yang cocok" text="Ubah kata kunci atau filter." />
          ) : (
            <Empty
              icon={<Receipt size={36} />}
              title="Belum ada transaksi"
              text="Mulai dengan mencatat infak Jumat, kotak amal, atau pembayaran listrik."
              action={
                <Button variant="primary" onClick={() => openTx({ type: 'in' })}>
                  Catat pemasukan pertama
                </Button>
              }
            />
          ))}
      </Section>
    </Page>
  )
}

function dayHeader(date: string) {
  const rel = relDay(date)
  return rel === 'Hari ini' || rel === 'Kemarin' ? `${rel} · ${fmtDate(date)}` : fmtDate(date, { weekday: true })
}
