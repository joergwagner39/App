'use client'

import { useEffect, useMemo, useRef } from 'react'
import { SIGNAL_LABELS, type ScreenerData, type ScreenerStock, type SignalKey } from '@/lib/screener'
import { Panel, fmtNum, fmtPct, signColor } from './ui'

export const SIGNALS = Object.keys(SIGNAL_LABELS) as SignalKey[]

const SHORT: Record<SignalKey, string> = {
  sma50d: '50T',
  sma200d: '200T',
  sma200w: '200W',
  fib618: 'FIB',
  rsiD: 'RSI-T',
  rsiW: 'RSI-W',
}

export type SortKey = 'signals' | 'drawdown' | 'rsiD' | 'sma50d' | 'sma200d' | 'sma200w' | 'fib618' | 'name' | 'change1d' | 'p20'

function sortValue(s: ScreenerStock, key: SortKey, data: ScreenerData): number | string {
  switch (key) {
    case 'p20':
      return -(data.patterns?.stocks[s.ticker]?.p20 ?? 0)
    case 'signals':
      return -s.signals.length
    case 'name':
      return s.ticker
    case 'drawdown':
      return s.drawdown
    case 'change1d':
      return s.change1d ?? 0
    case 'rsiD':
      return s.rsiD ?? 999
    default:
      return Math.abs(s.dist[key] ?? 999)
  }
}

export function filterStocks(
  data: ScreenerData,
  active: SignalKey[],
  style: string,
  onlyHits: boolean,
  sort: SortKey,
  asc: boolean,
) {
  return data.stocks
    .filter(
      (s) =>
        (style === 'alle' || s.style === style) &&
        (!onlyHits || s.signals.length > 0) &&
        active.every((k) => s.signals.includes(k)),
    )
    .sort((a, b) => {
      const va = sortValue(a, sort, data)
      const vb = sortValue(b, sort, data)
      const cmp = typeof va === 'string' ? va.localeCompare(vb as string) : va - (vb as number)
      return asc ? cmp : -cmp
    })
}

function distCell(v: number | null, band: [number, number] | undefined) {
  if (v === null || !band) return 'text-[#555]'
  if (v >= band[0] && v <= band[1]) return 'bg-[#4af626]/15 text-[#4af626] font-bold'
  if (v < band[0]) return 'text-[#ff433d]'
  return 'text-[#d0d0d0]'
}

function rsiCell(v: number | null, oversold: number) {
  if (v === null) return 'text-[#555]'
  if (v < oversold) return 'bg-[#4af626]/15 text-[#4af626] font-bold'
  if (v < 40) return 'text-[#ffa028]'
  if (v > 70) return 'text-[#ff433d]'
  return 'text-[#d0d0d0]'
}

function probCell(data: ScreenerData, ticker: string) {
  const pat = data.patterns
  const p = pat?.stocks[ticker]?.p20
  if (p === undefined || !pat) return <span className="text-[#555]">—</span>
  const d = p - pat.base.up20
  const cls = d >= 0.02 ? 'font-bold text-[#4af626]' : d <= -0.02 ? 'text-[#ff433d]' : 'text-[#d0d0d0]'
  return (
    <span className={cls} title={`Basisrate ${Math.round(pat.base.up20 * 100)} %`}>
      {Math.round(p * 100)} %
    </span>
  )
}

