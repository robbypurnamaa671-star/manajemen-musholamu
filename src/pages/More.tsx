import { DatabaseBackup, HandHeart, History, Info, NotebookPen, Settings, Wrench } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Logo } from '../components/Logo'
import { IconTile, ListCard, Page, Row, Section } from '../components/ui'
import { fmtStamp } from '../lib/date'
import { useData } from '../lib/store'

export default function More() {
  const d = useData()
  const nav = useNavigate()
  const donations = d.transactions.filter((t) => t.donation).length
  const openWork = d.maintenance.filter((m) => m.status === 'belum' || m.status === 'proses').length
  const important = d.notes.filter((n) => n.important).length
  return (
    <Page title="Lainnya">
      <div className="mb-6 flex items-center gap-3 rounded-2xl border border-line bg-surface p-4">
        <Logo size={48} />
        <div className="min-w-0">
          <p className="truncate font-semibold">{d.profile.name || 'Mushola'}</p>
          <p className="truncate text-sm text-muted">{[d.profile.kind, d.profile.city].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      <Section title="Administrasi">
        <ListCard>
          <Row onClick={() => nav('/donatur')} icon={<IconTile tone="gold"><HandHeart size={20} /></IconTile>} title="Donatur & infak" sub={`${donations} donasi tercatat`} />
          <Row onClick={() => nav('/pemeliharaan')} icon={<IconTile><Wrench size={20} /></IconTile>} title="Pemeliharaan fasilitas" sub={openWork ? `${openWork} pekerjaan belum selesai` : 'Atap, wudhu, listrik, AC, dan lainnya'} />
          <Row onClick={() => nav('/catatan')} icon={<IconTile><NotebookPen size={20} /></IconTile>} title="Dokumen & catatan" sub={`${d.notes.length} catatan${important ? ` · ${important} penting` : ''}`} />
          <Row onClick={() => nav('/aktivitas')} icon={<IconTile tone="muted"><History size={20} /></IconTile>} title="Riwayat aktivitas" sub="Semua pencatatan terbaru" />
        </ListCard>
      </Section>
      <Section title="Aplikasi">
        <ListCard>
          <Row onClick={() => nav('/pengaturan')} icon={<IconTile tone="muted"><Settings size={20} /></IconTile>} title="Pengaturan" sub="Profil mushola, PIN, tema, kategori" />
          <Row
            onClick={() => nav('/cadangan')}
            icon={<IconTile tone="muted"><DatabaseBackup size={20} /></IconTile>}
            title="Cadangan & pemulihan"
            sub={d.prefs.lastExportAt ? `Cadangan terakhir ${fmtStamp(d.prefs.lastExportAt)}` : 'Belum pernah membuat cadangan'}
          />
          <Row onClick={() => nav('/tentang')} icon={<IconTile tone="muted"><Info size={20} /></IconTile>} title="Tentang & privasi" />
        </ListCard>
      </Section>
    </Page>
  )
}
