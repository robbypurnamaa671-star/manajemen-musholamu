import { Pencil, Receipt, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { MaintenanceForm } from '../components/MaintenanceForm'
import { TxRow } from '../components/TxRow'
import { Badge, Button, Chip, Details, Empty, ListCard, Page, Section, confirmDialog } from '../components/ui'
import { fmtDate, fmtStamp, todayISO } from '../lib/date'
import { WORK_STATUSES, priorityOf, workStatusOf } from '../lib/defaults'
import { rp } from '../lib/money'
import { openTx } from '../lib/sheets'
import { removeRecord, upsert, useData } from '../lib/store'
import { toast } from '../lib/toast'
import type { WorkStatus } from '../lib/types'

export default function MaintenanceDetail() {
  const { id } = useParams()
  const d = useData()
  const nav = useNavigate()
  const m = d.maintenance.find((x) => x.id === id)
  const [editing, setEditing] = useState(false)
  if (!m)
    return (
      <Page title="Pemeliharaan" back>
        <Empty title="Catatan tidak ditemukan" text="Mungkin sudah dihapus." />
      </Page>
    )
  const p = priorityOf(m.priority)
  const s = workStatusOf(m.status)
  const txs = d.transactions.filter((t) => t.maintenanceId === m.id)
  const paid = txs.filter((t) => t.type === 'out').reduce((a, t) => a + t.amount, 0)

  const setStatus = (st: WorkStatus) => {
    if (st === m.status) return
    upsert('maintenance', { ...m, status: st, finishedDate: st === 'selesai' ? todayISO() : undefined }, { area: 'pemeliharaan', text: `${m.facility}: ${workStatusOf(st).label.toLowerCase()}` })
  }
  const recordCost = () => {
    const amount = m.actualCost ? Math.max(0, m.actualCost - paid) : undefined
    openTx({ type: 'out', preset: { amount: amount || undefined, category: 'perbaikan', description: `Perbaikan ${m.facility}`, maintenanceId: m.id } })
  }
  const remove = async () => {
    const extra = txs.length ? ` ${txs.length} pengeluaran terkait tetap tersimpan di Keuangan.` : ''
    if (!(await confirmDialog({ title: 'Hapus catatan pemeliharaan?', text: `${m.facility} akan dihapus permanen.${extra}`, confirm: 'Hapus', danger: true }))) return
    removeRecord('maintenance', m.id, { area: 'pemeliharaan', text: `Catatan pemeliharaan dihapus: ${m.facility}` })
    nav(-1)
    toast('Catatan dihapus')
  }

  return (
    <Page title={m.facility} subtitle="Pemeliharaan fasilitas" back>
      <div className="mb-4 flex flex-wrap gap-2">
        <Badge tone={s.tone}>{s.label}</Badge>
        <Badge tone={p.tone}>Prioritas {p.label.toLowerCase()}</Badge>
      </div>
      <Section title="Ubah status">
        <div className="flex flex-wrap gap-2">
          {WORK_STATUSES.map((x) => (
            <Chip key={x.id} active={m.status === x.id} onClick={() => setStatus(x.id)}>
              {x.label}
            </Chip>
          ))}
        </div>
      </Section>
      <Section title="Detail">
        <Details
          items={[
            ['Masalah', m.problem],
            ['Dilaporkan', fmtDate(m.reportDate)],
            ['Estimasi biaya', m.estCost ? rp(m.estCost) : ''],
            ['Biaya aktual', m.actualCost ? rp(m.actualCost) : ''],
            ['Selesai', m.finishedDate ? fmtDate(m.finishedDate) : ''],
            ['Catatan penyelesaian', m.resolution],
            ['Terakhir diubah', fmtStamp(m.updatedAt)],
          ]}
        />
      </Section>
      <Section
        title="Pembayaran dari kas"
        action={
          <button type="button" className="text-sm font-medium text-accent" onClick={recordCost}>
            + Catat pengeluaran
          </button>
        }
      >
        {txs.length ? (
          <>
            <p className="mb-2 text-sm text-muted">Sudah dibayar {rp(paid)}{m.actualCost && m.actualCost > paid ? ` · sisa ${rp(m.actualCost - paid)}` : ''}</p>
            <ListCard>
              {txs.map((t) => (
                <TxRow key={t.id} tx={t} />
              ))}
            </ListCard>
          </>
        ) : (
          <Empty icon={<Receipt size={28} />} title="Belum ada pembayaran" text="Biaya perbaikan yang dicatat dari sini masuk sebagai pengeluaran kas kategori Perbaikan fasilitas." />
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
      {editing && <MaintenanceForm item={m} onClose={() => setEditing(false)} />}
    </Page>
  )
}
