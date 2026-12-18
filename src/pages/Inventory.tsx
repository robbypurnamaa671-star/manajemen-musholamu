import { Package } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { ItemForm } from '../components/ItemForm'
import { Badge, Button, Chip, ChipRow, Empty, Fab, IconTile, ListCard, Page, Row, SearchInput, Section } from '../components/ui'
import { CONDITIONS, INVENTORY_CATEGORIES, conditionOf } from '../lib/defaults'
import { useData } from '../lib/store'
import type { Condition } from '../lib/types'
import { cx } from '../lib/util'

export default function Inventory() {
  const d = useData()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [condition, setCondition] = useState<Condition | ''>('')
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    if (params.get('baru')) {
      setAdding(true)
      setParams({}, { replace: true })
    }
  }, [params, setParams])

  const counts = useMemo(() => Object.fromEntries(CONDITIONS.map((c) => [c.id, d.inventory.filter((i) => i.condition === c.id).length])), [d.inventory])
  const cats = [...new Set([...INVENTORY_CATEGORIES, ...d.inventory.map((i) => i.category)])].filter((c) => d.inventory.some((i) => i.category === c))
  const q = query.trim().toLowerCase()
  const list = d.inventory
    .filter((i) => (!category || i.category === category) && (!condition || i.condition === condition))
    .filter((i) => !q || [i.name, i.location, i.source, i.note, i.category].join(' ').toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, 'id'))
  const units = d.inventory.reduce((s, i) => s + i.qty, 0)

  return (
    <Page title="Inventaris" subtitle={`${d.inventory.length} jenis barang · ${units} unit`}>
      {d.inventory.length > 0 && (
        <Section title="Kondisi barang">
          <div className="grid grid-cols-5 gap-1.5">
            {CONDITIONS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCondition(condition === c.id ? '' : c.id)}
                aria-pressed={condition === c.id}
                className={cx('rounded-xl border bg-surface px-1 py-2.5 text-center', condition === c.id ? 'border-accent ring-1 ring-accent' : 'border-line')}
              >
                <span className={cx('block text-lg font-bold', c.tone === 'danger' && counts[c.id] > 0 && 'text-danger', c.tone === 'warn' && counts[c.id] > 0 && 'text-warn')}>{counts[c.id]}</span>
                <span className="block text-[10.5px] leading-tight text-muted">{c.label}</span>
              </button>
            ))}
          </div>
        </Section>
      )}

      <SearchInput value={query} onChange={setQuery} placeholder="Cari nama barang, lokasi…" />
      {cats.length > 1 && (
        <ChipRow className="mt-3">
          <Chip active={!category} onClick={() => setCategory('')}>
            Semua
          </Chip>
          {cats.map((c) => (
            <Chip key={c} active={category === c} onClick={() => setCategory(c)}>
              {c}
            </Chip>
          ))}
        </ChipRow>
      )}
      {condition && (
        <p className="mt-3 flex items-center gap-2 text-sm text-muted">
          Kondisi: <Badge tone={conditionOf(condition).tone}>{conditionOf(condition).label}</Badge>
          <button type="button" className="text-accent" onClick={() => setCondition('')}>
            Hapus filter
          </button>
        </p>
      )}

      <div className="mt-4">
        {list.length ? (
          <ListCard>
            {list.map((i) => {
              const c = conditionOf(i.condition)
              return (
                <Row
                  key={i.id}
                  onClick={() => nav(`/inventaris/${i.id}`)}
                  icon={
                    <IconTile tone={c.tone === 'danger' ? 'danger' : c.tone === 'warn' ? 'gold' : c.tone === 'muted' ? 'muted' : 'accent'}>
                      <Package size={19} />
                    </IconTile>
                  }
                  title={i.name}
                  sub={[`${i.qty} ${i.unit}`, i.location, i.category].filter(Boolean).join(' · ')}
                  right={<Badge tone={c.tone}>{c.label}</Badge>}
                />
              )
            })}
          </ListCard>
        ) : d.inventory.length ? (
          <Empty title="Tidak ada barang yang cocok" text="Ubah kata kunci atau filter." />
        ) : (
          <Empty
            icon={<Package size={36} />}
            title="Belum ada inventaris"
            text="Catat karpet, sound system, Al-Qur'an, dan perlengkapan lain agar mudah dicek kondisinya."
            action={
              <Button variant="primary" onClick={() => setAdding(true)}>
                Tambah barang pertama
              </Button>
            }
          />
        )}
      </div>
      {d.inventory.length > 0 && <Fab label="Barang" onClick={() => setAdding(true)} />}
      {adding && <ItemForm onClose={() => setAdding(false)} />}
    </Page>
  )
}
