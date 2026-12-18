import { History, Minus, Pencil, Plus, Trash2, Wrench } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ItemForm } from '../components/ItemForm'
import { Badge, Button, Chip, Details, Empty, FieldError, Input, Label, ListCard, Page, Row, Section, Sheet, TextArea, confirmDialog } from '../components/ui'
import { fmtDate, todayISO } from '../lib/date'
import { CONDITIONS, conditionOf } from '../lib/defaults'
import { addInventoryLog, removeInventoryLog, removeRecord, upsert, useData } from '../lib/store'
import { toast } from '../lib/toast'
import type { Condition } from '../lib/types'

export default function ItemDetail() {
  const { id } = useParams()
  const d = useData()
  const nav = useNavigate()
  const item = d.inventory.find((i) => i.id === id)
  const [editing, setEditing] = useState(false)
  const [care, setCare] = useState(false)
  if (!item)
    return (
      <Page title="Barang" back>
        <Empty title="Barang tidak ditemukan" text="Mungkin sudah dihapus." />
      </Page>
    )
  const logs = d.inventoryLogs.filter((l) => l.itemId === item.id).sort((a, b) => (a.date === b.date ? b.at - a.at : a.date < b.date ? 1 : -1))
  const c = conditionOf(item.condition)

  const setQty = (q: number) => {
    if (q < 0) return
    upsert('inventory', { ...item, qty: q })
    addInventoryLog(item.id, 'ubah', `Jumlah ${item.qty} → ${q} ${item.unit}`, todayISO())
  }
  const setCond = (cond: Condition) => {
    if (cond === item.condition) return
    upsert('inventory', { ...item, condition: cond }, { area: 'inventaris', text: `Kondisi ${item.name}: ${conditionOf(cond).label.toLowerCase()}` })
    addInventoryLog(item.id, 'ubah', `Kondisi ${conditionOf(item.condition).label.toLowerCase()} → ${conditionOf(cond).label.toLowerCase()}`, todayISO())
  }
  const remove = async () => {
    const ok = await confirmDialog({ title: `Hapus ${item.name}?`, text: 'Data barang beserta riwayat perawatannya akan dihapus permanen.', confirm: 'Hapus', danger: true })
    if (!ok) return
    removeRecord('inventory', item.id, { area: 'inventaris', text: `Inventaris dihapus: ${item.name}` })
    nav(-1)
    toast('Barang dihapus')
  }

  return (
    <Page title={item.name} subtitle={item.category} back>
      <div className="mb-4 flex items-center gap-3 rounded-2xl border border-line bg-surface p-4">
        <div className="flex-1">
          <p className="text-xs text-muted">Jumlah</p>
          <p className="text-2xl font-bold">
            {item.qty} <span className="text-base font-medium text-muted">{item.unit}</span>
          </p>
        </div>
        <Button aria-label="Kurangi jumlah" className="w-12 px-0" onClick={() => setQty(item.qty - 1)} disabled={item.qty <= 0}>
          <Minus size={20} />
        </Button>
        <Button aria-label="Tambah jumlah" className="w-12 px-0" onClick={() => setQty(item.qty + 1)}>
          <Plus size={20} />
        </Button>
      </div>

      <Section title="Kondisi">
        <div className="flex flex-wrap gap-2">
          {CONDITIONS.map((x) => (
            <Chip key={x.id} active={item.condition === x.id} onClick={() => setCond(x.id)}>
              {x.label}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Informasi">
        <Details
          items={[
            ['Kondisi', <Badge key="k" tone={c.tone}>{c.label}</Badge>],
            ['Lokasi', item.location],
            ['Tanggal diterima', item.acquiredDate ? fmtDate(item.acquiredDate) : ''],
            ['Sumber', item.source],
            ['Catatan', item.note],
          ]}
        />
      </Section>

      <div className="mb-6 grid grid-cols-3 gap-2">
        <Button icon={<Wrench size={17} />} onClick={() => setCare(true)}>
          Perawatan
        </Button>
        <Button icon={<Pencil size={17} />} onClick={() => setEditing(true)}>
          Ubah
        </Button>
        <Button variant="danger" icon={<Trash2 size={17} />} onClick={remove}>
          Hapus
        </Button>
      </div>

      <Section title="Riwayat perawatan & perubahan">
        {logs.length ? (
          <ListCard>
            {logs.map((l) => (
              <Row
                key={l.id}
                icon={l.kind === 'perawatan' ? <Wrench size={18} className="text-gold" /> : <History size={18} className="text-muted" />}
                title={<span className="whitespace-normal text-sm font-normal">{l.text}</span>}
                sub={`${fmtDate(l.date)}${l.kind === 'perawatan' ? ' · Perawatan' : ''}`}
                right={
                  l.kind === 'perawatan' ? (
                    <button
                      type="button"
                      aria-label="Hapus catatan perawatan"
                      className="p-2 text-muted"
                      onClick={async () => (await confirmDialog({ title: 'Hapus catatan perawatan ini?', confirm: 'Hapus', danger: true })) && removeInventoryLog(l.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  ) : undefined
                }
              />
            ))}
          </ListCard>
        ) : (
          <Empty title="Belum ada riwayat" text="Catat perawatan seperti pencucian karpet atau servis AC." />
        )}
      </Section>

      {editing && <ItemForm item={item} onClose={() => setEditing(false)} />}
      {care && <CareForm itemId={item.id} itemName={item.name} onClose={() => setCare(false)} />}
    </Page>
  )
}

function CareForm({ itemId, itemName, onClose }: { itemId: string; itemName: string; onClose: () => void }) {
  const [date, setDate] = useState(todayISO())
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const save = () => {
    if (!text.trim()) return setError('Tulis perawatan yang dilakukan.')
    addInventoryLog(itemId, 'perawatan', text.trim(), date)
    toast('Catatan perawatan disimpan')
    onClose()
  }
  return (
    <Sheet open onClose={onClose} title={`Perawatan: ${itemName}`} footer={<Button variant="primary" size="lg" className="flex-1" onClick={save}>Simpan</Button>}>
      <Label label="Tanggal">
        <Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
      </Label>
      <Label label="Perawatan yang dilakukan" hint="Jika ada biaya, catat juga sebagai pengeluaran di menu Keuangan.">
        <TextArea value={text} maxLength={500} onChange={(e) => { setText(e.target.value); setError('') }} placeholder="Mis. Karpet dicuci oleh jasa laundry" />
      </Label>
      <FieldError text={error} />
    </Sheet>
  )
}
