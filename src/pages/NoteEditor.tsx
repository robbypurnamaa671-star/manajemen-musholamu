import { Share2, Star, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Button, Chip, FieldError, IconButton, Input, Label, Page, TextArea, confirmDialog } from '../components/ui'
import { fmtDate, fmtStamp, todayISO } from '../lib/date'
import { NOTE_CATEGORIES } from '../lib/defaults'
import { shareText } from '../lib/share'
import { removeRecord, upsert, useData } from '../lib/store'
import { toast } from '../lib/toast'
import type { Note } from '../lib/types'
import { uid } from '../lib/util'

export default function NoteEditor() {
  const { id } = useParams()
  const d = useData()
  const nav = useNavigate()
  const existing = id && id !== 'baru' ? d.notes.find((n) => n.id === id) : undefined
  const [noteId] = useState(existing?.id ?? uid())
  const [title, setTitle] = useState(existing?.title ?? '')
  const [category, setCategory] = useState(existing?.category ?? NOTE_CATEGORIES[0])
  const [date, setDate] = useState(existing?.date ?? todayISO())
  const [body, setBody] = useState(existing?.body ?? '')
  const [important, setImportant] = useState(existing?.important ?? false)
  const [error, setError] = useState('')

  if (id && id !== 'baru' && !existing)
    return (
      <Page title="Catatan" back>
        <p className="text-muted">Catatan tidak ditemukan.</p>
      </Page>
    )

  const save = () => {
    if (!title.trim() && !body.trim()) return setError('Tulis judul atau isi catatan.')
    const now = Date.now()
    const n: Note = { id: noteId, title: title.trim() || 'Tanpa judul', category, date, body, important, createdAt: existing?.createdAt ?? now, updatedAt: now }
    upsert('notes', n, { area: 'catatan', text: existing ? `Catatan diubah: ${n.title}` : `Catatan dibuat: ${n.title}` })
    toast('Catatan disimpan')
    nav(-1)
  }
  const remove = async () => {
    if (!existing) return nav(-1)
    if (!(await confirmDialog({ title: 'Hapus catatan?', text: `"${existing.title}" akan dihapus permanen.`, confirm: 'Hapus', danger: true }))) return
    removeRecord('notes', existing.id, { area: 'catatan', text: `Catatan dihapus: ${existing.title}` })
    nav(-1)
    toast('Catatan dihapus')
  }
  const share = async () => {
    const r = await shareText(title || 'Catatan', `*${title}*\n${category} · ${fmtDate(date)}\n\n${body}`)
    if (r === 'copied') toast('Catatan disalin')
  }

  return (
    <Page
      title={existing ? 'Ubah catatan' : 'Catatan baru'}
      back
      actions={
        <>
          <IconButton label={important ? 'Hapus tanda penting' : 'Tandai penting'} onClick={() => setImportant((v) => !v)} className={important ? 'text-gold' : ''}>
            <Star size={21} className={important ? 'fill-gold' : ''} />
          </IconButton>
          {existing && (
            <IconButton label="Bagikan" onClick={share}>
              <Share2 size={20} />
            </IconButton>
          )}
        </>
      }
    >
      <Label label="Judul">
        <Input value={title} maxLength={120} onChange={(e) => { setTitle(e.target.value); setError('') }} placeholder="Mis. Rapat persiapan Ramadan" />
      </Label>
      <Label label="Kategori" group>
        <div className="flex flex-wrap gap-2">
          {NOTE_CATEGORIES.map((c) => (
            <Chip key={c} active={category === c} onClick={() => setCategory(c)}>
              {c}
            </Chip>
          ))}
        </div>
      </Label>
      <Label label="Tanggal">
        <Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
      </Label>
      <Label label="Isi catatan">
        <TextArea value={body} maxLength={20000} onChange={(e) => { setBody(e.target.value); setError('') }} rows={12} placeholder={'Peserta:\n- \n\nKeputusan:\n1. '} />
      </Label>
      {existing && <p className="mb-3 text-xs text-muted">Terakhir diubah {fmtStamp(existing.updatedAt)}</p>}
      <FieldError text={error} />
      <div className="flex gap-2">
        {existing && (
          <Button variant="danger" size="lg" aria-label="Hapus catatan" onClick={remove}>
            <Trash2 size={18} />
          </Button>
        )}
        <Button variant="primary" size="lg" className="flex-1" onClick={save}>
          Simpan catatan
        </Button>
      </div>
    </Page>
  )
}
