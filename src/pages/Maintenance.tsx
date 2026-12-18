import { Wrench } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { MaintenanceForm } from '../components/MaintenanceForm'
import { Badge, Button, Chip, ChipRow, Empty, Fab, IconTile, ListCard, Page, Row, SearchInput, Section } from '../components/ui'
import { relDay } from '../lib/date'
import { WORK_STATUSES, priorityOf, workStatusOf } from '../lib/defaults'
import { rp } from '../lib/money'
import { useData } from '../lib/store'
import type { WorkStatus } from '../lib/types'

const PRI_ORDER = { darurat: 0, tinggi: 1, sedang: 2, rendah: 3 }

export default function MaintenancePage() {
  const d = useData()
  const nav = useNavigate()
  const [status, setStatus] = useState<WorkStatus | 'terbuka' | ''>('terbuka')
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const q = query.trim().toLowerCase()
  const list = d.maintenance
    .filter((m) => (status === 'terbuka' ? m.status === 'belum' || m.status === 'proses' : !status || m.status === status))
    .filter((m) => !q || [m.facility, m.problem, m.resolution].join(' ').toLowerCase().includes(q))
    .sort((a, b) => PRI_ORDER[a.priority] - PRI_ORDER[b.priority] || b.reportDate.localeCompare(a.reportDate))
  const openCost = d.maintenance.filter((m) => m.status !== 'selesai').reduce((s, m) => s + (m.estCost ?? 0), 0)

  return (
    <Page title="Pemeliharaan fasilitas" subtitle={openCost ? `Estimasi biaya belum selesai: ${rp(openCost)}` : 'Catat kerusakan dan perbaikan'} back>
      {d.maintenance.length ? (
        <>
          <SearchInput value={query} onChange={setQuery} placeholder="Cari fasilitas atau masalah…" />
          <ChipRow className="mt-3">
            <Chip active={status === 'terbuka'} onClick={() => setStatus('terbuka')}>
              Belum selesai
            </Chip>
            {WORK_STATUSES.map((s) => (
              <Chip key={s.id} active={status === s.id} onClick={() => setStatus(s.id)}>
                {s.label} ({d.maintenance.filter((m) => m.status === s.id).length})
              </Chip>
            ))}
            <Chip active={!status} onClick={() => setStatus('')}>
              Semua
            </Chip>
          </ChipRow>
          <Section className="mt-4">
            {list.length ? (
              <ListCard>
                {list.map((m) => {
                  const p = priorityOf(m.priority)
                  const s = workStatusOf(m.status)
                  return (
                    <Row
                      key={m.id}
                      onClick={() => nav(`/pemeliharaan/${m.id}`)}
                      icon={
                        <IconTile tone={p.tone === 'danger' ? 'danger' : p.tone === 'warn' ? 'gold' : m.status === 'selesai' ? 'muted' : 'accent'}>
                          <Wrench size={19} />
                        </IconTile>
                      }
                      title={m.facility}
                      sub={[s.label, `Prioritas ${p.label.toLowerCase()}`, relDay(m.reportDate)].join(' · ')}
                      right={m.priority === 'darurat' && m.status !== 'selesai' ? <Badge tone="danger">Darurat</Badge> : undefined}
                    />
                  )
                })}
              </ListCard>
            ) : (
              <Empty title="Tidak ada pekerjaan di daftar ini" text={status === 'terbuka' ? 'Alhamdulillah, semua pekerjaan sudah selesai.' : undefined} />
            )}
          </Section>
          <Fab label="Laporan" onClick={() => setAdding(true)} />
        </>
      ) : (
        <Empty
          icon={<Wrench size={36} />}
          title="Belum ada catatan pemeliharaan"
          text="Catat atap bocor, keran rusak, AC perlu servis, dan pantau sampai selesai beserta biayanya."
          action={
            <Button variant="primary" onClick={() => setAdding(true)}>
              Buat laporan
            </Button>
          }
        />
      )}
      {adding && <MaintenanceForm onClose={() => setAdding(false)} />}
    </Page>
  )
}
