import { KeyRound, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, Card, Chip, FieldError, Input, Label, ListCard, Page, Row, Section, Segmented, Sheet, TextArea, confirmDialog } from '../components/ui'
import { MUSHOLA_KINDS } from '../lib/defaults'
import { createPin, isValidPin } from '../lib/pin'
import { addCategory, removeCategory, saveProfile, setPrefs, useData } from '../lib/store'
import { toast } from '../lib/toast'
import type { Theme } from '../lib/types'

export default function Settings() {
  const d = useData()
  const nav = useNavigate()
  const [p, setP] = useState(d.profile)
  const [error, setError] = useState('')
  const [pinOpen, setPinOpen] = useState(false)
  const [catOpen, setCatOpen] = useState(false)
  const dirty = JSON.stringify(p) !== JSON.stringify(d.profile)

  const saveP = () => {
    if (!p.name.trim()) return setError('Nama mushola tidak boleh kosong.')
    saveProfile(p)
    setError('')
    toast('Profil mushola disimpan')
  }
  const removePin = async () => {
    if (!(await confirmDialog({ title: 'Matikan PIN?', text: 'Aplikasi bisa dibuka tanpa PIN.', confirm: 'Matikan', danger: true }))) return
    setPrefs({ pin: undefined })
    toast('PIN dimatikan')
  }

  return (
    <Page title="Pengaturan" back>
      <Section title="Profil mushola">
        <Card>
          <Label label="Nama mushola">
            <Input value={p.name} maxLength={80} onChange={(e) => setP({ ...p, name: e.target.value })} />
          </Label>
          <Label label="Lingkungan" group>
            <div className="flex flex-wrap gap-2">
              {MUSHOLA_KINDS.map((k) => (
                <Chip key={k} active={p.kind === k} onClick={() => setP({ ...p, kind: k })}>
                  {k}
                </Chip>
              ))}
            </div>
          </Label>
          <Label label="Alamat">
            <Input value={p.address} maxLength={200} onChange={(e) => setP({ ...p, address: e.target.value })} placeholder="Jalan, RT/RW" />
          </Label>
          <Label label="Kota / desa">
            <Input value={p.city} maxLength={80} onChange={(e) => setP({ ...p, city: e.target.value })} />
          </Label>
          <Label label="Kontak pengurus (opsional)">
            <Input value={p.contact} maxLength={80} onChange={(e) => setP({ ...p, contact: e.target.value })} />
          </Label>
          <Label label="Catatan">
            <TextArea value={p.note} maxLength={500} onChange={(e) => setP({ ...p, note: e.target.value })} rows={2} />
          </Label>
          <FieldError text={error} />
          <Button variant="primary" className="w-full" onClick={saveP} disabled={!dirty}>
            Simpan profil
          </Button>
        </Card>
      </Section>

      <Section title="Tampilan">
        <Segmented<Theme>
          value={d.prefs.theme}
          onChange={(theme) => setPrefs({ theme })}
          options={[
            { value: 'system', label: 'Ikuti HP' },
            { value: 'light', label: 'Terang' },
            { value: 'dark', label: 'Gelap' },
          ]}
        />
      </Section>

      <Section title="Keamanan">
        <Card>
          <div className="flex items-start gap-3">
            <KeyRound className="mt-0.5 shrink-0 text-accent" size={20} />
            <div className="flex-1">
              <p className="font-medium">PIN aplikasi {d.prefs.pin ? '· aktif' : '· mati'}</p>
              <p className="mt-1 text-sm text-muted">
                PIN mencegah orang lain membuka aplikasi di HP ini. PIN tidak mengenkripsi data: data tetap tersimpan biasa di penyimpanan aplikasi. Jika lupa PIN, data hanya bisa dipulihkan dengan
                menghapus data aplikasi lalu memulihkan file cadangan.
              </p>
            </div>
          </div>
          {d.prefs.pin && (
            <Label label="Kunci lagi setelah aplikasi ditinggal" group>
              <div className="mt-1 flex flex-wrap gap-2">
                {[
                  [0, 'Langsung'],
                  [60, '1 menit'],
                  [300, '5 menit'],
                  [1800, '30 menit'],
                ].map(([v, l]) => (
                  <Chip key={v} active={d.prefs.lockAfterSec === v} onClick={() => setPrefs({ lockAfterSec: v as number })}>
                    {l}
                  </Chip>
                ))}
              </div>
            </Label>
          )}
          <div className="mt-3 flex gap-2">
            <Button className="flex-1" onClick={() => setPinOpen(true)}>
              {d.prefs.pin ? 'Ganti PIN' : 'Aktifkan PIN'}
            </Button>
            {d.prefs.pin && (
              <Button variant="danger" onClick={removePin}>
                Matikan
              </Button>
            )}
          </div>
        </Card>
      </Section>

      <Section title="Data">
        <ListCard>
          <Row onClick={() => setCatOpen(true)} title="Kategori keuangan" sub={`${d.categories.filter((c) => !c.builtIn).length} kategori tambahan`} />
          <Row onClick={() => nav('/cadangan')} title="Cadangan & pemulihan" sub="Ekspor/impor JSON, hapus semua data" />
          <Row onClick={() => nav('/tentang')} title="Tentang & privasi" />
        </ListCard>
      </Section>

      {pinOpen && <PinSheet onClose={() => setPinOpen(false)} />}
      {catOpen && <CategorySheet onClose={() => setCatOpen(false)} />}
    </Page>
  )
}