export default function ScreenerPanel({
  data,
  rows,
  selected,
  onSelect,
  active,
  onToggle,
  style,
  onStyle,
  onlyHits,
  onOnlyHits,
  sort,
  asc,
  onSort,
}: {
  data: ScreenerData
  rows: ScreenerStock[]
  selected: string
  onSelect: (t: string) => void
  active: SignalKey[]
  onToggle: (k: SignalKey) => void
  style: string
  onStyle: (s: string) => void
  onlyHits: boolean
  onOnlyHits: (v: boolean) => void
  sort: SortKey
  asc: boolean
  onSort: (k: SortKey) => void
}) {
  const bodyRef = useRef<HTMLDivElement>(null)

  const counts = useMemo(() => {
    const c = Object.fromEntries(SIGNALS.map((k) => [k, 0])) as Record<SignalKey, number>
    for (const s of data.stocks) for (const k of s.signals) c[k]++
    return c
  }, [data.stocks])

  // Ausgewählte Zeile bei Pfeiltasten sichtbar halten
  useEffect(() => {
    bodyRef.current?.querySelector(`[data-ticker="${CSS.escape(selected)}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  const th = (key: SortKey, label: string, title?: string, align = 'text-right') => (
    <th className={`px-1.5 py-1 font-normal ${align}`} title={title}>
      <button onClick={() => onSort(key)} className={`hover:text-white ${sort === key ? 'text-white' : ''}`}>
        {label}
        {sort === key && (asc ? '▲' : '▼')}
      </button>
    </th>
  )

  return (
    <Panel
      title="SCRN · Pullback-Screener Qualität & Wachstum"
      right={
        <span>
          {rows.length}/{data.stocks.length}
        </span>
      }
      className="h-full"
      bodyClassName="flex flex-col"
    >
      <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-[#1f2836] px-2 py-1.5 text-[11px]">
        {SIGNALS.map((k, i) => (
          <button
            key={k}
            onClick={() => onToggle(k)}
            title={`${SIGNAL_LABELS[k]} (Taste ${i + 1})`}
            className={`border px-1.5 py-0.5 ${
              active.includes(k)
                ? 'border-[#ffa028] bg-[#ffa028] text-black'
                : 'border-[#3a3a3a] text-[#ffa028] hover:border-[#ffa028]'
            }`}
          >
            <span className={active.includes(k) ? '' : 'text-white'}>{i + 1})</span> {SHORT[k]}{' '}
            <span className={active.includes(k) ? '' : 'text-[#8a8a8a]'}>{counts[k]}</span>
          </button>
        ))}
        <select
          value={style}
          onChange={(e) => onStyle(e.target.value)}
          className="ml-1 border border-[#3a3a3a] bg-[#0b0f17] px-1 py-0.5 text-[#ffa028]"
        >
          <option value="alle">QUAL+WACHS</option>
          <option value="Qualität">QUALITÄT</option>
          <option value="Wachstum">WACHSTUM</option>
        </select>
        <label className="ml-1 flex cursor-pointer items-center gap-1 text-[#ffa028]">
          <input type="checkbox" checked={onlyHits} onChange={(e) => onOnlyHits(e.target.checked)} className="accent-[#ffa028]" />
          NUR TREFFER
        </label>
      </div>

      <div ref={bodyRef} className="min-h-0 flex-1 overflow-auto">
        <table className="w-full min-w-[720px] border-collapse text-[12px] tabular-nums">
          <thead className="sticky top-0 z-10 bg-[#121824] text-[10px] uppercase text-[#ffa028]">
            <tr>
              {th('name', 'Ticker', undefined, 'text-left')}
              <th className="px-1.5 py-1 text-right font-normal">Last</th>
              {th('change1d', '%1T')}
              {th('drawdown', 'v.Hoch', 'Abstand zum 52-Wochen-Hoch')}
              {th('sma50d', 'SMA50T', 'Abstand zum 50-Tage-Durchschnitt')}
              {th('sma200d', 'SMA200T', 'Abstand zum 200-Tage-Durchschnitt')}
              {th('sma200w', 'SMA200W', 'Abstand zum 200-Wochen-Durchschnitt')}
              {th('fib618', 'FIB61.8', 'Abstand zum 61,8%-Retracement')}
              {th('rsiD', 'RSI T/W')}
              {th('signals', 'Sig')}
              {th('p20', 'P↑20T', 'Historische Wahrscheinlichkeit für höhere Kurse in 20 Handelstagen (Funktion PAT)')}
            </tr>
          </thead>
          <tbody>
            {rows.map((s, i) => {
              const sel = s.ticker === selected
              return (
                <tr
                  key={s.ticker}
                  data-ticker={s.ticker}
                  onClick={() => onSelect(s.ticker)}
                  className={`cursor-pointer border-b border-[#151b26] ${
                    sel ? 'bg-[#1d3a5f]' : i % 2 ? 'bg-[#0d121a]' : ''
                  } hover:bg-[#182030]`}
                >
                  <td className="whitespace-nowrap px-1.5 py-[3px] text-left">
                    <span className={`font-bold ${sel ? 'text-white' : 'text-[#ffa028]'}`}>{s.ticker}</span>{' '}
                    <span className="text-[#8a8a8a]">{s.name.slice(0, 16)}</span>
                  </td>
                  <td className="px-1.5 text-right text-white">{fmtNum(s.price)}</td>
                  <td className={`px-1.5 text-right ${signColor(s.change1d)}`}>{fmtPct(s.change1d, 2)}</td>
                  <td className="px-1.5 text-right text-[#d0d0d0]">{fmtPct(s.drawdown)}</td>
                  {(['sma50d', 'sma200d', 'sma200w', 'fib618'] as const).map((k) => (
                    <td key={k} className="px-1.5 text-right">
                      <span className={`px-1 ${distCell(s.dist[k], data.bands[k])}`}>{fmtPct(s.dist[k])}</span>
                      {k === 'sma200d' && s.sma200dRising !== null && (
                        <span className={s.sma200dRising ? 'text-[#4af626]' : 'text-[#ff433d]'}>
                          {s.sma200dRising ? '↗' : '↘'}
                        </span>
                      )}
                    </td>
                  ))}
                  <td className="whitespace-nowrap px-1.5 text-right">
                    <span className={`px-0.5 ${rsiCell(s.rsiD, data.rsiOversold)}`}>{s.rsiD?.toFixed(0) ?? '—'}</span>
                    <span className="text-[#555]">/</span>
                    <span className={`px-0.5 ${rsiCell(s.rsiW, data.rsiOversold)}`}>{s.rsiW?.toFixed(0) ?? '—'}</span>
                  </td>
                  <td className="px-1.5 text-right">
                    <span className={s.signals.length >= 3 ? 'font-bold text-[#4af626]' : 'text-white'}>
                      {s.signals.length || ''}
                    </span>
                  </td>
                  <td className="px-1.5 text-right">{probCell(data, s.ticker)}</td>
                </tr>
              )
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={11} className="px-2 py-6 text-center text-[#8a8a8a]">
                  KEINE TREFFER FÜR DIESE FILTER
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}
