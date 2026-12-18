import { useState } from 'react'
import { ROLES } from '../lib/defaults'
import { upsert } from '../lib/store'
import { toast } from '../lib/toast'
import type { Person } from '../lib/types'
import { uid } from '../lib/util'
import { Button, Chip, FieldError, Input, Label, Sheet, TextArea, Toggle } from './ui'

export function PersonForm({ person, onClose }: { person?: Person; onClose: () => void }) {
  const [name, setName] = useState(person?.name ?? '')
  const [role, setRole] = useState(person?.role ?? 'relawan')
  const [phone, setPhone] = useState(person?.phone ?? '')
  const [address, setAddress] = useState(person?.address ?? '')
  const [startDate, setStart] = useState(person?.startDate ?? '')
  const [active, setActive] = useState(person?.active ?? true)
  const [note, setNote] = useState(person?.note ?? '')
  const [error, setError] = useState('')

  const save = () => {
    if (!name.trim()) return setError('Nama belum diisi.')
    const now = Date.now()
    const p: Person = {
      id: person?.id ?? uid(),
      name: name.trim(),
      role,
      phone: phone.trim(),
      address: address.trim(),
      startDate: startDate || undefined,
      active,
      note: note.trim(),
      createdAt: person?.createdAt ?? now,
      updatedAt: now,
    }
    upsert('people', p, { area: 'pengurus', text: person ? `Data ${p.name} diperbarui` : `Pengurus ditambah: ${p.name}` })
    toast(person ? 'Data disimpan' : `${p.name} ditambahkan`)
    onClose()
  }

  return (
    <Sheet open onClose={onClose} title={person ? 'Ubah data' : 'Tambah pengurus / relawan'} footer={<Button variant="primary" size="lg" className="flex-1" onClick={save}>Simpan</Button>}>
      <Label label="Nama lengkap">
        <Input value={name} maxLength={80} onChange={(e) => { setName(e.target.value); setError('') }} placeholder="Mis. H. Ahmad Fauzi" />
      </Label>
      <Label label="Jabatan" group>
        <div className="flex flex-wrap gap-2">
          {ROLES.map(([id, label]) => (
            <Chip key={id} active={role === id} onClick={() => setRole(id)}>
              {label}
            </Chip>
          ))}
        </div>
      </Label>
      <Label label="Nomor telepon (opsional)">
        <Input type="tel" inputMode="tel" value={phone} maxLength={30} onChange={(e) => setPhone(e.target.value)} placeholder="08…" />
      </Label>
      <Label label="Alamat (opsional)">
        <Input value={address} maxLength={200} onChange={(e) => setAddress(e.target.value)} placeholder="Mis. Blok C3 / RT 02" />
      </Label>
      <Label label="Mulai bertugas (opsional)">
        <Input type="date" value={startDate} onChange={(e) => setStart(e.target.value)} />
      </Label>
      <div className="mb-3 rounded-xl border border-line px-3">
        <Toggle checked={active} onChange={setActive} label="Masih aktif" hint="Pengurus nonaktif tetap tersimpan, tapi tidak muncul di pilihan jadwal." />
      </div>
      <Label label="Catatan (opsional)">
        <TextArea value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} rows={2} />
      </Label>
      <p className="mb-3 text-xs text-muted">Hanya nama dan jabatan yang wajib. Data lain boleh dikosongkan.</p>
      <FieldError text={error} />
    </Sheet>
  )
}
