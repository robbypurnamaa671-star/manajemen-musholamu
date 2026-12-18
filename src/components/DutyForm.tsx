import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { addDays, fmtDate, todayISO } from '../lib/date'
import { DUTY_TYPES, PRAYERS, dutyLabel } from '../lib/defaults'
import { getData, removeRecord, setData, upsert, useData } from '../lib/store'
import { toast } from '../lib/toast'
import type { Duty, DutyType } from '../lib/types'
import { uid } from '../lib/util'
import { Button, Chip, FieldError, Input, Label, Select, Sheet, TextArea, Toggle, confirmDialog } from './ui'

const PRAYER_TIME: Record<string, string> = { Subuh: '04:30', Dzuhur: '12:00', Ashar: '15:15', Maghrib: '18:00', Isya: '19:15', Jumat: '11:45' }

export function DutyForm({ duty, date: initialDate, personId: initialPerson, onClose }: { duty?: Duty; date?: string; personId?: string; onClose: () => void }) {
  const { people } = useData()
  const active = people.filter((p) => p.active || p.id === duty?.personId)
  const [date, setDate] = useState(duty?.date ?? initialDate ?? todayISO())
  const [time, setTime] = useState(duty?.time ?? '')
  const [dutyType, setDutyType] = useState<DutyType>(duty?.dutyType ?? 'imam')
  const [personId, setPersonId] = useState(duty?.personId ?? initialPerson ?? (duty ? '' : active[0]?.id ?? ''))
  const [personName, setPersonName] = useState(duty && !duty.personId ? duty.personName : '')
  const [task, setTask] = useState(duty?.task ?? '')
  const [repeat, setRepeat] = useState(false)
  const [weeks, setWeeks] = useState(4)
  const [error, setError] = useState('')

  const pickPrayer = (p: string) => {
    setTask(p === 'Jumat' ? 'Sholat Jumat' : `Sholat ${p}`)
    setTime(PRAYER_TIME[p])
  }

  const save = () => {
    const person = people.find((p) => p.id === personId)
    const name = person?.name ?? personName.trim()
    if (!name) return setError('Pilih petugas atau tulis namanya.')
    if (!date) return setError('Pilih tanggal bertugas.')
    const now = Date.now()
    const base: Duty = {
      id: duty?.id ?? uid(),
      date,
      time,
      dutyType,
      personId: person?.id,
      personName: name,
      task: task.trim(),
      done: duty?.done ?? false,
      doneAt: duty?.doneAt,
      seriesId: duty?.seriesId,
      createdAt: duty?.createdAt ?? now,
      updatedAt: now,
    }
    if (!duty && repeat && weeks > 1) {
      const seriesId = uid()
      const list = Array.from({ length: weeks }, (_, i) => ({ ...base, id: uid(), seriesId, date: addDays(date, i * 7) }))
      setData((d) => ({
        ...d,
        duties: [...list, ...d.duties],
        log: [{ id: uid(), at: now, area: 'jadwal' as const, text: `Jadwal ${dutyLabel(dutyType).toLowerCase()} ${name} dibuat untuk ${weeks} pekan` }, ...d.log].slice(0, 200),
      }))
      toast(`${weeks} jadwal dibuat, setiap ${fmtDate(date, { weekday: true }).split(',')[0]}`)
    } else {
      upsert('duties', base, { area: 'jadwal', text: `${duty ? 'Jadwal diubah' : 'Jadwal ditambah'}: ${dutyLabel(dutyType)} ${name}, ${fmtDate(date, { short: true })}` })
      toast(duty ? 'Jadwal diperbarui' : 'Jadwal ditambahkan')
    }
    onClose()
  }

  const remove = async () => {
    if (!duty) return
    const series = duty.seriesId ? getData().duties.filter((x) => x.seriesId === duty.seriesId && x.date >= duty.date) : []
    if (series.length > 1) {
      const all = await confirmDialog({
        title: 'Hapus jadwal berulang?',
        text: `Jadwal ini bagian dari ${series.length} jadwal mingguan mulai tanggal ini. Hapus semuanya? Pilih Batal untuk memilih hapus satu saja.`,
        confirm: `Hapus ${series.length} jadwal`,
        danger: true,
      })
      if (all) {
        const ids = new Set(series.map((x) => x.id))
        setData((d) => ({ ...d, duties: d.duties.filter((x) => !ids.has(x.id)) }))
        toast(`${series.length} jadwal dihapus`)
        return onClose()
      }
    }
    const ok = await confirmDialog({ title: 'Hapus jadwal ini?', text: `${dutyLabel(duty.dutyType)} · ${duty.personName} · ${fmtDate(duty.date)}`, confirm: 'Hapus', danger: true })
    if (!ok) return
    removeRecord('duties', duty.id, { area: 'jadwal', text: `Jadwal dihapus: ${duty.personName}, ${fmtDate(duty.date, { short: true })}` })
    toast('Jadwal dihapus')
    onClose()
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={duty ? 'Ubah jadwal petugas' : 'Jadwal petugas baru'}
      footer={
        <>
          {duty && (
            <Button variant="danger" size="lg" aria-label="Hapus jadwal" onClick={remove}>
              <Trash2 size={18} />
            </Button>
          )}
          <Button variant="primary" size="lg" className="flex-1" onClick={save}>
            Simpan
          </Button>
        </>
      }
    >
      <Label label="Jenis petugas" group>
        <div className="flex flex-wrap gap-2">
          {DUTY_TYPES.map((t) => (
            <Chip key={t.id} active={dutyType === t.id} onClick={() => setDutyType(t.id)}>
              {t.label}
            </Chip>
          ))}
        </div>
      </Label>
      <Label label="Petugas" hint={active.length ? undefined : 'Tambahkan data pengurus di menu Pengurus agar bisa dipilih dari daftar.'}>
        <Select
          value={personId}
          onChange={(v) => {
            setPersonId(v)
            setError('')
          }}
          options={[...active.map((p) => ({ value: p.id, label: p.name })), { value: '', label: 'Nama lain (tulis manual)…' }]}
        />
      </Label>
      {!personId && (
        <Label label="Nama petugas">
          <Input value={personName} maxLength={80} onChange={(e) => { setPersonName(e.target.value); setError('') }} placeholder="Mis. Pak Darto" />
        </Label>
      )}
      {(dutyType === 'imam' || dutyType === 'muazin') && (
        <Label label="Waktu sholat" group>
          <div className="flex flex-wrap gap-2">
            {PRAYERS.map((p) => (
              <Chip key={p} active={task === `Sholat ${p}`} onClick={() => pickPrayer(p)}>
                {p}
              </Chip>
            ))}
          </div>
        </Label>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Label label="Tanggal">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Label>
        <Label label="Jam (opsional)">
          <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </Label>
      </div>
      <Label label="Tugas">
        <TextArea value={task} maxLength={200} onChange={(e) => setTask(e.target.value)} rows={2} placeholder="Mis. Membersihkan tempat wudhu dan menyapu teras" />
      </Label>
      {!duty && (
        <div className="mb-3 rounded-xl border border-line px-3">
          <Toggle checked={repeat} onChange={setRepeat} label="Ulangi setiap pekan" hint="Membuat jadwal yang sama di hari yang sama tiap pekan." />
          {repeat && (
            <div className="flex items-center gap-2 pb-3">
              <span className="text-sm text-muted">Selama</span>
              {[4, 8, 12].map((w) => (
                <Chip key={w} active={weeks === w} onClick={() => setWeeks(w)}>
                  {w} pekan
                </Chip>
              ))}
            </div>
          )}
        </div>
      )}
      <FieldError text={error} />
    </Sheet>
  )
}
