import { AlertTriangle, Download, RotateCcw, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button, Card, Empty, ListCard, Page, Row, Section, confirmDialog } from '../components/ui'
import { fmtStamp, todayISO } from '../lib/date'
import { exportFile, readFileText } from '../lib/share'
import { clearSnapshots, deleteSnapshot, listSnapshots, saveSnapshot, type Snapshot } from '../lib/snapshots'
import { exportPayload, parseImport } from '../lib/storage'
import { deleteEverything, getData, replaceAll, setPrefs, useData } from '../lib/store'
import { toast } from '../lib/toast'
import type { AppData } from '../lib/types'

const summary = (d: AppData) =>
  `${d.transactions.length} transaksi, ${d.inventory.length} inventaris, ${d.people.length} pengurus, ${d.activities.length} kegiatan, ${d.duties.length} jadwal, ${d.maintenance.length} pemeliharaan, ${d.notes.length} catatan`

export default function Backup() {
  const d = useData()
  const fileRef = useRef<HTMLInputElement>(null)
  const [snaps, setSnaps] = useState<Snapshot[] | null>(null)
  const refresh = () => listSnapshots().then(setSnaps, () => setSnaps([]))
  useEffect(() => {
    refresh()
  }, [])

  const exportJson = async () => {
    const name = (d.profile.name || 'mushola').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    const msg = await exportFile(`cadangan-${name}-${todayISO()}.json`, exportPayload(getData()), 'application/json', 'Simpan cadangan data')
    setPrefs({ lastExportAt: Date.now() })
    toast(msg)
  }

  const importJson = async (file: File) => {
    try {
      const incoming = parseImport(await readFileText(file))
      const ok = await confirmDialog({
        title: 'Pulihkan dari cadangan?',
        text: `File berisi ${summary(incoming)}. Seluruh data di HP ini akan DIGANTI. Salinan data sekarang disimpan dulu sebagai titik pemulihan.`,
        confirm: 'Pulihkan',
        danger: true,
      })
      if (!ok) return
      await saveSnapshot(getData(), 'manual').catch(() => {})
      replaceAll(incoming)
      refresh()
      toast('Data berhasil dipulihkan')
    } catch (e) {
      toast((e as Error).message || 'File tidak bisa dibaca.', 'error')
    }
  }

  const restoreSnap = async (s: Snapshot) => {
    if (!(await confirmDialog({ title: 'Kembalikan ke titik ini?', text: `${fmtStamp(s.at)}: ${s.transactions} transaksi. Data sekarang akan diganti.`, confirm: 'Kembalikan', danger: true }))) return
    await saveSnapshot(getData(), 'manual').catch(() => {})
    try {
      replaceAll(parseImport(JSON.stringify(s.data)))
      toast('Data dikembalikan')
    } catch {
      toast('Titik pemulihan rusak.', 'error')
    }
    refresh()
  }

  const wipe = async () => {
    const first = await confirmDialog({ title: 'Hapus seluruh data?', text: 'Semua transaksi, inventaris, pengurus, jadwal, kegiatan, dan catatan akan dihapus dari HP ini.', confirm: 'Lanjut', danger: true })
    if (!first) return
    const second = await confirmDialog({ title: 'Yakin? Tidak bisa dibatalkan.', text: 'Pastikan Anda sudah menyimpan file cadangan.', confirm: 'Hapus semuanya', danger: true })
    if (!second) return
    deleteEverything()
    await clearSnapshots().catch(() => {})
    refresh()
    toast('Seluruh data telah dihapus')
  }

  return (
    <Page title="Cadangan & pemulihan" back>
      <Card className="mb-5 border-gold/40 bg-gold-soft">
        <div className="flex gap-3">
          <AlertTriangle className="mt-0.5 shrink-0 text-gold" size={20} />
          <p className="text-sm">
            Data hanya tersimpan di HP ini. Jika aplikasi dihapus, data dibersihkan, atau HP hilang/rusak tanpa cadangan, <b>data tidak bisa dikembalikan</b>. Simpan file cadangan secara rutin ke Google
            Drive, WhatsApp, atau komputer.
          </p>
        </div>
      </Card>

      <Section title="File cadangan (JSON)">
        <Card>
          <p className="mb-1 text-sm">Isi data saat ini:</p>
          <p className="mb-3 text-sm text-muted">{summary(d)}</p>
          <p className="mb-3 text-xs text-muted">{d.prefs.lastExportAt ? `Cadangan terakhir: ${fmtStamp(d.prefs.lastExportAt)}` : 'Belum pernah membuat cadangan.'}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="primary" icon={<Download size={18} />} onClick={exportJson}>
              Buat cadangan
            </Button>
            <Button icon={<Upload size={18} />} onClick={() => fileRef.current?.click()}>
              Pulihkan
            </Button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json,text/plain"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void importJson(f)
            }}
          />
          <p className="mt-3 text-xs text-muted">PIN tidak ikut tersimpan di file cadangan. File cadangan tidak terenkripsi, jadi simpan di tempat yang aman.</p>
        </Card>
      </Section>

      <Section title="Titik pemulihan otomatis">
        <p className="mb-2 text-sm text-muted">Aplikasi menyimpan salinan harian (7 terakhir) di HP ini. Berguna jika ada data yang tidak sengaja terhapus. Ikut hilang jika aplikasi dihapus.</p>
        {snaps === null ? null : snaps.length ? (
          <ListCard>
            {snaps.map((s) => (
              <Row
                key={s.id}
                icon={<RotateCcw size={18} className="text-muted" />}
                title={fmtStamp(s.at)}
                sub={`${s.kind === 'auto' ? 'Otomatis' : 'Sebelum pemulihan'} · ${s.transactions} transaksi · ${s.records} data lain`}
                onClick={() => restoreSnap(s)}
                right={
                  <button
                    type="button"
                    aria-label="Hapus titik pemulihan"
                    className="p-2 text-muted"
                    onClick={async (e) => {
                      e.stopPropagation()
                      await deleteSnapshot(s.id)
                      refresh()
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                }
              />
            ))}
          </ListCard>
        ) : (
          <Empty title="Belum ada titik pemulihan" text="Dibuat otomatis sekali sehari setelah ada data." />
        )}
      </Section>

      <Section title="Zona berbahaya">
        <Button variant="danger" className="w-full" icon={<Trash2 size={18} />} onClick={wipe}>
          Hapus seluruh data
        </Button>
      </Section>
    </Page>
  )
}
