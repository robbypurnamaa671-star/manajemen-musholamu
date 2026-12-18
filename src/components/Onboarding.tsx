// First run: name the mushola and optionally carry over the current cash from the paper book.
import { ShieldCheck, WifiOff } from 'lucide-react'
import { useState } from 'react'
import { todayISO } from '../lib/date'
import { MUSHOLA_KINDS } from '../lib/defaults'
import { saveProfile, saveTx, setPrefs, useData } from '../lib/store'
import { uid } from '../lib/util'
import { Logo } from './Logo'
import { Button, Chip, FieldError, Input, Label, MoneyInput } from './ui'

export default function Onboarding() {
  const { profile } = useData()
  const [step, setStep] = useState(0)
  const [name, setName] = useState(profile.name)
  const [kind, setKind] = useState(profile.kind)
  const [city, setCity] = useState(profile.city)
  const [opening, setOpening] = useState<number | null>(null)
  const [error, setError] = useState('')

  const finish = () => {
    if (!name.trim()) {
      setError('Isi nama mushola terlebih dahulu.')
      return
    }
    saveProfile({ ...profile, name: name.trim(), kind, city: city.trim() })
    if (opening && opening > 0) {
      saveTx({
        id: uid(), type: 'in', amount: opening, category: 'saldo-awal', date: todayISO(), party: 'Buku kas lama',
        description: 'Saldo awal kas', note: 'Dipindahkan dari pencatatan sebelumnya', createdAt: Date.now(), updatedAt: Date.now(),
      })
    }
    setPrefs({ onboarded: true })
  }

  return (
    <div className="pt-safe pb-safe fixed inset-0 z-50 overflow-y-auto bg-bg" role="dialog" aria-modal="true" aria-label="Selamat datang">
      <div className="mx-auto flex min-h-full max-w-md flex-col px-6 py-8">
        {step === 0 ? (
          <>
            <div className="hero hero-pattern -mx-6 -mt-8 mb-6 flex flex-col items-center px-6 pb-10 pt-14 text-center text-white">
              <Logo size={76} />
              <h1 className="mt-5 text-2xl font-bold">Manajemen Musholamu</h1>
              <p className="mt-2 max-w-xs text-sm text-white/85">Catat kas, inventaris, kegiatan, dan jadwal petugas mushola dengan rapi dan transparan.</p>
            </div>
            <ul className="space-y-4 text-[15px]">
              <li className="flex gap-3">
                <WifiOff className="mt-0.5 shrink-0 text-accent" size={20} />
                <span>Berjalan tanpa internet dan tanpa akun. Semua data tersimpan di HP ini.</span>
              </li>
              <li className="flex gap-3">
                <ShieldCheck className="mt-0.5 shrink-0 text-accent" size={20} />
                <span>Data bisa hilang jika aplikasi dihapus. Rutin buat cadangan dari menu <b>Lainnya › Cadangan & pemulihan</b>.</span>
              </li>
            </ul>
            <div className="mt-auto pt-8">
              <Button variant="primary" size="lg" className="w-full" onClick={() => setStep(1)}>
                Mulai
              </Button>
            </div>
          </>
        ) : (
          <>
            <h1 className="text-xl font-bold">Profil mushola</h1>
            <p className="mb-5 mt-1 text-sm text-muted">Bisa diubah kapan saja di Pengaturan.</p>
            <Label label="Nama mushola">
              <Input value={name} maxLength={80} onChange={(e) => { setName(e.target.value); setError('') }} placeholder="Mis. Mushola Al-Ikhlas" autoFocus />
            </Label>
            <Label label="Lingkungan" group>
              <div className="flex flex-wrap gap-2">
                {MUSHOLA_KINDS.map((k) => (
                  <Chip key={k} active={kind === k} onClick={() => setKind(k)}>
                    {k}
                  </Chip>
                ))}
              </div>
            </Label>
            <Label label="Kota / desa (opsional)" hint="Dipakai di bagian tanda tangan laporan.">
              <Input value={city} maxLength={80} onChange={(e) => setCity(e.target.value)} placeholder="Mis. Sleman" />
            </Label>
            <Label label="Saldo kas saat ini (opsional)" hint="Jika sebelumnya dicatat di buku, masukkan sisa kas sekarang sebagai saldo awal.">
              <MoneyInput value={opening} onChange={setOpening} />
            </Label>
            <FieldError text={error} />
            <div className="mt-auto flex gap-2 pt-6">
              <Button variant="ghost" size="lg" onClick={() => setStep(0)}>
                Kembali
              </Button>
              <Button variant="primary" size="lg" className="flex-1" onClick={finish}>
                Simpan dan mulai
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
