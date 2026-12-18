// Minimal hand-written SVG chart: income vs expense per month.
import { fmtMonth } from '../lib/date'
import { rp, rpShort } from '../lib/money'

export function MonthlyBars({ data }: { data: { key: string; income: number; expense: number }[] }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]))
  const W = 340
  const H = 150
  const top = 14
  const base = H - 22
  const slot = W / data.length
  const bw = Math.min(16, slot / 3.2)
  const y = (v: number) => base - ((base - top) * v) / max
  const empty = data.every((d) => !d.income && !d.expense)
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Grafik pemasukan dan pengeluaran per bulan">
        {[0.5, 1].map((f) => (
          <g key={f}>
            <line x1={0} x2={W} y1={y(max * f)} y2={y(max * f)} stroke="var(--chart-grid)" strokeDasharray="3 4" />
            <text x={2} y={y(max * f) - 3} fontSize={9} fill="var(--c-muted)">
              {rpShort(max * f)}
            </text>
          </g>
        ))}
        <line x1={0} x2={W} y1={base} y2={base} stroke="var(--c-line)" />
        {data.map((d, i) => {
          const cx = slot * i + slot / 2
          const hi = base - y(d.income)
          const he = base - y(d.expense)
          return (
            <g key={d.key}>
              <title>{`${fmtMonth(d.key)}: masuk ${rp(d.income)}, keluar ${rp(d.expense)}`}</title>
              {d.income > 0 && <rect x={cx - bw - 1.5} y={base - Math.max(hi, 2)} width={bw} height={Math.max(hi, 2)} rx={3} fill="var(--chart-in)" />}
              {d.expense > 0 && <rect x={cx + 1.5} y={base - Math.max(he, 2)} width={bw} height={Math.max(he, 2)} rx={3} fill="var(--chart-out)" />}
              <text x={cx} y={H - 6} fontSize={10} textAnchor="middle" fill="var(--c-muted)">
                {fmtMonth(d.key, true).split(' ')[0]}
              </text>
            </g>
          )
        })}
        {empty && (
          <text x={W / 2} y={H / 2} fontSize={11} textAnchor="middle" fill="var(--c-muted)">
            Belum ada transaksi
          </text>
        )}
      </svg>
      <figcaption className="mt-1 flex justify-center gap-4 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: 'var(--chart-in)' }} /> Pemasukan
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: 'var(--chart-out)' }} /> Pengeluaran
        </span>
      </figcaption>
    </figure>
  )
}

/** Horizontal share bars for category breakdowns. */
export function CategoryBars({ lines, total, tone }: { lines: { id: string; name: string; total: number }[]; total: number; tone: 'in' | 'out' }) {
  return (
    <div className="space-y-3">
      {lines.map((l) => {
        const pct = total > 0 ? Math.max(2, Math.round((l.total * 100) / total)) : 0
        return (
          <div key={l.id}>
            <div className="mb-1 flex justify-between gap-2 text-sm">
              <span className="truncate">{l.name}</span>
              <span className="shrink-0 font-medium">{rp(l.total)}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: tone === 'in' ? 'var(--chart-in)' : 'var(--chart-out)' }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
