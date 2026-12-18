import { useState } from 'react'
import { todayISO } from '../lib/date'
import { FACILITY_EXAMPLES, PRIORITIES, WORK_STATUSES } from '../lib/defaults'
import { upsert } from '../lib/store'
import { toast } from '../lib/toast'
import type { Maintenance, Priority, WorkStatus } from '../lib/types'
import { uid } from '../lib/util'
import { Button, Chip, FieldError, Input, Label, MoneyInput, Sheet, TextArea } from './ui'

export function MaintenanceForm({ item, onClose }: { item?: Maintenance; onClose: () => void }) {
  const [facility, setFacility] = useState(item?.facility ?? '')
  const [problem, setProblem] = useState(item?.problem ?? '')
  const [reportDate, setReportDate] = useState(item?.reportDate ?? todayISO())
  const [priority, setPriority] = useState<Priority>(item?.priority ?? 'sedang')
  const [status, setStatus] = useState<WorkStatus>(item?.status ?? 'belum')
  const [estCost, setEst] = useState<number | null>(item?.estCost ?? null)
  const [actualCost, setActual] = useState<number | null>(item?.actualCost ?? null)
  const [resolution, setResolution] = useState(item?.resolution ?? '')
  const [error, setError] = useState('')

  const save = () => {
    if (!facility.trim()) return setError('Nama fasilitas belum diisi.')
    const now = Date.now()
    const m: Maintenance = {
      id: item?.id ?? uid(),
      facility: facility.trim(),
      problem: problem.trim(),
      reportDate,
      priority,
      status,
      estCost: estCost ?? undefined,
      actualCost: actualCost ?? undefined,
      resolution: resolution.trim(),
      finishedDate: status === 'selesai' ? item?.finishedDate ?? todayISO() : undefined,
      createdAt: item?.createdAt ?? now,
      updatedAt: now,
    }
    upsert('maintenance', m, { area: 'pemeliharaan', text: item ? `Pemeliharaan diperbarui: ${m.facility}` : `Laporan pemeliharaan: ${m.facility}` })
    toast(item ? 'Perubahan disimpan' : 'Laporan pemeliharaan dicatat')
    onClose()
  }

  return (
    <Sheet open onClose={onClose} title={item ? 'Ubah pemeliharaan' : 'Laporan pemeliharaan'} footer={<Button variant="primary" size="lg" className="flex-1" onClick={save}>Simpan</Button>}>
      {!item && (
        <Label label="Contoh" group>
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            {FACILITY_EXAMPLES.map((f) => (
              <Chip key={f} active={facility === f} onClick={() => setFacility(f)}>
                {f}
              </Chip>
            ))}
          </div>
        </Label>
      )}
      <Label label="Fasilitas">
        <Input value={facility} maxLength={80} onChange={(e) => { setFacility(e.target.value); setError('') }} placeholder="Mis. Keran tempat wudhu pria" />
      </Label>
      <Label label="Deskripsi masalah">
        <TextArea value={problem} maxLength={1000} onChange={(e) => setProblem(e.target.value)} rows={2} placeholder="Mis. Bocor di sambungan pipa, air menetes terus" />
      </Label>
      <Label label="Tanggal laporan">
        <Input type="date" value={reportDate} onChange={(e) => e.target.value && setReportDate(e.target.value)} />
      </Label>
      <Label label="Prioritas" group>
        <div className="flex flex-wrap gap-2">
          {PRIORITIES.map((p) => (
            <Chip key={p.id} active={priority === p.id} onClick={() => setPriority(p.id)}>
              {p.label}
            </Chip>
          ))}
        </div>
      </Label>
      <Label label="Status pekerjaan" group>
        <div className="flex flex-wrap gap-2">
          {WORK_STATUSES.map((s) => (
            <Chip key={s.id} active={status === s.id} onClick={() => setStatus(s.id)}>
              {s.label}
            </Chip>
          ))}
        </div>
      </Label>
      <div className="grid grid-cols-2 gap-3">
        <Label label="Estimasi biaya">
          <MoneyInput value={estCost} onChange={setEst} />
        </Label>
        <Label label="Biaya aktual">
          <MoneyInput value={actualCost} onChange={setActual} />
        </Label>
      </div>
      <Label label="Catatan penyelesaian">
        <TextArea value={resolution} maxLength={1000} onChange={(e) => setResolution(e.target.value)} rows={2} placeholder="Mis. Diganti pipa baru oleh Pak Slamet" />
      </Label>
      <FieldError text={error} />
    </Sheet>
  )
}
