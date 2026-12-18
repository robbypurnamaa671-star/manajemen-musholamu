import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Circle, ClipboardList } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { ActivityForm } from '../components/ActivityForm'
import { DutyForm } from '../components/DutyForm'
import { Badge, Button, Empty, Fab, IconButton, ListCard, Page, Row, Section, Segmented } from '../components/ui'
import { DAYS_SHORT, MONTHS, addDays, addMonths, daysInMonth, fmtDate, monthStart, relAhead, relDay, todayISO, weekStart, weekday } from '../lib/date'
import { dutyLabel } from '../lib/defaults'
import { upsert, useData } from '../lib/store'
import type { Duty } from '../lib/types'
import { cx } from '../lib/util'
import { DateTile } from './Home'

type Tab = 'agenda' | 'jadwal'

export default function Activities() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'jadwal' ? 'jadwal' : 'agenda'
  const [newActivity, setNewActivity] = useState(false)
  const [newDuty, setNewDuty] = useState<{ date?: string } | null>(null)

  useEffect(() => {
    const b = params.get('baru')
    if (!b) return
    if (b === 'kegiatan') setNewActivity(true)
    if (b === 'jadwal') setNewDuty({})
    const next = new URLSearchParams(params)
    next.delete('baru')
    setParams(next, { replace: true })
  }, [params, setParams])

  return (
    <Page title="Kegiatan" subtitle="Agenda dan jadwal petugas">
      <Segmented
        className="mb-5"
        value={tab}
        onChange={(v) => setParams(v === 'jadwal' ? { tab: 'jadwal' } : {}, { replace: true })}
        options={[
          { value: 'agenda', label: 'Agenda kegiatan' },
          { value: 'jadwal', label: 'Jadwal petugas' },
        ]}
      />
      {tab === 'agenda' ? <Agenda onAdd={() => setNewActivity(true)} /> : <Schedule onAdd={(date) => setNewDuty({ date })} />}
      <Fab label={tab === 'agenda' ? 'Kegiatan' : 'Jadwal'} onClick={() => (tab === 'agenda' ? setNewActivity(true) : setNewDuty({}))} />
      {newActivity && <ActivityForm onClose={() => setNewActivity(false)} />}
      {newDuty && <DutyForm date={newDuty.date} onClose={() => setNewDuty(null)} />}
    </Page>
  )
}

function Agenda({ onAdd }: { onAdd: () => void }) {
  const d = useData()
  const nav = useNavigate()
  const today = todayISO()
  const [showAllHistory, setShowAllHistory] = useState(false)
  const upcoming = d.activities.filter((a) => a.status === 'rencana' && a.date >= today).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
  const overdue = d.activities.filter((a) => a.status === 'rencana' && a.date < today).sort((a, b) => b.date.localeCompare(a.date))
  const history = d.activities.filter((a) => a.status !== 'rencana').sort((a, b) => b.date.localeCompare(a.date))

  if (!d.activities.length)
    return (
      <Empty
        icon={<CalendarDays size={36} />}
        title="Belum ada kegiatan"
        text="Rencanakan pengajian rutin, kajian, santunan, atau gotong royong. Kegiatan terdekat akan tampil di Beranda."
        action={
          <Button variant="primary" onClick={onAdd}>
            Buat kegiatan
          </Button>
        }
      />
    )

  return (
    <>
      <Section title={`Akan datang (${upcoming.length})`}>
        {upcoming.length ? (
          <ListCard>
            {upcoming.map((a) => (
              <Row key={a.id} onClick={() => nav(`/kegiatan/${a.id}`)} icon={<DateTile date={a.date} />} title={a.name} sub={[relAhead(a.date), a.time, a.pic].filter(Boolean).join(' · ')} />
            ))}
          </ListCard>
        ) : (
          <Empty title="Tidak ada agenda mendatang" text="Tekan tombol Kegiatan untuk menambah." />
        )}
      </Section>
      {overdue.length > 0 && (
        <Section title="Sudah lewat, belum ditandai">
          <ListCard>
            {overdue.map((a) => (
              <Row
                key={a.id}
                onClick={() => nav(`/kegiatan/${a.id}`)}
                icon={<DateTile date={a.date} />}
                title={a.name}
                sub={relDay(a.date)}
                right={<Badge tone="warn">Tandai</Badge>}
              />
            ))}
          </ListCard>
        </Section>
      )}
      {history.length > 0 && (
        <Section title="Riwayat kegiatan">
          <ListCard>
            {(showAllHistory ? history : history.slice(0, 8)).map((a) => (
              <Row
                key={a.id}
                onClick={() => nav(`/kegiatan/${a.id}`)}
                icon={<DateTile date={a.date} />}
                title={a.name}
                sub={fmtDate(a.date)}
                right={a.status === 'selesai' ? <Badge tone="accent">Selesai</Badge> : <Badge>Batal</Badge>}
              />
            ))}
          </ListCard>
          {history.length > 8 && !showAllHistory && (
            <Button className="mt-2 w-full" onClick={() => setShowAllHistory(true)}>
              Tampilkan semua ({history.length})
            </Button>
          )}
        </Section>
      )}
    </>
  )
}

