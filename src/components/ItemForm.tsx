import { useState } from 'react'
import { todayISO } from '../lib/date'
import { CONDITIONS, INVENTORY_CATEGORIES, INVENTORY_EXAMPLES, conditionOf } from '../lib/defaults'
import { addInventoryLog, upsert } from '../lib/store'
import { toast } from '../lib/toast'
import type { Condition, InventoryItem } from '../lib/types'
import { uid } from '../lib/util'
import { Button, Chip, FieldError, Input, Label, Sheet, TextArea } from './ui'

export function ItemForm({ item, onClose, onSaved }: { item?: InventoryItem; onClose: () => void; onSaved?: (id: string) => void }) {
  const [name, setName] = useState(item?.name ?? '')
  const [category, setCategory] = useState(item?.category ?? INVENTORY_CATEGORIES[0])
  const [qty, setQty] = useState(String(item?.qty ?? 1))
  const [unit, setUnit] = useState(item?.unit ?? 'buah')
  const [condition, setCondition] = useState<Condition>(item?.condition ?? 'baik')
  const [location, setLocation] = useState(item?.location ?? '')
  const [acquiredDate, setAcquired] = useState(item?.acquiredDate ?? '')
  const [source, setSource] = useState(item?.source ?? '')
  const [note, setNote] = useState(item?.note ?? '')
  const [error, setError] = useState('')

  const save = () => {
    const q = Number(qty)
    if (!name.trim()) return setError('Nama barang belum diisi.')
    if (!Number.isInteger(q) || q < 0) return setError('Jumlah harus bilangan bulat 0 atau lebih.')
    const now = Date.now()
    const next: InventoryItem = {
      id: item?.id ?? uid(),
      name: name.trim(),
      category,
      qty: q,
      unit: unit.trim() || 'buah',
      condition,
      location: location.trim(),
      acquiredDate: acquiredDate || undefined,
      source: source.trim(),
      note: note.trim(),
      createdAt: item?.createdAt ?? now,
      updatedAt: now,
    }
    upsert('inventory', next, { area: 'inventaris', text: item ? `Inventaris diubah: ${next.name}` : `Inventaris ditambah: ${next.name} (${q} ${next.unit})` })
    // change history
    if (!item) addInventoryLog(next.id, 'tambah', `Barang dicatat: ${q} ${next.unit}, kondisi ${conditionOf(condition).label.toLowerCase()}`, todayISO())
    else {
      const changes: string[] = []
      if (item.qty !== q) changes.push(`jumlah ${item.qty} → ${q}`)
      if (item.condition !== condition) changes.push(`kondisi ${conditionOf(item.condition).label.toLowerCase()} → ${conditionOf(condition).label.toLowerCase()}`)
      if (item.location !== next.location) changes.push(`lokasi → ${next.location || '-'}`)
      if (item.name !== next.name) changes.push(`nama → ${next.name}`)
      if (changes.length) addInventoryLog(next.id, 'ubah', 'Perubahan: ' + changes.join(', '), todayISO())
    }
    toast(item ? 'Perubahan disimpan' : 'Barang ditambahkan')
    onClose()
    onSaved?.(next.id)
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={item ? 'Ubah barang' : 'Tambah inventaris'}
      footer={
        <Button variant="primary" size="lg" className="flex-1" onClick={save}>
          Simpan
        </Button>
      }
    >
      {!item && (
        <Label label="Contoh cepat" group>
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            {INVENTORY_EXAMPLES.map((e) => (
              <Chip
                key={e.name}
                active={name === e.name}
                onClick={() => {
                  setName(e.name)
                  setCategory(e.category)
                  setUnit(e.unit)
                }}
              >
                {e.name}
              </Chip>
            ))}
          </div>
        </Label>
      )}
      <Label label="Nama barang">
        <Input value={name} maxLength={80} onChange={(e) => { setName(e.target.value); setError('') }} placeholder="Mis. Karpet sajadah" />
      </Label>
      <Label label="Kategori" group>
        <div className="flex flex-wrap gap-2">
          {INVENTORY_CATEGORIES.map((c) => (
            <Chip key={c} active={category === c} onClick={() => setCategory(c)}>
              {c}
            </Chip>
          ))}
        </div>
      </Label>
      <div className="grid grid-cols-2 gap-3">
        <Label label="Jumlah">
          <Input inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, '').slice(0, 7))} />
        </Label>
        <Label label="Satuan">
          <Input value={unit} maxLength={20} onChange={(e) => setUnit(e.target.value)} placeholder="buah, set, gulung" />
        </Label>
      </div>
      <Label label="Kondisi" group>
        <div className="flex flex-wrap gap-2">
          {CONDITIONS.map((c) => (
            <Chip key={c.id} active={condition === c.id} onClick={() => setCondition(c.id)}>
              {c.label}
            </Chip>
          ))}
        </div>
      </Label>
      <Label label="Lokasi penyimpanan">
        <Input value={location} maxLength={80} onChange={(e) => setLocation(e.target.value)} placeholder="Mis. Lemari belakang" />
      </Label>
      <Label label="Tanggal pembelian / penerimaan (opsional)">
        <Input type="date" value={acquiredDate} onChange={(e) => setAcquired(e.target.value)} />
      </Label>
      <Label label="Sumber barang">
        <Input value={source} maxLength={80} onChange={(e) => setSource(e.target.value)} placeholder="Mis. Dibeli dari kas, wakaf jamaah" />
      </Label>
      <Label label="Catatan (opsional)">
        <TextArea value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} rows={2} />
      </Label>
      <FieldError text={error} />
    </Sheet>
  )
}
