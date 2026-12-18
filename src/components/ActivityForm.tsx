import { useState } from 'react'
import { todayISO } from '../lib/date'
import { ACTIVITY_KINDS } from '../lib/defaults'
import { upsert, useData } from '../lib/store'
import { toast } from '../lib/toast'
import type { Activity } from '../lib/types'
import { uid } from '../lib/util'
import { Button, Chip, FieldError, Input, Label, MoneyInput, Sheet, TextArea } from './ui'

export function ActivityForm({ activity, onClose, onSaved }: { activity?: Activity; onClose: () => void; onSaved?: (id: string) => void }) {
  const { people } = useData()
  const [name, setName] = useState(activity?.name ?? '')
  const [kind, setKind] = useState(activity?.kind ?? ACTIVITY_KINDS[0])
  const [date, setDate] = useState(activity?.date ?? todayISO())
  const [time, setTime] = useState(activity?.time ?? '')
  const [location, setLocation] = useState(activity?.location ?? 'Mushola')
  const [pic, setPic] = useState(activity?.pic ?? '')
  const [description, setDescription] = useState(activity?.description ?? '')
  const [budget, setBudget] = useState<number | null>(activity?.budget ?? null)
  const [note, setNote] = useState(activity?.note ?? '')
  const [error, setError] = useState('')

  const save = () => {
    if (!name.trim()) return setError('Nama kegiatan belum diisi.')
    if (!date) return setError('Pilih tanggal kegiatan.')
    const now = Date.now()
    const a: Activity = {
      id: activity?.id ?? uid(),
      name: name.trim(),
      kind,
      date,
      time,
      location: location.trim(),
      pic: pic.trim(),
      description: description.trim(),
      budget: budget && budget > 0 ? budget : undefined,
      note: note.trim(),
      status: activity?.status ?? 'rencana',
      doneAt: activity?.doneAt,
      result: activity?.result ?? '',
      createdAt: activity?.createdAt ?? now,
      updatedAt: now,
    }
    upsert('activities', a, { area: 'kegiatan', text: activity ? `Kegiatan diubah: ${a.name}` : `Kegiatan direncanakan: ${a.name}` })
    toast(activity ? 'Perubahan disimpan' : 'Kegiatan ditambahkan')
    onClose()
    onSaved?.(a.id)
  }

  const names = people.filter((p) => p.active).map((p) => p.name).slice(0, 12)

  return (
    <Sheet open onClose={onClose} title={activity ? 'Ubah kegiatan' : 'Kegiatan baru'} footer={<Button variant="primary" size="lg" className="flex-1" onClick={save}>Simpan</Button>}>
      <Label label="Jenis kegiatan" group>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          {ACTIVITY_KINDS.map((k) => (
            <Chip
              key={k}
              active={kind === k}
              onClick={() => {
                setKind(k)
                if (!name.trim() || ACTIVITY_KINDS.includes(name)) setName(k === 'Lainnya' ? '' : k)
              }}
            >
              {k}
            </Chip>
          ))}
        </div>
      </Label>
      <Label label="Nama kegiatan">
        <Input value={name} maxLength={100} onChange={(e) => { setName(e.target.value); setError('') }} placeholder="Mis. Kajian rutin bersama Ustadz Hasan" />
      </Label>
      <div className="grid grid-cols-2 gap-3">
        <Label label="Tanggal">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Label>
        <Label label="Waktu">
          <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </Label>
      </div>
      <Label label="Lokasi">
        <Input value={location} maxLength={100} onChange={(e) => setLocation(e.target.value)} />
      </Label>
      <Label label="Penanggung jawab">
        <Input value={pic} maxLength={80} onChange={(e) => setPic(e.target.value)} placeholder="Nama pengurus" list="pic-names" />
        <datalist id="pic-names">
          {names.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      </Label>
      <Label label="Deskripsi">
        <TextArea value={description} maxLength={1000} onChange={(e) => setDescription(e.target.value)} rows={2} />
      </Label>
      <Label label="Anggaran (opsional)">
        <MoneyInput value={budget} onChange={setBudget} />
      </Label>
      <Label label="Catatan (opsional)">
        <TextArea value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} rows={2} />
      </Label>
      <FieldError text={error} />
    </Sheet>
  )
}
