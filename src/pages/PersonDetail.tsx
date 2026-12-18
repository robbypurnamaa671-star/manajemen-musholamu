import { CheckCircle2, Circle, Pencil, Phone, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { DutyForm } from '../components/DutyForm'
import { PersonForm } from '../components/PersonForm'
import { Badge, Button, Details, Empty, ListCard, Page, Row, Section, confirmDialog } from '../components/ui'
import { fmtDate, relAhead, todayISO } from '../lib/date'
import { dutyLabel, roleLabel } from '../lib/defaults'
import { removeRecord, upsert, useData } from '../lib/store'
import { toast } from '../lib/toast'
import type { Duty } from '../lib/types'
import { Avatar } from './People'

export default function PersonDetail() {
  const { id } = useParams()
  const d = useData()
  const nav = useNavigate()
  const p = d.people.find((x) => x.id === id)
  const [editing, setEditing] = useState(false)
  const [duty, setDuty] = useState<Duty | 'new' | null>(null)
  if (!p)
    return (
      <Page title="Pengurus" back>
        <Empty title="Data tidak ditemukan" text="Mungkin sudah dihapus." />
      </Page>
    )
  const today = todayISO()
  const mine = d.duties.filter((x) => x.personId === p.id)
  const upcoming = mine.filter((x) => x.date >= today).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
  const doneCount = mine.filter((x) => x.done).length

  const remove = async () => {
    const ok = await confirmDialog({
      title: `Hapus ${p.name}?`,
      text: mine.length ? `Data akan dihapus. ${mine.length} jadwal tetap tersimpan atas nama ${p.name}.` : 'Data akan dihapus permanen.',
      confirm: 'Hapus',
      danger: true,
    })
    if (!ok) return
    removeRecord('people', p.id, { area: 'pengurus', text: `Data pengurus dihapus: ${p.name}` })
    nav(-1)
    toast('Data dihapus')
  }

  return (
    <Page title={p.name} subtitle={roleLabel(p.role)} back>
      <div className="mb-4 flex items-center gap-4 rounded-2xl border border-line bg-surface p-4">
        <Avatar name={p.name} size={56} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold">{p.name}</p>
          <p className="text-sm text-muted">{roleLabel(p.role)}</p>
          {!p.active && <Badge className="mt-1">Nonaktif</Badge>}
        </div>
        {p.phone && (
          <a href={`tel:${p.phone.replace(/[^\d+]/g, '')}`} aria-label={`Telepon ${p.name}`} className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <Phone size={20} />
          </a>
        )}
      </div>
      <Section title="Data">
        <Details
          items={[
            ['Telepon', p.phone],
            ['Alamat', p.address],
            ['Mulai bertugas', p.startDate ? fmtDate(p.startDate) : ''],
            ['Tugas terlaksana', mine.length ? `${doneCount} dari ${mine.length} jadwal` : ''],
            ['Catatan', p.note],
          ]}
        />
      </Section>
      <Section
        title="Jadwal tugas mendatang"
        action={
          <button type="button" className="inline-flex items-center gap-1 text-sm font-medium text-accent" onClick={() => setDuty('new')}>
            <Plus size={16} /> Jadwal
          </button>
        }
      >
        {upcoming.length ? (
          <ListCard>
            {upcoming.slice(0, 10).map((x) => (
              <Row
                key={x.id}
                onClick={() => setDuty(x)}
                icon={
                  <span
                    role="checkbox"
                    aria-checked={x.done}
                    aria-label="Tandai terlaksana"
                    tabIndex={0}
                    className={x.done ? '-m-2 flex p-2 text-accent' : '-m-2 flex p-2 text-muted'}
                    onClick={(e) => {
                      e.stopPropagation()
                      upsert('duties', { ...x, done: !x.done, doneAt: x.done ? undefined : Date.now() })
                    }}
                  >
                    {x.done ? <CheckCircle2 size={24} /> : <Circle size={24} />}
                  </span>
                }
                title={dutyLabel(x.dutyType)}
                sub={[relAhead(x.date), x.time, x.task].filter(Boolean).join(' · ')}
              />
            ))}
          </ListCard>
        ) : (
          <Empty title="Tidak ada jadwal mendatang" />
        )}
      </Section>
      <div className="grid grid-cols-2 gap-2">
        <Button icon={<Pencil size={17} />} onClick={() => setEditing(true)}>
          Ubah
        </Button>
        <Button variant="danger" icon={<Trash2 size={17} />} onClick={remove}>
          Hapus
        </Button>
      </div>
      {editing && <PersonForm person={p} onClose={() => setEditing(false)} />}
      {duty && <DutyForm duty={duty === 'new' ? undefined : duty} personId={p.id} onClose={() => setDuty(null)} />}
    </Page>
  )
}