function PinSheet({ onClose }: { onClose: () => void }) {
  const [pin, setPin] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async () => {
    if (!isValidPin(pin)) return setError('PIN harus 4 sampai 6 angka.')
    if (pin !== again) return setError('Kedua PIN tidak sama.')
    setBusy(true)
    try {
      setPrefs({ pin: await createPin(pin) })
      toast('PIN aktif. Ingat baik-baik PIN Anda.')
      onClose()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 6)
  return (
    <Sheet open onClose={onClose} title="Atur PIN" footer={<Button variant="primary" size="lg" className="flex-1" onClick={save} disabled={busy}>Simpan PIN</Button>}>
      <Label label="PIN baru (4–6 angka)">
        <Input type="password" inputMode="numeric" autoComplete="new-password" value={pin} onChange={(e) => { setPin(digits(e.target.value)); setError('') }} autoFocus />
      </Label>
      <Label label="Ulangi PIN">
        <Input type="password" inputMode="numeric" autoComplete="new-password" value={again} onChange={(e) => { setAgain(digits(e.target.value)); setError('') }} />
      </Label>
      <FieldError text={error} />
      <p className="text-xs text-muted">Buat cadangan data terlebih dahulu. Tidak ada cara memulihkan PIN yang lupa.</p>
    </Sheet>
  )
}

function CategorySheet({ onClose }: { onClose: () => void }) {
  const { categories, transactions } = useData()
  const [type, setType] = useState<'in' | 'out'>('in')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const add = () => {
    const r = addCategory(type, name)
    if (!r.ok) return setError(r.message)
    setName('')
    setError('')
    toast('Kategori ditambahkan')
  }
  const remove = async (id: string, n: string) => {
    if (!(await confirmDialog({ title: `Hapus kategori ${n}?`, confirm: 'Hapus', danger: true }))) return
    const r = removeCategory(id)
    if (!r.ok) toast(r.message, 'error')
  }
  const list = categories.filter((c) => c.type === type)
  return (
    <Sheet open onClose={onClose} title="Kategori keuangan">
      <Segmented
        className="mb-4"
        value={type}
        onChange={setType}
        options={[
          { value: 'in', label: 'Pemasukan' },
          { value: 'out', label: 'Pengeluaran' },
        ]}
      />
      <div className="mb-2 flex gap-2">
        <Input value={name} maxLength={40} onChange={(e) => { setName(e.target.value); setError('') }} placeholder="Nama kategori baru" />
        <Button variant="primary" onClick={add}>
          Tambah
        </Button>
      </div>
      <FieldError text={error} />
      <ListCard className="mt-3">
        {list.map((c) => (
          <Row
            key={c.id}
            title={c.name}
            sub={`${c.builtIn ? 'Bawaan' : 'Tambahan'} · ${transactions.filter((t) => t.category === c.id).length} transaksi`}
            right={
              c.builtIn ? undefined : (
                <button type="button" aria-label={`Hapus ${c.name}`} className="p-2 text-muted" onClick={() => remove(c.id, c.name)}>
                  <Trash2 size={18} />
                </button>
              )
            }
          />
        ))}
      </ListCard>
    </Sheet>
  )
}
