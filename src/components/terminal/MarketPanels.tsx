'use client'

import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { ScreenerStock } from '@/lib/screener'
import type { LiveQuote } from './useQuotes'
import { INDICES, MACRO, RATES } from './markets'
import { C, Panel, fmtNum, fmtPct, signColor } from './ui'

type Quotes = Record<string, LiveQuote>

export function Sparkline({ values, width = 72, height = 16 }: { values: number[]; width?: number; height?: number }) {
  if (values.length < 2) return <span className="inline-block" style={{ width, height }} />
  const min = Math.min(...values)
  const span = Math.max(...values) - min || 1
  const pts = values
    .map((v, i) => `${((i / (values.length - 1)) * width).toFixed(1)},${(height - ((v - min) / span) * height).toFixed(1)}`)
    .join(' ')
  return (
    <svg width={width} height={height} className="inline-block align-middle" aria-hidden>
      <polyline points={pts} fill="none" strokeWidth={1} stroke={values[values.length - 1] >= values[0] ? C.green : C.red} />
    </svg>
  )
}

export function MarketMonitor({ quotes }: { quotes: Quotes }) {
  return (
    <Panel title="MON · Market Monitor · Indizes" className="h-full" bodyClassName="overflow-auto">
      <table className="w-full border-collapse text-[11px] tabular-nums">
        <thead className="sticky top-0 bg-[#121824] text-[10px] uppercase text-[#ffa028]">
          <tr>
            <th className="px-1.5 py-1 text-left font-normal">Ticker</th>
            <th className="hidden px-1.5 text-left font-normal xl:table-cell">Name</th>
            <th className="px-1.5 text-right font-normal">Last</th>
            <th className="px-1.5 text-right font-normal">Net</th>
            <th className="px-1.5 text-right font-normal">%Chg</th>
            <th className="px-1.5 text-right font-normal">Trend</th>
          </tr>
        </thead>
        <tbody>
          {INDICES.map((m, i) => {
            const q = quotes[m.symbol]
            return (
              <tr key={m.symbol} className={`border-b border-[#151b26] ${i % 2 ? 'bg-[#0d121a]' : ''}`}>
                <td className="px-1.5 py-[3px] font-bold text-[#ffa028]">{m.code}</td>
                <td className="hidden whitespace-nowrap px-1.5 text-[#8a8a8a] xl:table-cell">{m.name}</td>
                <td className="px-1.5 text-right text-white">
                  <span className={q ? `px-1 ${q.change >= 0 ? 'bg-[#4af626]/10' : 'bg-[#ff433d]/10'}` : ''}>{fmtNum(q?.price)}</span>
                </td>
                <td className={`px-1.5 text-right ${signColor(q?.change)}`}>{q ? `${q.change > 0 ? '+' : ''}${fmtNum(q.change, 1)}` : '—'}</td>
                <td className={`px-1.5 text-right ${signColor(q?.changePct)}`}>{fmtPct(q?.changePct, 2)}</td>
                <td className="px-1.5 text-right">
                  <Sparkline values={q?.spark ?? []} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Panel>
  )
}

export function MacroTiles({ quotes }: { quotes: Quotes }) {
  return (
    <Panel title="FX · Rohstoffe · Krypto" className="h-full" bodyClassName="overflow-auto">
      <div className="grid grid-cols-3 gap-px bg-[#182030] sm:grid-cols-4">
        {MACRO.map((m) => {
          const q = quotes[m.symbol]
          return (
            <div key={m.symbol} className="bg-[#0b0f17] px-2 py-1.5">
              <div className="flex justify-between text-[10px]">
                <span className="font-bold text-[#ffa028]">{m.code}</span>
                <span className={signColor(q?.changePct)}>{fmtPct(q?.changePct, 2)}</span>
              </div>
              <div className="text-[15px] tabular-nums text-white">{fmtNum(q?.price, m.digits ?? 2)}</div>
              <Sparkline values={q?.spark ?? []} width={90} height={12} />
            </div>
          )
        })}
      </div>
    </Panel>
  )
}

export function YieldCurve({ quotes }: { quotes: Quotes }) {
  const points = RATES.map((r) => {
    const q = quotes[r.symbol]
    return { code: r.code, heute: q?.price ?? null, vortag: q ? q.price - q.change : null, change: q?.change ?? null }
  })
  const y3m = points[0].heute
  const y10 = points[2].heute
  return (
    <Panel
      title="US Treasury Curve"
      right={<span>heute vs. Vortag</span>}
      className="h-full"
      bodyClassName="flex flex-col"
    >
      <div className="min-h-[120px] flex-1 px-1 pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <XAxis dataKey="code" interval={0} stroke="#555" tick={{ fontSize: 10, fill: '#8a8a8a' }} />
            <YAxis orientation="right" domain={['auto', 'auto']} stroke="#555" width={36} tick={{ fontSize: 10, fill: '#8a8a8a' }} tickFormatter={(v) => `${fmtNum(v, 1)}`} />
            <Tooltip
              contentStyle={{ background: '#0b0f17', border: '1px solid #ffa028', fontSize: 11, fontFamily: 'inherit' }}
              formatter={(v: number, n: string) => [`${fmtNum(v, 3)} %`, n]}
            />
            <Line dataKey="vortag" name="Vortag" stroke="#666" strokeDasharray="3 3" dot={false} isAnimationActive={false} />
            <Line dataKey="heute" name="Heute" stroke={C.amber} strokeWidth={2} dot={{ r: 2, fill: C.amber }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="grid shrink-0 grid-cols-5 gap-1 border-t border-[#1f2836] px-2 py-1 text-[10px] tabular-nums">
        {points.map((p) => (
          <div key={p.code}>
            <div className="text-[#ffa028]">{p.code}</div>
            <div className="text-white">{p.heute !== null ? `${fmtNum(p.heute, 3)}%` : '—'}</div>
            <div className={signColor(p.change === null ? null : -p.change)}>
              {p.change !== null ? `${p.change > 0 ? '+' : ''}${fmtNum(p.change * 100, 1)}bp` : ''}
            </div>
          </div>
        ))}
        <div>
          <div className="text-[#ffa028]">10J–3M</div>
          <div className={y10 !== null && y3m !== null && y10 < y3m ? 'text-[#ff433d]' : 'text-white'}>
            {y10 !== null && y3m !== null ? `${fmtNum((y10 - y3m) * 100, 0)}bp` : '—'}
          </div>
          <div className="text-[#8a8a8a]">{y10 !== null && y3m !== null && y10 < y3m ? 'invers' : 'normal'}</div>
        </div>
      </div>
    </Panel>
  )
}

/** Kursänderung heute: live, sonst Schlusskurs aus dem letzten Screener-Lauf. */
export function dayChange(s: ScreenerStock, quotes: Quotes) {
  return quotes[s.ticker]?.changePct ?? s.change1d ?? 0
}

function heatColor(pct: number) {
  const a = Math.min(Math.abs(pct) / 3, 1)
  return pct >= 0 ? `rgba(38, 166, 65, ${0.15 + a * 0.7})` : `rgba(220, 45, 40, ${0.15 + a * 0.7})`
}

export function SectorHeatmap(props: {
  stocks: ScreenerStock[]
  quotes: Quotes
  selected: string
  onSelect: (t: string) => void
}) {
  return (
    <Panel title="HEAT · Sektor-Heatmap" right={<span>{props.stocks.length} Aktien · %1T</span>} className="h-full" bodyClassName="overflow-auto p-px">
      <HeatmapGrid {...props} />
    </Panel>
  )
}

/** Kacheln je Sektor, eingefärbt nach Tagesänderung (auch als Terminal-Fenster). */
export function HeatmapGrid({
  stocks,
  quotes,
  selected,
  onSelect,
}: {
  stocks: ScreenerStock[]
  quotes: Quotes
  selected: string
  onSelect: (t: string) => void
}) {
  const sectors = new Map<string, ScreenerStock[]>()
  for (const s of stocks) sectors.set(s.sector, [...(sectors.get(s.sector) ?? []), s])
  const groups = Array.from(sectors.entries())
    .map(([name, list]) => ({
      name,
      list: list.sort((a, b) => dayChange(b, quotes) - dayChange(a, quotes)),
      avg: list.reduce((sum, s) => sum + dayChange(s, quotes), 0) / list.length,
    }))
    .sort((a, b) => b.list.length - a.list.length)

  return (
    <div className="flex min-h-full flex-wrap content-stretch gap-px">
        {groups.map((g) => (
          <div key={g.name} className="flex min-w-[110px] flex-col bg-[#0e131c]" style={{ flexGrow: g.list.length, flexBasis: `${g.list.length * 46}px` }}>
            <div className="flex justify-between gap-1 px-1 text-[10px]" style={{ background: heatColor(g.avg) }}>
              <span className="truncate font-bold text-white">{g.name}</span>
              <span className="text-white">{fmtPct(g.avg, 2)}</span>
            </div>
            <div className="flex flex-1 flex-wrap items-stretch gap-px p-px">
              {g.list.map((s) => {
                const pct = dayChange(s, quotes)
                return (
                  <button
                    key={s.ticker}
                    onClick={() => onSelect(s.ticker)}
                    title={`${s.name} ${fmtPct(pct, 2)}`}
                    className={`min-w-[44px] flex-1 px-1 py-1 text-center text-[10px] leading-tight text-white ${
                      s.ticker === selected ? 'outline outline-1 outline-[#ffa028]' : ''
                    }`}
                    style={{ background: heatColor(pct) }}
                  >
                    <div className="font-bold">{s.ticker.split('.')[0]}</div>
                    <div className="tabular-nums">{fmtPct(pct, 1)}</div>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
    </div>
  )
}

export function Movers({
  stocks,
  quotes,
  onSelect,
}: {
  stocks: ScreenerStock[]
  quotes: Quotes
  onSelect: (t: string) => void
}) {
  const sorted = [...stocks].sort((a, b) => dayChange(b, quotes) - dayChange(a, quotes))
  const row = (s: ScreenerStock) => {
    const q = quotes[s.ticker]
    const pct = dayChange(s, quotes)
    return (
      <tr key={s.ticker} onClick={() => onSelect(s.ticker)} className="cursor-pointer border-b border-[#151b26] hover:bg-[#182030]">
        <td className="px-1.5 py-[3px] font-bold text-[#ffa028]">{s.ticker}</td>
        <td className="px-1.5 text-right text-white">{fmtNum(q?.price ?? s.price)}</td>
        <td className={`px-1.5 text-right ${signColor(pct)}`}>{fmtPct(pct, 2)}</td>
        <td className="px-1.5 text-right">
          <Sparkline values={q?.spark ?? []} width={56} height={14} />
        </td>
      </tr>
    )
  }
  return (
    <Panel title="MOV · Top-Mover im Universum" className="h-full" bodyClassName="overflow-auto">
      <table className="w-full border-collapse text-[11px] tabular-nums">
        <tbody>
          <tr>
            <td colSpan={4} className="bg-[#121824] px-1.5 text-[10px] uppercase text-[#4af626]">▲ Gewinner</td>
          </tr>
          {sorted.slice(0, 7).map(row)}
          <tr>
            <td colSpan={4} className="bg-[#121824] px-1.5 text-[10px] uppercase text-[#ff433d]">▼ Verlierer</td>
          </tr>
          {sorted.slice(-7).reverse().map(row)}
        </tbody>
      </table>
    </Panel>
  )
}
