import { Copy, Pencil, Trash2 } from 'lucide-react'
import { useNavigate, useParams } from 'react-router'
import { Button, Details, Empty, Page, confirmDialog } from '../components/ui'
import { fmtDate, fmtStamp, todayISO } from '../lib/date'
import { donationLabel } from '../lib/defaults'
import { balanceAt, categoryName } from '../lib/finance'
import { rp } from '../lib/money'
import { openTx } from '../lib/sheets'
import { deleteTx, restoreTx, useData } from '../lib/store'
import { toast } from '../lib/toast'

export default function TxDetail() {
  const { id } = useParams()
  const d = useData()
  const nav = useNavigate()
  const tx = d.transactions.find((t) => t.id === id)
  if (!tx)
    return (
      <Page title="Transaksi" back>
        <Empty title="Transaksi tidak ditemukan" text="Mungkin sudah dihapus." />
      </Page>
    )

  const remove = async () => {
    const ok = await confirmDialog({
      title: 'Hapus transaksi?',
      text: `${tx.type === 'in' ? 'Pemasukan' : 'Pengeluaran'} ${rp(tx.amount)} pada ${fmtDate(tx.date)} akan dihapus dan saldo kas dihitung ulang.`,
      confirm: 'Hapus',
      danger: true,
    })
    if (!ok) return
    const copy = tx
    deleteTx(tx.id)
    nav(-1)
    toast('Transaksi dihapus', 'ok', { label: 'Batal', run: () => restoreTx(copy) })
  }

  const maint = tx.maintenanceId ? d.maintenance.find((m) => m.id === tx.maintenanceId) : undefined
  const act = tx.activityId ? d.activities.find((a) => a.id === tx.activityId) : undefined

  return (
    <Page title={tx.type === 'in' ? 'Detail pemasukan' : 'Detail pengeluaran'} back>
      <div className="mb-4 rounded-2xl border border-line bg-surface p-5 text-center">
        <p className="text-sm text-muted">{categoryName(d.categories, tx.category)}</p>
        <p className={tx.type === 'in' ? 'mt-1 text-3xl font-bold text-in' : 'mt-1 text-3xl font-bold text-out'}>
          {tx.type === 'in' ? '+' : '−'}
          {rp(tx.amount)}
        </p>
        <p className="mt-1 text-sm text-muted">{fmtDate(tx.date, { weekday: true })}</p>
      </div>
      <Details
        items={[
          ['Keterangan', tx.description],
          [tx.type === 'in' ? 'Sumber' : 'Penerima', tx.party],
          ['Jenis donasi', tx.donation ? donationLabel(tx.donation.kind) : undefined],
          ['Donatur', tx.donation ? (tx.donation.anonymous ? 'Hamba Allah (anonim)' : tx.donation.donorName) : undefined],
          ['Pemeliharaan', maint ? <button type="button" className="text-accent underline" onClick={() => nav(`/pemeliharaan/${maint.id}`)}>{maint.facility}</button> : undefined],
          ['Kegiatan', act ? <button type="button" className="text-accent underline" onClick={() => nav(`/kegiatan/${act.id}`)}>{act.name}</button> : undefined],
          ['Catatan', tx.note],
          ['Saldo kas di akhir hari itu', rp(balanceAt(d.transactions, tx.date))],
          ['Dicatat', fmtStamp(tx.createdAt)],
          ['Terakhir diubah', tx.updatedAt - tx.createdAt > 1000 ? fmtStamp(tx.updatedAt) : undefined],
        ]}
      />
      <div className="mt-5 grid grid-cols-3 gap-2">
        <Button icon={<Pencil size={17} />} onClick={() => openTx({ type: tx.type, editId: tx.id })}>
          Ubah
        </Button>
        <Button
          icon={<Copy size={17} />}
          onClick={() =>
            openTx({
              type: tx.type,
              donation: tx.donation?.kind,
              preset: { amount: tx.amount, category: tx.category, description: tx.description, party: tx.party, date: todayISO() },
            })
          }
        >
          Salin
        </Button>
        <Button variant="danger" icon={<Trash2 size={17} />} onClick={remove}>
          Hapus
        </Button>
      </div>
      <p className="mt-3 text-center text-xs text-muted">"Salin" membuat transaksi baru dengan isian yang sama, bertanggal hari ini.</p>
    </Page>
  )
}
