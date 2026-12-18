import { ArrowDownLeft, ArrowUpRight, HandHeart } from 'lucide-react'
import { useNavigate } from 'react-router'
import { relDay } from '../lib/date'
import { donationLabel } from '../lib/defaults'
import { categoryName } from '../lib/finance'
import { rp } from '../lib/money'
import { useData } from '../lib/store'
import type { Transaction } from '../lib/types'
import { IconTile, Row } from './ui'

export function TxRow({ tx, showDate = true }: { tx: Transaction; showDate?: boolean }) {
  const nav = useNavigate()
  const { categories } = useData()
  const cat = categoryName(categories, tx.category)
  const donor = tx.donation ? (tx.donation.anonymous ? 'Hamba Allah' : tx.donation.donorName) : ''
  const sub = [showDate ? relDay(tx.date) : '', cat, donor || tx.party].filter(Boolean).join(' · ')
  return (
    <Row
      onClick={() => nav(`/keuangan/t/${tx.id}`)}
      icon={
        <IconTile tone={tx.type === 'in' ? 'accent' : 'out'}>
          {tx.donation ? <HandHeart size={19} /> : tx.type === 'in' ? <ArrowDownLeft size={19} /> : <ArrowUpRight size={19} />}
        </IconTile>
      }
      title={tx.description || (tx.donation ? donationLabel(tx.donation.kind) : cat)}
      sub={sub}
      right={<span className={tx.type === 'in' ? 'shrink-0 font-semibold text-in' : 'shrink-0 font-semibold text-out'}>{tx.type === 'in' ? '+' : '−'}{rp(tx.amount)}</span>}
    />
  )
}
