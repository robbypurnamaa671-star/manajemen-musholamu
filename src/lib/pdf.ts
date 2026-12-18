// A small PDF writer (A4, Helvetica / Helvetica-Bold, text, lines, filled boxes).
// Written by hand so report export needs no library and works offline inside the
// Android WebView. Text uses WinAnsiEncoding, which covers Indonesian.

const W_REG = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584]
const W_BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584]

export const A4 = { w: 595.28, h: 841.89 }

/** Map a JS string to single WinAnsi bytes (as a latin1 string). */
export function toWinAnsi(s: string): string {
  let out = ''
  for (const ch of s.normalize('NFC')) {
    const c = ch.codePointAt(0)!
    if (c === 0x2013) out += '\x96' // en dash
    else if (c === 0x2014) out += '\x97' // em dash
    else if (c === 0x2018 || c === 0x2019) out += "'"
    else if (c === 0x201c || c === 0x201d) out += '"'
    else if (c === 0x2022) out += '\x95' // bullet
    else if (c === 0x2026) out += '...'
    else if (c === 9 || c === 10 || c === 13) out += ' '
    else if (c >= 32 && c <= 126) out += ch
    else if (c >= 160 && c <= 255) out += ch
    else out += '?'
  }
  return out
}

export function textWidth(s: string, size: number, bold = false): number {
  const table = bold ? W_BOLD : W_REG
  let w = 0
  for (const ch of toWinAnsi(s)) {
    const c = ch.charCodeAt(0)
    w += c >= 32 && c <= 126 ? table[c - 32] : 556
  }
  return (w * size) / 1000
}

/** Shorten with an ellipsis so the text fits in maxW points. */
export function fit(s: string, size: number, maxW: number, bold = false): string {
  if (textWidth(s, size, bold) <= maxW) return s
  let lo = 0
  let hi = s.length
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (textWidth(s.slice(0, mid) + '...', size, bold) <= maxW) lo = mid
    else hi = mid - 1
  }
  return s.slice(0, lo).trimEnd() + '...'
}

/** Word-wrap into lines no wider than maxW; at most maxLines (last one shortened). */
export function wrap(s: string, size: number, maxW: number, maxLines = 99, bold = false): string[] {
  const words = s.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w
    if (textWidth(next, size, bold) <= maxW) cur = next
    else {
      if (cur) lines.push(cur)
      cur = textWidth(w, size, bold) <= maxW ? w : fit(w, size, maxW, bold)
    }
  }
  if (cur) lines.push(cur)
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines)
    kept[maxLines - 1] = fit(lines.slice(maxLines - 1).join(' '), size, maxW, bold)
    return kept
  }
  return lines.length ? lines : ['']
}

type RGB = [number, number, number]
const hexRgb = (h: string): RGB => {
  const n = parseInt(h.replace('#', ''), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
const num = (n: number) => (Math.round(n * 100) / 100).toString()
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')

export interface TextOpts {
  size?: number
  bold?: boolean
  color?: string
  align?: 'left' | 'right' | 'center'
}

export class PdfDoc {
  private pages: string[][] = []
  private cur: string[] = []
  title: string

  constructor(title = 'Dokumen') {
    this.title = title
    this.addPage()
  }

  get pageCount() {
    return this.pages.length
  }

  addPage() {
    this.cur = []
    this.pages.push(this.cur)
  }

  /** Switch drawing to an existing page (0-based), e.g. to add page numbers at the end. */
  usePage(i: number) {
    this.cur = this.pages[i]
  }

  /** y is measured from the top of the page to the text baseline. */
  text(x: number, y: number, s: string, o: TextOpts = {}) {
    const size = o.size ?? 10
    const w = textWidth(s, size, o.bold)
    const tx = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x
    const [r, g, b] = hexRgb(o.color ?? '#111111')
    this.cur.push(`BT /${o.bold ? 'F2' : 'F1'} ${num(size)} Tf ${num(r)} ${num(g)} ${num(b)} rg ${num(tx)} ${num(A4.h - y)} Td (${esc(toWinAnsi(s))}) Tj ET`)
  }

  line(x1: number, y1: number, x2: number, y2: number, color = '#cccccc', width = 0.6) {
    const [r, g, b] = hexRgb(color)
    this.cur.push(`${num(r)} ${num(g)} ${num(b)} RG ${num(width)} w ${num(x1)} ${num(A4.h - y1)} m ${num(x2)} ${num(A4.h - y2)} l S`)
  }

  /** Rectangle with its top-left corner at (x, y). */
  rect(x: number, y: number, w: number, h: number, fill: string, stroke?: string) {
    const [r, g, b] = hexRgb(fill)
    let op = `${num(r)} ${num(g)} ${num(b)} rg `
    if (stroke) {
      const [sr, sg, sb] = hexRgb(stroke)
      op += `${num(sr)} ${num(sg)} ${num(sb)} RG 0.6 w `
    }
    this.cur.push(`${op}${num(x)} ${num(A4.h - y - h)} ${num(w)} ${num(h)} re ${stroke ? 'B' : 'f'}`)
  }

  build(): Uint8Array {
    const objs: string[] = []
    const add = (s: string) => objs.push(s) // object number = index + 1
    add('<< /Type /Catalog /Pages 2 0 R >>')
    add('') // pages placeholder
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')
    add(`<< /Title (${esc(toWinAnsi(this.title))}) /Producer (Manajemen Musholamu) >>`)
    const kids: number[] = []
    for (const ops of this.pages) {
      const content = ops.join('\n')
      add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`)
      const contentNo = objs.length
      add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentNo} 0 R >>`)
      kids.push(objs.length)
    }
    objs[1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`

    let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'
    const offsets: number[] = []
    objs.forEach((o, i) => {
      offsets.push(out.length)
      out += `${i + 1} 0 obj\n${o}\nendobj\n`
    })
    const xref = out.length
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`
    for (const off of offsets) out += `${String(off).padStart(10, '0')} 00000 n \n`
    out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`
    const bytes = new Uint8Array(out.length)
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff
    return bytes
  }
}
