import { Logo } from '../components/Logo'
import { Card, Page, Section } from '../components/ui'

export default function About() {
  return (
    <Page title="Tentang & privasi" back>
      <div className="mb-6 flex flex-col items-center text-center">
        <Logo size={72} />
        <h2 className="mt-3 text-lg font-bold">Manajemen Musholamu</h2>
        <p className="text-sm text-muted">Versi 1.0.0</p>
        <p className="mt-2 max-w-sm text-sm text-muted">Alat sederhana bagi takmir, bendahara, dan relawan untuk mengelola amanah mushola dengan tertib dan transparan.</p>
      </div>
      <Section title="Privasi">
        <Card className="space-y-3 text-sm">
          <p>• Tidak perlu akun atau login, dan tidak ada server. Aplikasi tidak meminta izin internet.</p>
          <p>• Semua data (keuangan, inventaris, pengurus, catatan) tersimpan hanya di penyimpanan aplikasi di HP ini.</p>
          <p>• Tidak ada iklan, pelacak, atau analitik pihak ketiga.</p>
          <p>• Data donatur dicatat seperlunya. Donasi bisa dicatat anonim tanpa nama.</p>
          <p>• Data tidak ikut ke cadangan Google otomatis. Gunakan menu Cadangan & pemulihan untuk menyimpan file cadangan sendiri.</p>
        </Card>
      </Section>
      <Section title="Batas keamanan">
        <Card className="space-y-3 text-sm">
          <p>Penyimpanan lokal aplikasi <b>tidak terenkripsi</b> oleh aplikasi ini. PIN hanya mencegah orang lain membuka aplikasi dari layar HP; PIN tidak melindungi data dari orang yang punya akses teknis ke HP (root atau debug USB).</p>
          <p>File cadangan JSON, PDF, dan CSV juga tidak terenkripsi. Bagikan hanya kepada pengurus yang berwenang.</p>
          <p>Jika aplikasi dihapus atau datanya dibersihkan tanpa cadangan, data tidak dapat dikembalikan.</p>
        </Card>
      </Section>
    </Page>
  )
}
