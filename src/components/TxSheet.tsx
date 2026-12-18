// The one form for recording income, expense and donations (and editing them).
import { ArrowDownLeft, ArrowUpRight, HandCoins } from 'lucide-react'
import { useState } from 'react'
import { todayISO } from '../lib/date'
import { DONATION_KINDS } from '../lib/defaults'
import { rp } from '../lib/money'
import { closeTx, useTxSheet, type TxSheetState } from '../lib/sheets'
import { saveTx, useData } from '../lib/store'
import { toast } from '../lib/toast'
import type { DonationKind, Transaction, TxType } from '../lib/types'
import { cx, uid } from '../lib/util'
import { Button, Chip, FieldError, Input, Label, MoneyInput, Segmented, Sheet, TextArea, Toggle, confirmDialog } from './ui'

const QUICK = [10_000, 20_000, 50_000, 100_000, 500_000]

export default function TxSheetHost() {
  const s = useTxSheet()
  if (!s) return null
  return <TxForm key={s.key} s={s} />
}

function TxForm({ s }: { s: TxSheetState }) {
  const data = useData()
  const editing = s.editId ? data.transactions.find((t) => t.id === s.editId) : undefined
  const [type, setType] = useState<TxType>(editing?.type ?? s.type)
  const [amount, setAmount] = useState<number | null>(editing?.amount ?? s.preset?.amount ?? null)
  const [date, setDate] = useState(editing?.date ?? s.preset?.date ?? todayISO())
  const [party, setParty] = useState(editing?.party ?? s.preset?.party ?? '')
  const [description, setDescription] = useState(editing?.description ?? s.preset?.description ?? '')
  const [note, setNote] = useState(editing?.note ?? '')
  const [isDonation, setIsDonation] = useState(!!editing?.donation || !!s.donation)
  const [dKind, setDKind] = useState<DonationKind>(editing?.donation?.kind ?? s.donation ?? 'infak')
  const [anonymous, setAnonymous] = useState(editing?.donation ? editing.donation.anonymous : true)
  const [donor, setDonor] = useState(editing?.donation?.donorName ?? '')
  const defaultCat = (t: TxType) => {
    if (s.donation && t === 'in') return DONATION_KINDS.find((d) => d.id === s.donation)!.category
    return t === 'in' ? 'infak-harian' : 'listrik'
  }
  const [category, setCategory] = useState(editing?.category ?? s.preset?.category ?? defaultCat(s.type))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const cats = data.categories.filter((c) => c.type === type)
  const switchType = (t: TxType) => {
    setType(t)
    setCategory(defaultCat(t))
    if (t === 'out') setIsDonation(false)
    setError('')
  }
  const pickKind = (k: DonationKind) => {
    setDKind(k)
    setCategory(DONATION_KINDS.find((d) => d.id === k)!.category)
  }

  const submit = async () => {
    if (busy) return
    if (date > todayISO()) {
      const ok = await confirmDialog({ title: 'Tanggal di masa depan', text: 'Tanggal transaksi belum terjadi. Tetap simpan?', confirm: 'Simpan' })
      if (!ok) return
    }
    if (isDonation && !anonymous && !donor.trim()) {
      setError('Isi nama donatur, atau aktifkan pilihan anonim.')
      return
    }
    const tx: Transaction = {
      id: editing?.id ?? uid(),
      type,
      amount: amount ?? 0,
      category,
      date,
      party,
      description,
      note,
      createdAt: editing?.createdAt ?? Date.now(),
      updatedAt: Date.now(),
    }
    if (type === 'in' && isDonation) tx.donation = { kind: dKind, anonymous, donorName: anonymous ? '' : donor.trim() }
    const mId = editing?.maintenanceId ?? s.preset?.maintenanceId
    const aId = editing?.activityId ?? s.preset?.activityId
    if (mId) tx.maintenanceId = mId
    if (aId) tx.activityId = aId
    setBusy(true)
    let r = saveTx(tx)
    if (!r.ok && 'duplicate' in r) {
      const ok = await confirmDialog({
        title: 'Transaksi serupa sudah ada',
        text: `Sudah ada ${type === 'in' ? 'pemasukan' : 'pengeluaran'} ${rp(tx.amount)} dengan kategori dan tanggal yang sama. Simpan lagi sebagai transaksi terpisah?`,
        confirm: 'Tetap simpan',
      })
      if (!ok) {
        setBusy(false)
        return
      }
      r = saveTx(tx, { allowDuplicate: true })
    }
    setBusy(false)
    if (!r.ok) {
      setError(r.message)
      return
    }
    closeTx()
    toast(editing ? 'Perubahan disimpan' : type === 'in' ? `Pemasukan ${rp(tx.amount)} dicatat` : `Pengeluaran ${rp(tx.amount)} dicatat`)
  }

  const title = editing ? 'Ubah transaksi' : isDonation ? 'Catat donasi / infak' : type === 'in' ? 'Catat pemasukan' : 'Catat pengeluaran'

  return (
    <Sheet
      open
      onClose={closeTx}
      title={title}
      footer={
        <Button variant="primary" size="lg" className="flex-1" onClick={submit} disabled={busy}>
          {editing ? 'Simpan perubahan' : 'Simpan'}
        </Button>
      }
    >
      {!s.donation && (
        <Segmented
          className="mb-4"
          value={type}
          onChange={switchType}
          options={[
            { value: 'in', label: <span className="inline-flex items-center gap-1.5"><ArrowDownLeft size={16} /> Pemasukan</span> },
            { value: 'out', label: <span className="inline-flex items-center gap-1.5"><ArrowUpRight size={16} /> Pengeluaran</span> },
          ]}
        />
      )}
      <Label label="Nominal">
        <MoneyInput big value={amount} onChange={(v) => { setAmount(v); setError('') }} autoFocus={!editing} />
      </Label>
      <div className="no-scrollbar -mx-4 -mt-2 mb-4 flex gap-2 overflow-x-auto px-4">
        {QUICK.map((q) => (
          <Chip key={q} active={amount === q} onClick={() => setAmount(q)}>
            {rp(q)}
          </Chip>
        ))}
      </div>

      {type === 'in' && (
        <div className="mb-3 rounded-xl border border-line bg-surface-2 px-3">
          <Toggle checked={isDonation} onChange={setIsDonation} label="Catat sebagai donasi / infak" hint="Tampil juga di halaman Donatur & Infak." />
        </div>
      )}

      {type === 'in' && isDonation ? (
        <>
          <Label label="Jenis donasi" group>
            <div className="flex flex-wrap gap-2">
              {DONATION_KINDS.map((k) => (
                <Chip key={k.id} active={dKind === k.id} onClick={() => pickKind(k.id)}>
                  {k.label}
                </Chip>
              ))}
            </div>
          </Label>
          <div className="mb-3 rounded-xl border border-line px-3">
            <Toggle checked={anonymous} onChange={setAnonymous} label="Donatur anonim (hamba Allah)" hint="Nama tidak disimpan." />
          </div>
          {!anonymous && (
            <Label label="Nama donatur" hint="Cukup nama panggilan. Tidak perlu nomor HP atau alamat.">
              <Input value={donor} maxLength={80} onChange={(e) => setDonor(e.target.value)} placeholder="Mis. Bapak Ahmad" />
            </Label>
          )}
        </>
      ) : null}

      <Label label="Kategori" group>
        <div className="flex flex-wrap gap-2">
          {cats.map((c) => (
            <Chip key={c.id} active={category === c.id} onClick={() => setCategory(c.id)}>
              {c.name}
            </Chip>
          ))}
        </div>
      </Label>
      <Label label="Tanggal">
        <Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
      </Label>
      <Label label={type === 'in' ? 'Sumber pemasukan' : 'Penerima / tujuan pembayaran'}>
        <Input
          value={party}
          maxLength={120}
          onChange={(e) => setParty(e.target.value)}
          placeholder={type === 'in' ? 'Mis. Kotak amal depan, Jamaah RT 03' : 'Mis. PLN, Toko Berkah'}
        />
      </Label>
      <Label label="Keterangan">
        <Input value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} placeholder={type === 'in' ? 'Mis. Infak Jumat pekan ke-2' : 'Mis. Token listrik Desember'} />
      </Label>
      <Label label="Catatan tambahan (opsional)">
        <TextArea value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} rows={2} />
      </Label>
      <FieldError text={error} />
      <p className={cx('text-xs text-muted', !editing && 'hidden')}>
        <HandCoins size={12} className="mr-1 inline" />
        Saldo kas langsung dihitung ulang setelah perubahan disimpan.
      </p>
    </Sheet>
  )
}
