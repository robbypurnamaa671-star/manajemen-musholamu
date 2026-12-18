import { Users } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { PersonForm } from '../components/PersonForm'
import { Badge, Button, Chip, ChipRow, Empty, Fab, ListCard, Page, Row, SearchInput, Section, Segmented } from '../components/ui'
import { ROLES, roleLabel } from '../lib/defaults'
import { useData } from '../lib/store'

const initials = (n: string) =>
  n
    .replace(/^(h\.|hj\.|ust\.|ustadz|bapak|pak|ibu|bu)\s+/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-full bg-accent-soft font-semibold text-accent-strong dark:text-accent" style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden>
      {initials(name) || '•'}
    </span>
  )
}

export default function People() {
  const d = useData()
  const nav = useNavigate()
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState<'aktif' | 'semua'>('aktif')
  const [adding, setAdding] = useState(false)

  const q = query.trim().toLowerCase()
  const order = new Map(ROLES.map(([id], i) => [id, i]))
  const list = d.people
    .filter((p) => (status === 'semua' || p.active) && (!role || p.role === role))
    .filter((p) => !q || [p.name, roleLabel(p.role), p.phone, p.address, p.note].join(' ').toLowerCase().includes(q))
    .sort((a, b) => (order.get(a.role) ?? 99) - (order.get(b.role) ?? 99) || a.name.localeCompare(b.name, 'id'))
  const usedRoles = ROLES.filter(([id]) => d.people.some((p) => p.role === id))
  const activeCount = d.people.filter((p) => p.active).length

  return (
    <Page title="Pengurus" subtitle={`${activeCount} pengurus & relawan aktif`}>
      {d.people.length ? (
        <>
          <SearchInput value={query} onChange={setQuery} placeholder="Cari nama, jabatan, nomor…" />
          <Segmented
            className="mt-3"
            value={status}
            onChange={setStatus}
            options={[
              { value: 'aktif', label: 'Aktif' },
              { value: 'semua', label: 'Semua (termasuk nonaktif)' },
            ]}
          />
          {usedRoles.length > 1 && (
            <ChipRow className="mt-3">
              <Chip active={!role} onClick={() => setRole('')}>
                Semua jabatan
              </Chip>
              {usedRoles.map(([id, label]) => (
                <Chip key={id} active={role === id} onClick={() => setRole(id)}>
                  {label}
                </Chip>
              ))}
            </ChipRow>
          )}
          <Section className="mt-4">
            {list.length ? (
              <ListCard>
                {list.map((p) => (
                  <Row
                    key={p.id}
                    onClick={() => nav(`/pengurus/${p.id}`)}
                    icon={<Avatar name={p.name} />}
                    title={p.name}
                    sub={[roleLabel(p.role), p.phone].filter(Boolean).join(' · ')}
                    right={p.active ? undefined : <Badge>Nonaktif</Badge>}
                  />
                ))}
              </ListCard>
            ) : (
              <Empty title="Tidak ada yang cocok" text="Ubah kata kunci atau filter." />
            )}
          </Section>
          <Fab label="Pengurus" onClick={() => setAdding(true)} />
        </>
      ) : (
        <Empty
          icon={<Users size={36} />}
          title="Belum ada data pengurus"
          text="Catat ketua takmir, bendahara, imam, muazin, dan relawan. Nama bendahara dan ketua dipakai di tanda tangan laporan."
          action={
            <Button variant="primary" onClick={() => setAdding(true)}>
              Tambah pengurus
            </Button>
          }
        />
      )}
      {adding && <PersonForm onClose={() => setAdding(false)} />}
    </Page>
  )
}
