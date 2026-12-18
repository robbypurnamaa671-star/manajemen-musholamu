import { Empty, ListCard, Page, Row } from '../components/ui'
import { fmtStamp } from '../lib/date'
import { useData } from '../lib/store'

const AREA: Record<string, string> = {
  keuangan: 'Keuangan', inventaris: 'Inventaris', kegiatan: 'Kegiatan', jadwal: 'Jadwal', pengurus: 'Pengurus', pemeliharaan: 'Pemeliharaan', catatan: 'Catatan', sistem: 'Sistem',
}

export default function ActivityLog() {
  const { log } = useData()
  return (
    <Page title="Riwayat aktivitas" subtitle="200 pencatatan terakhir" back>
      {log.length ? (
        <ListCard>
          {log.map((l) => (
            <Row key={l.id} title={<span className="whitespace-normal text-sm font-normal">{l.text}</span>} sub={`${AREA[l.area]} · ${fmtStamp(l.at)}`} />
          ))}
        </ListCard>
      ) : (
        <Empty title="Belum ada aktivitas" />
      )}
    </Page>
  )
}
