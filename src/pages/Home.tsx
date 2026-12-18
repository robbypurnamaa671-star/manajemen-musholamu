import { ArrowDownLeft, ArrowUpRight, CalendarPlus, CheckCircle2, Circle, ClipboardList, FileText, PackagePlus, Settings, Wrench } from 'lucide-react'
import { useMemo } from 'react'
import { useNavigate } from 'react-router'
import { Logo } from '../components/Logo'
import { Card, Empty, IconButton, ListCard, Page, Row, Section } from '../components/ui'
import { fmtStamp, monthEnd, monthStart, relAhead, todayISO } from '../lib/date'
import { dutyLabel } from '../lib/defaults'
import { inRange, totals } from '../lib/finance'
import { rp } from '../lib/money'
import { openTx } from '../lib/sheets'
import { upsert, useData } from '../lib/store'
import { cx } from '../lib/util'

export default function Home() {
  const d = useData()
  const nav = useNavigate()
  const today = todayISO()
  const all = useMemo(() => totals(d.transactions), [d.transactions])
  const month = useMemo(() => totals(d.transactions.filter((t) => inRange(t, monthStart(today), monthEnd(today)))), [d.transactions, today])
  const upcoming = d.activities
    .filter((a) => a.status === 'rencana' && a.date >= today)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .slice(0, 3)
  const duties = d.duties
    .filter((x) => !x.done && x.date >= today)
    .sort((a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99')))
    .slice(0, 4)
  const units = d.inventory.reduce((s, i) => s + i.qty, 0)
  const attention = d.inventory.filter((i) => i.condition !== 'baik' && i.condition !== 'tidak-tersedia').length
  const openWork = d.maintenance.filter((m) => m.status === 'belum' || m.status === 'proses').length

  const quick = [
    { label: 'Catat pemasukan', icon: ArrowDownLeft, tone: 'accent', run: () => openTx({ type: 'in' }) },
    { label: 'Catat pengeluaran', icon: ArrowUpRight, tone: 'out', run: () => openTx({ type: 'out' }) },
    { label: 'Tambah kegiatan', icon: CalendarPlus, tone: 'accent', run: () => nav('/kegiatan?baru=kegiatan') },
    { label: 'Tambah inventaris', icon: PackagePlus, tone: 'accent', run: () => nav('/inventaris?baru=1') },
    { label: 'Laporan keuangan', icon: FileText, tone: 'gold', run: () => nav('/keuangan/laporan') },
    { label: 'Jadwal petugas', icon: ClipboardList, tone: 'gold', run: () => nav('/kegiatan?tab=jadwal') },
  ] as const

  return (
    <Page
      title={
        <span className="flex items-center gap-2">
          <Logo size={28} />
          Musholamu
        </span>
      }
      actions={
        <IconButton label="Pengaturan" onClick={() => nav('/pengaturan')}>
          <Settings size={21} />
        </IconButton>
      }
    >
      <div className="hero hero-pattern relative mb-5 overflow-hidden rounded-3xl p-5 text-white shadow-lg shadow-black/10">
        <p className="truncate text-sm font-medium text-white/80">{d.profile.name || 'Mushola'}{d.profile.city ? ` · ${d.profile.city}` : ''}</p>
        <p className="mt-3 text-xs uppercase tracking-wider text-[#e9cf86]">Saldo kas</p>
        <p className={cx('mt-0.5 text-[32px] font-bold leading-tight tracking-tight', all.balance < 0 && 'text-[#fecaca]')}>{rp(all.balance)}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/15 pt-3">
          <div>
            <p className="text-xs text-white/70">Pemasukan bulan ini</p>
            <p className="font-semibold">{rp(month.income)}</p>
          </div>
          <div>
            <p className="text-xs text-white/70">Pengeluaran bulan ini</p>
            <p className="font-semibold">{rp(month.expense)}</p>
          </div>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-3 gap-2.5">
        {quick.map((q) => (
          <button
            key={q.label}
            type="button"
            onClick={q.run}
            className="flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-1.5 py-3 text-center text-[12.5px] font-medium leading-tight active:scale-[0.97] active:bg-surface-2"
          >
            <span
              className={cx(
                'flex h-10 w-10 items-center justify-center rounded-xl',
                q.tone === 'accent' && 'bg-accent-soft text-accent-strong dark:text-accent',
                q.tone === 'out' && 'bg-out/12 text-out',
                q.tone === 'gold' && 'bg-gold-soft text-gold',
              )}
            >
              <q.icon size={21} />
            </span>
            {q.label}
          </button>
        ))}
      </div>

      <div className="mb-6 grid grid-cols-2 gap-2.5">
        <Card onClick={() => nav('/inventaris')} className="p-3.5">
          <p className="text-xs text-muted">Inventaris</p>
          <p className="mt-1 text-lg font-bold">{d.inventory.length} jenis</p>
          <p className="text-xs text-muted">{units} unit{attention ? ` · ${attention} perlu perhatian` : ''}</p>
        </Card>
        <Card onClick={() => nav('/pemeliharaan')} className="p-3.5">
          <p className="text-xs text-muted">Pemeliharaan</p>
          <p className="mt-1 text-lg font-bold">{openWork} terbuka</p>
          <p className="flex items-center gap-1 text-xs text-muted"><Wrench size={12} /> perbaikan & perawatan</p>
        </Card>
      </div>

      <Section title="Kegiatan terdekat" action={<button type="button" className="text-sm font-medium text-accent" onClick={() => nav('/kegiatan')}>Semua</button>}>
        {upcoming.length ? (
          <ListCard>
            {upcoming.map((a) => (
              <Row
                key={a.id}
                onClick={() => nav(`/kegiatan/${a.id}`)}
                icon={<DateTile date={a.date} />}
                title={a.name}
                sub={[relAhead(a.date), a.time, a.location].filter(Boolean).join(' · ')}
              />
            ))}
          </ListCard>
        ) : (
          <Empty title="Belum ada agenda" text="Rencanakan pengajian, kajian, atau gotong royong berikutnya." action={<button type="button" className="font-medium text-accent" onClick={() => nav('/kegiatan?baru=kegiatan')}>Tambah kegiatan</button>} />
        )}
      </Section>

      <Section title="Jadwal petugas berikutnya" action={<button type="button" className="text-sm font-medium text-accent" onClick={() => nav('/kegiatan?tab=jadwal')}>Kelola</button>}>
        {duties.length ? (
          <ListCard>
            {duties.map((x) => (
              <Row
                key={x.id}
                icon={
                  <button
                    type="button"
                    aria-label={`Tandai tugas ${x.personName} selesai`}
                    onClick={() => upsert('duties', { ...x, done: true, doneAt: Date.now() }, { area: 'jadwal', text: `Tugas ${dutyLabel(x.dutyType).toLowerCase()} ${x.personName} dilaksanakan` })}
                    className="-m-2 p-2 text-muted"
                  >
                    {x.done ? <CheckCircle2 size={24} /> : <Circle size={24} />}
                  </button>
                }
                title={`${x.personName} · ${dutyLabel(x.dutyType)}`}
                sub={[relAhead(x.date), x.time, x.task].filter(Boolean).join(' · ')}
              />
            ))}
          </ListCard>
        ) : (
          <Empty title="Belum ada jadwal petugas" text="Atur jadwal imam, muazin, dan petugas kebersihan." action={<button type="button" className="font-medium text-accent" onClick={() => nav('/kegiatan?tab=jadwal&baru=jadwal')}>Atur jadwal</button>} />
        )}
      </Section>

      <Section title="Aktivitas terbaru" action={d.log.length > 5 ? <button type="button" className="text-sm font-medium text-accent" onClick={() => nav('/aktivitas')}>Semua</button> : undefined}>
        {d.log.length ? (
          <ListCard>
            {d.log.slice(0, 5).map((l) => (
              <Row key={l.id} title={<span className="text-sm font-normal">{l.text}</span>} sub={fmtStamp(l.at)} />
            ))}
          </ListCard>
        ) : (
          <Empty title="Belum ada aktivitas" text="Setiap pencatatan akan muncul di sini." />
        )}
      </Section>
    </Page>
  )
}

export function DateTile({ date }: { date: string }) {
  const [, m, dd] = date.split('-').map(Number)
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
  return (
    <span className="flex h-11 w-11 flex-col items-center justify-center rounded-xl bg-gold-soft leading-none text-gold" aria-hidden>
      <span className="text-[15px] font-bold">{dd}</span>
      <span className="mt-0.5 text-[10px] font-medium uppercase">{months[m - 1]}</span>
    </span>
  )
}
