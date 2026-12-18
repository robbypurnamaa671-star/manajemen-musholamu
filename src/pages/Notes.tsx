import { NotebookPen, Star } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, Chip, ChipRow, Empty, Fab, ListCard, Page, Row, SearchInput, Section } from '../components/ui'
import { fmtDate } from '../lib/date'
import { NOTE_CATEGORIES } from '../lib/defaults'
import { useData } from '../lib/store'

export default function Notes() {
  const d = useData()
  const nav = useNavigate()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [importantOnly, setImportantOnly] = useState(false)
  const q = query.trim().toLowerCase()
  const list = d.notes
    .filter((n) => (!category || n.category === category) && (!importantOnly || n.important))
    .filter((n) => !q || (n.title + ' ' + n.body + ' ' + n.category).toLowerCase().includes(q))
    .sort((a, b) => Number(b.important) - Number(a.important) || b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt)
  const cats = [...new Set([...NOTE_CATEGORIES, ...d.notes.map((n) => n.category)])].filter((c) => d.notes.some((n) => n.category === c))

  return (
    <Page title="Dokumen & catatan" subtitle="Notulen rapat, musyawarah, informasi penting" back>
      {d.notes.length ? (
        <>
          <SearchInput value={query} onChange={setQuery} placeholder="Cari judul atau isi catatan…" />
          <ChipRow className="mt-3">
            <Chip active={importantOnly} onClick={() => setImportantOnly((v) => !v)}>
              <Star size={14} /> Penting
            </Chip>
            <Chip active={!category} onClick={() => setCategory('')}>
              Semua
            </Chip>
            {cats.map((c) => (
              <Chip key={c} active={category === c} onClick={() => setCategory(c)}>
                {c}
              </Chip>
            ))}
          </ChipRow>
          <Section className="mt-4">
            {list.length ? (
              <ListCard>
                {list.map((n) => (
                  <Row
                    key={n.id}
                    onClick={() => nav(`/catatan/${n.id}`)}
                    icon={n.important ? <Star size={20} className="fill-gold text-gold" /> : <NotebookPen size={20} className="text-muted" />}
                    title={n.title}
                    sub={`${fmtDate(n.date, { short: true })} · ${n.category}${n.body ? ' · ' + n.body.slice(0, 60).replace(/\s+/g, ' ') : ''}`}
                  />
                ))}
              </ListCard>
            ) : (
              <Empty title="Tidak ada catatan yang cocok" />
            )}
          </Section>
          <Fab label="Catatan" onClick={() => nav('/catatan/baru')} />
        </>
      ) : (
        <Empty
          icon={<NotebookPen size={36} />}
          title="Belum ada catatan"
          text="Simpan notulen rapat pengurus, hasil musyawarah, dan informasi operasional di sini. Tersimpan di HP, tanpa internet."
          action={
            <Button variant="primary" onClick={() => nav('/catatan/baru')}>
              Tulis catatan
            </Button>
          }
        />
      )}
    </Page>
  )
}
