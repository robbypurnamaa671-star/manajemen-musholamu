import { HandHeart } from 'lucide-react'
import { useMemo, useState } from 'react'
import { TxRow } from '../components/TxRow'
import { Button, Card, Chip, ChipRow, Empty, Fab, ListCard, Page, SearchInput, Section, Stat } from '../components/ui'
import { monthEnd, monthStart, todayISO } from '../lib/date'
import { DONATION_KINDS } from '../lib/defaults'
import { filterTx, inRange, totals } from '../lib/finance'
import { rp } from '../lib/money'
import { openTx } from '../lib/sheets'
import { useData } from '../lib/store'
import type { DonationKind } from '../lib/types'

export default function Donations() {
  const d = useData()
  const today = todayISO()
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<DonationKind | ''>('')
  const all = useMemo(() => d.transactions.filter((t) => t.donation), [d.transactions])
  const month = totals(all.filter((t) => inRange(t, monthStart(today), monthEnd(today))))
  const year = totals(all.filter((t) => t.date.startsWith(today.slice(0, 4))))
  const list = filterTx(all, { query }, d.categories).filter((t) => !kind || t.donation!.kind === kind)
  const anon = all.filter((t) => t.donation!.anonymous).length
  const byKind = DONATION_KINDS.map((k) => ({ ...k, total: all.filter((t) => t.donation!.kind === k.id).reduce((s, t) => s + t.amount, 0) })).filter((k) => k.total > 0)

  return (
    <Page title="Donatur & infak" subtitle="Pencatatan donasi yang masuk ke kas" back>
      {all.length ? (
        <>
          <div className="mb-3 grid grid-cols-2 gap-2">
            <Stat label="Bulan ini" value={rp(month.income)} sub={`${month.count} donasi`} tone="in" />
            <Stat label={`Tahun ${today.slice(0, 4)}`} value={rp(year.income)} sub={`${year.count} donasi`} tone="in" />
          </div>
          {byKind.length > 0 && (
            <Card className="mb-5">
              <p className="mb-2 text-xs text-muted">Total per jenis (semua waktu)</p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                {byKind.map((k) => (
                  <div key={k.id} className="flex justify-between gap-2">
                    <span className="truncate text-muted">{k.label}</span>
                    <span className="font-medium">{rp(k.total)}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted">{anon} dari {all.length} donasi dicatat anonim.</p>
            </Card>
          )}
          <SearchInput value={query} onChange={setQuery} placeholder="Cari nama donatur, keterangan…" />
          <ChipRow className="mt-3">
            <Chip active={!kind} onClick={() => setKind('')}>
              Semua jenis
            </Chip>
            {DONATION_KINDS.map((k) => (
              <Chip key={k.id} active={kind === k.id} onClick={() => setKind(k.id)}>
                {k.label}
              </Chip>
            ))}
          </ChipRow>
          <Section title={`Riwayat donasi (${list.length})`} className="mt-4">
            {list.length ? (
              <ListCard>
                {list.map((t) => (
                  <TxRow key={t.id} tx={t} />
                ))}
              </ListCard>
            ) : (
              <Empty title="Tidak ada donasi yang cocok" />
            )}
          </Section>
          <Fab label="Donasi" onClick={() => openTx({ type: 'in', donation: kind || 'infak' })} />
        </>
      ) : (
        <Empty
          icon={<HandHeart size={36} />}
          title="Belum ada donasi tercatat"
          text="Catat infak, sedekah, dan wakaf dari jamaah. Nama donatur boleh dikosongkan (anonim). Setiap donasi otomatis masuk ke saldo kas."
          action={
            <Button variant="primary" onClick={() => openTx({ type: 'in', donation: 'infak' })}>
              Catat donasi
            </Button>
          }
        />
      )}
      <p className="mt-6 text-center text-xs text-muted">Hanya untuk pencatatan administrasi. Aplikasi ini tidak menerima atau menggalang dana secara online.</p>
    </Page>
  )
}