function Schedule({ onAdd }: { onAdd: (date?: string) => void }) {
  const d = useData()
  const today = todayISO()
  const [view, setView] = useState<'minggu' | 'bulan'>('minggu')
  const [anchor, setAnchor] = useState(today)
  const [selected, setSelected] = useState(today)
  const [editing, setEditing] = useState<Duty | null>(null)

  const byDate = useMemo(() => {
    const m = new Map<string, Duty[]>()
    for (const x of d.duties) {
      const l = m.get(x.date) ?? []
      l.push(x)
      m.set(x.date, l)
    }
    for (const l of m.values()) l.sort((a, b) => (a.time || '99').localeCompare(b.time || '99'))
    return m
  }, [d.duties])

  const toggle = (x: Duty) =>
    upsert('duties', { ...x, done: !x.done, doneAt: x.done ? undefined : Date.now() }, x.done ? undefined : { area: 'jadwal', text: `Tugas ${dutyLabel(x.dutyType).toLowerCase()} ${x.personName} dilaksanakan` })

  const dutyRows = (list: Duty[]) => (
    <ListCard>
      {list.map((x) => (
        <Row
          key={x.id}
          onClick={() => setEditing(x)}
          icon={
            <span
              role="checkbox"
              aria-checked={x.done}
              aria-label={`Tandai ${x.personName} ${x.done ? 'belum' : 'sudah'} bertugas`}
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation()
                toggle(x)
              }}
              className={cx('-m-2 flex p-2', x.done ? 'text-accent' : 'text-muted')}
            >
              {x.done ? <CheckCircle2 size={24} /> : <Circle size={24} />}
            </span>
          }
          title={<span className={cx(x.done && 'text-muted line-through')}>{`${x.personName} · ${dutyLabel(x.dutyType)}`}</span>}
          sub={[x.time, x.task].filter(Boolean).join(' · ') || 'Ketuk untuk mengubah'}
        />
      ))}
    </ListCard>
  )

  if (!d.duties.length)
    return (
      <>
        <Empty
          icon={<ClipboardList size={36} />}
          title="Belum ada jadwal petugas"
          text="Atur jadwal imam, muazin, kebersihan, dan keamanan. Bisa diulang otomatis setiap pekan."
          action={
            <Button variant="primary" onClick={() => onAdd()}>
              Buat jadwal
            </Button>
          }
        />
        {editing && <DutyForm duty={editing} onClose={() => setEditing(null)} />}
      </>
    )

  const ws = weekStart(anchor)
  const week = Array.from({ length: 7 }, (_, i) => addDays(ws, i))
  const ms = monthStart(anchor)
  const [y, m] = ms.split('-').map(Number)
  const lead = (weekday(ms) + 6) % 7
  const cells = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth(y, m) }, (_, i) => addDays(ms, i))]
  const weekDone = week.flatMap((x) => byDate.get(x) ?? [])

  return (
    <>
      <Segmented
        className="mb-3"
        value={view}
        onChange={setView}
        options={[
          { value: 'minggu', label: 'Mingguan' },
          { value: 'bulan', label: 'Kalender bulanan' },
        ]}
      />
      <div className="mb-4 flex items-center gap-1 rounded-2xl border border-line bg-surface p-1">
        <IconButton label="Sebelumnya" onClick={() => setAnchor(view === 'minggu' ? addDays(anchor, -7) : addMonths(ms, -1))}>
          <ChevronLeft size={22} />
        </IconButton>
        <button type="button" className="flex-1 text-center" onClick={() => { setAnchor(today); setSelected(today) }}>
          <span className="block font-semibold">{view === 'minggu' ? `${fmtDate(week[0], { short: true, noYear: true })} – ${fmtDate(week[6], { short: true })}` : `${MONTHS[m - 1]} ${y}`}</span>
          <span className="block text-xs text-muted">
            {view === 'minggu' ? `${weekDone.filter((x) => x.done).length} dari ${weekDone.length} tugas terlaksana` : 'Ketuk untuk kembali ke hari ini'}
          </span>
        </button>
        <IconButton label="Berikutnya" onClick={() => setAnchor(view === 'minggu' ? addDays(anchor, 7) : addMonths(ms, 1))}>
          <ChevronRight size={22} />
        </IconButton>
      </div>

      {view === 'minggu' ? (
        <div className="space-y-4">
          {week.map((day) => {
            const list = byDate.get(day) ?? []
            return (
              <div key={day}>
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <p className={cx('text-sm font-semibold', day === today && 'text-accent')}>
                    {fmtDate(day, { weekday: true, noYear: true })}
                    {day === today && ' · Hari ini'}
                  </p>
                  <button type="button" className="text-sm font-medium text-accent" onClick={() => onAdd(day)}>
                    + Tambah
                  </button>
                </div>
                {list.length ? dutyRows(list) : <p className="rounded-xl border border-dashed border-line px-4 py-3 text-sm text-muted">Belum ada petugas</p>}
              </div>
            )
          })}
        </div>
      ) : (
        <>
          <div className="mb-4 rounded-2xl border border-line bg-surface p-2">
            <div className="grid grid-cols-7 text-center text-[11px] font-medium text-muted">
              {[1, 2, 3, 4, 5, 6, 0].map((i) => (
                <span key={i} className="py-1">
                  {DAYS_SHORT[i]}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {cells.map((day, i) => {
                if (!day) return <span key={'e' + i} />
                const list = byDate.get(day) ?? []
                const open = list.filter((x) => !x.done).length
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelected(day)}
                    aria-label={`${fmtDate(day)}, ${list.length} tugas`}
                    aria-pressed={selected === day}
                    className={cx(
                      'flex h-12 flex-col items-center justify-center rounded-xl text-sm',
                      selected === day ? 'bg-accent text-accent-ink' : day === today ? 'bg-accent-soft font-semibold' : 'active:bg-surface-2',
                    )}
                  >
                    {Number(day.slice(8))}
                    <span className="mt-0.5 flex h-1.5 gap-0.5">
                      {list.slice(0, 3).map((x) => (
                        <span key={x.id} className={cx('h-1.5 w-1.5 rounded-full', selected === day ? 'bg-accent-ink' : x.done ? 'bg-muted/50' : 'bg-gold')} />
                      ))}
                    </span>
                    <span className="sr-only">{open} belum terlaksana</span>
                  </button>
                )
              })}
            </div>
          </div>
          <div className="mb-1.5 flex items-center justify-between px-1">
            <p className="text-sm font-semibold">{fmtDate(selected, { weekday: true })}</p>
            <button type="button" className="text-sm font-medium text-accent" onClick={() => onAdd(selected)}>
              + Tambah
            </button>
          </div>
          {(byDate.get(selected) ?? []).length ? dutyRows(byDate.get(selected)!) : <p className="rounded-xl border border-dashed border-line px-4 py-3 text-sm text-muted">Belum ada petugas di tanggal ini</p>}
        </>
      )}
      {editing && <DutyForm duty={editing} onClose={() => setEditing(null)} />}
    </>
  )
}
