import { CheckCircle2, Pencil, Receipt, RotateCcw, Trash2, XCircle } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ActivityForm } from '../components/ActivityForm'
import { TxRow } from '../components/TxRow'
import { Badge, Button, Details, Empty, Label, ListCard, Page, Section, Sheet, TextArea, confirmDialog } from '../components/ui'
import { fmtDate, fmtStamp, relAhead, todayISO } from '../lib/date'
import { totals } from '../lib/finance'
import { rp } from '../lib/money'
import { openTx } from '../lib/sheets'
import { removeRecord, upsert, useData } from '../lib/store'
import { toast } from '../lib/toast'

export default function ActivityDetail() {
  const { id } = useParams()
  const d = useData()
  const nav = useNavigate()
  const a = d.activities.find((x) => x.id === id)
  const [editing, setEditing] = useState(false)
  const [finishing, setFinishing] = useState(false)
  if (!a)
    return (
      <Page title="Kegiatan" back>
        <Empty title="Kegiatan tidak ditemukan" text="Mungkin sudah dihapus." />
      </Page>
    )
  const txs = d.transactions.filter((t) => t.activityId === a.id)
  const spent = totals(txs)

  const cancel = async () => {
    if (!(await confirmDialog({ title: 'Batalkan kegiatan?', text: 'Kegiatan dipindah ke riwayat dengan status batal.', confirm: 'Batalkan kegiatan', danger: true }))) return
    upsert('activities', { ...a, status: 'batal', doneAt: undefined }, { area: 'kegiatan', text: `Kegiatan dibatalkan: ${a.name}` })
  }
  const reopen = () => upsert('activities', { ...a, status: 'rencana', doneAt: undefined }, { area: 'kegiatan', text: `Kegiatan dibuka kembali: ${a.name}` })
  const remove = async () => {
    const extra = txs.length ? ` ${txs.length} transaksi terkait tetap tersimpan di Keuangan.` : ''
    if (!(await confirmDialog({ title: `Hapus ${a.name}?`, text: 'Kegiatan akan dihapus permanen.' + extra, confirm: 'Hapus', danger: true }))) return
    removeRecord('activities', a.id, { area: 'kegiatan', text: `Kegiatan dihapus: ${a.name}` })
    nav(-1)
    toast('Kegiatan dihapus')
  }

  return (
    <Page title={a.name} subtitle={a.kind} back>
      <div className="mb-4 rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="font-semibold">{fmtDate(a.date, { weekday: true })}</p>
          {a.status === 'selesai' ? <Badge tone="accent">Selesai</Badge> : a.status === 'batal' ? <Badge>Batal</Badge> : <Badge tone="gold">{relAhead(a.date)}</Badge>}
        </div>
        <p className="text-sm text-muted">{[a.time && `Pukul ${a.time}`, a.location].filter(Boolean).join(' · ')}</p>
      </div>

      {a.status === 'rencana' ? (
        <div className="mb-5 grid grid-cols-2 gap-2">
          <Button variant="primary" icon={<CheckCircle2 size={18} />} onClick={() => setFinishing(true)}>
            Tandai selesai
          </Button>
          <Button icon={<XCircle size={18} />} onClick={cancel}>
            Batalkan
          </Button>
        </div>
      ) : (
        <Button className="mb-5 w-full" icon={<RotateCcw size={18} />} onClick={reopen}>
          Kembalikan ke agenda
        </Button>
      )}

      <Section title="Detail">
        <Details
          items={[
            ['Penanggung jawab', a.pic],
            ['Deskripsi', a.description],
            ['Anggaran', a.budget ? rp(a.budget) : ''],
            ['Catatan', a.note],
            ['Hasil / catatan selesai', a.result],
            ['Diselesaikan', a.doneAt ? fmtStamp(a.doneAt) : ''],
          ]}
        />
      </Section>

      <Section
        title="Keuangan kegiatan"
        action={
          <button
            type="button"
            className="text-sm font-medium text-accent"
            onClick={() => openTx({ type: 'out', preset: { category: 'kegiatan', description: a.name, activityId: a.id, date: a.date <= todayISO() ? a.date : todayISO() } })}
          >
            + Catat biaya
          </button>
        }
      >
        {txs.length ? (
          <>
            <p className="mb-2 text-sm text-muted">
              Keluar {rp(spent.expense)}
              {spent.income ? ` · masuk ${rp(spent.income)}` : ''}
              {a.budget ? ` · sisa anggaran ${rp(a.budget - spent.expense)}` : ''}
            </p>
            <ListCard>
              {txs.map((t) => (
                <TxRow key={t.id} tx={t} />
              ))}
            </ListCard>
          </>
        ) : (
          <Empty icon={<Receipt size={28} />} title="Belum ada biaya tercatat" text="Biaya konsumsi atau honor yang dicatat dari sini akan terhubung ke kegiatan ini dan masuk ke kas." />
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

      {editing && <ActivityForm activity={a} onClose={() => setEditing(false)} />}
      {finishing && (
        <FinishSheet
          onClose={() => setFinishing(false)}
          onSave={(result) => {
            upsert('activities', { ...a, status: 'selesai', doneAt: Date.now(), result }, { area: 'kegiatan', text: `Kegiatan selesai: ${a.name}` })
            setFinishing(false)
            toast('Alhamdulillah, kegiatan ditandai selesai')
          }}
        />
      )}
    </Page>
  )
}

function FinishSheet({ onClose, onSave }: { onClose: () => void; onSave: (result: string) => void }) {
  const [result, setResult] = useState('')
  return (
    <Sheet open onClose={onClose} title="Tandai kegiatan selesai" footer={<Button variant="primary" size="lg" className="flex-1" onClick={() => onSave(result.trim())}>Simpan</Button>}>
      <Label label="Catatan hasil (opsional)" hint="Mis. jumlah peserta, materi, atau hal yang perlu diperbaiki.">
        <TextArea value={result} maxLength={1000} onChange={(e) => setResult(e.target.value)} rows={3} />
      </Label>
    </Sheet>
  )
}
