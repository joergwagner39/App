'use client'

import { useEffect, useMemo, useState } from 'react'
import { Bar as VolumeBar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { SIGNAL_LABELS, type ScreenerStock } from '@/lib/screener'
import { C, Panel, fmtNum, fmtPct, signColor } from './ui'

interface Bar {
  t: number
  c: number
  v: number
}

/** Anzeige-Zeitraum → API-Zeitraum und Anzahl Kerzen (null = alle). */
const RANGES = {
  '1T': { api: '1d', bars: null },
  '5T': { api: '5d', bars: null },
  '6M': { api: '2y', bars: 126 },
  '1J': { api: '2y', bars: 252 },
  '2J': { api: '2y', bars: 504 },
} as const
type Range = keyof typeof RANGES

function movingAverage(bars: Bar[], n: number) {
  const out: (number | null)[] = []
  let sum = 0
  for (let i = 0; i < bars.length; i++) {
    sum += bars[i].c
    if (i >= n) sum -= bars[i - n].c
    out.push(i >= n - 1 ? sum / n : null)
  }
  return out
}

export default function DetailPanel({
  ticker,
  stock,
  compact = false,
}: {
  ticker: string
  stock: ScreenerStock | null
  /** ohne Niveau-Tabelle, für das Monitor-Layout */
  compact?: boolean
}) {
  const [bars, setBars] = useState<Bar[] | null>(null)
  const [currency, setCurrency] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const [range, setRange] = useState<Range>('1J')
  const [previousClose, setPreviousClose] = useState<number | null>(null)
  const api = RANGES[range].api
  const intraday = api !== '2y'

  useEffect(() => {
    let alive = true
    setBars(null)
    setError(false)
    fetch(`/api/terminal/chart?symbol=${encodeURIComponent(ticker)}&range=${api}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((b: { bars: Bar[]; currency: string | null; previousClose: number | null }) => {
        if (!alive) return
        setBars(b.bars)
        setCurrency(b.currency)
        setPreviousClose(b.previousClose)
      })
      .catch(() => alive && setError(true))
    return () => {
      alive = false
    }
  }, [ticker, api])

  const series = useMemo(() => {
    if (!bars?.length) return []
    const sma50 = intraday ? [] : movingAverage(bars, 50)
    const sma200 = intraday ? [] : movingAverage(bars, 200)
    const n = RANGES[range].bars
    return bars
      .map((b, i) => ({ t: b.t * 1000, c: b.c, v: b.v, sma50: sma50[i] ?? null, sma200: sma200[i] ?? null }))
      .slice(n ? -n : 0)
  }, [bars, range, intraday])
  const maxVolume = Math.max(1, ...series.map((p) => p.v))

  const last = bars?.length ? bars[bars.length - 1].c : stock?.price ?? null
  const prev = range === '1T' ? previousClose : range === '5T' ? null : bars && bars.length > 1 ? bars[bars.length - 2].c : null
  const chg = last !== null && prev ? (last / prev - 1) * 100 : stock?.change1d ?? null
  const cur = currency ?? stock?.currency ?? ''

  const levels: { label: string; value: number | null; dist: number | null; color: string }[] = stock
    ? [
        { label: 'SMA 50 Tage', value: stock.sma50d, dist: stock.dist.sma50d, color: C.cyan },
        { label: 'SMA 200 Tage', value: stock.sma200d, dist: stock.dist.sma200d, color: C.magenta },
        { label: 'SMA 200 Wochen', value: stock.sma200w, dist: stock.dist.sma200w, color: C.blue },
        { label: 'Fibo 38,2 %', value: stock.fib?.fib382 ?? null, dist: null, color: C.dim },
        { label: 'Fibo 50 %', value: stock.fib?.fib500 ?? null, dist: null, color: C.dim },
        { label: 'Fibo 61,8 %', value: stock.fib?.fib618 ?? null, dist: stock.dist.fib618, color: C.green },
        { label: 'Fibo 78,6 %', value: stock.fib?.fib786 ?? null, dist: null, color: C.dim },
        { label: '52W-Hoch', value: stock.high52w, dist: stock.drawdown, color: C.dim },
      ]
    : []

  return (
    <Panel
      title={`${ticker} · GP · Kurs & Niveaus`}
      right={
        <span className="flex gap-1">
          {(Object.keys(RANGES) as Range[]).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`px-1 ${range === r ? 'bg-[#ffa028] text-black' : 'hover:bg-white/10'}`}
            >
              {r}
            </button>
          ))}
        </span>
      }
      className="h-full"
      bodyClassName="flex flex-col"
    >
      <div className="flex shrink-0 flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-[#1f2836] px-2 py-1.5">
        <span className="text-lg font-bold text-[#ffa028]">{ticker}</span>
        <span className="truncate text-sm text-white">{stock?.name ?? ''}</span>
        <span className="text-lg text-white tabular-nums">
          {fmtNum(last)} <span className="text-xs text-[#8a8a8a]">{cur}</span>
        </span>
        <span className={`text-sm tabular-nums ${signColor(chg)}`}>{fmtPct(chg, 2)}</span>
        {stock && (
          <span className="text-[11px] text-[#8a8a8a]">
            {stock.sector} · {stock.style} · RSI {stock.rsiD?.toFixed(0) ?? '—'}/{stock.rsiW?.toFixed(0) ?? '—'}
          </span>
        )}
      </div>

      <div className="h-56 shrink-0 px-1 pt-2 lg:h-auto lg:min-h-[180px] lg:flex-1">
        {series.length ? (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={series} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="#182030" />
              <XAxis
                dataKey="t"
                type="number"
                domain={['dataMin', 'dataMax']}
                tickFormatter={(t) =>
                  range === '1T'
                    ? new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
                    : new Date(t).toLocaleDateString('de-DE', intraday ? { day: '2-digit', month: '2-digit' } : { month: 'short', year: '2-digit' })
                }
                stroke="#555"
                tick={{ fontSize: 10, fill: '#8a8a8a' }}
                minTickGap={40}
              />
              <YAxis
                orientation="right"
                domain={['auto', 'auto']}
                stroke="#555"
                tick={{ fontSize: 10, fill: '#8a8a8a' }}
                width={48}
                tickFormatter={(v) => fmtNum(v, 0)}
              />
              <YAxis yAxisId="vol" hide domain={[0, maxVolume * 4]} />
              <VolumeBar yAxisId="vol" dataKey="v" name="Volumen" fill="#3a5a8a" isAnimationActive={false} />
              <Tooltip
                contentStyle={{ background: '#0b0f17', border: '1px solid #ffa028', fontSize: 11, fontFamily: 'inherit' }}
                labelStyle={{ color: '#ffa028' }}
                labelFormatter={(t) => new Date(t as number).toLocaleString('de-DE', intraday ? { dateStyle: 'short', timeStyle: 'short' } : { dateStyle: 'medium' })}
                formatter={(v: number, name: string) => [name === 'Volumen' ? v.toLocaleString('de-DE') : fmtNum(v), name]}
              />
              {intraday && previousClose && (
                <ReferenceLine y={previousClose} stroke="#8a8a8a" strokeDasharray="2 2" label={{ value: 'Vortag', fill: '#8a8a8a', fontSize: 10, position: 'insideLeft' }} />
              )}
              {!intraday && stock?.fib && (
                <ReferenceLine y={stock.fib.fib618} stroke={C.green} strokeDasharray="4 3" label={{ value: '61,8%', fill: C.green, fontSize: 10, position: 'insideLeft' }} />
              )}
              {!intraday && stock?.sma200w && (
                <ReferenceLine y={stock.sma200w} stroke={C.blue} strokeDasharray="2 3" label={{ value: 'SMA200W', fill: C.blue, fontSize: 10, position: 'insideLeft' }} />
              )}
              <Line type="monotone" dataKey="c" name="Kurs" stroke={C.amber} dot={false} strokeWidth={1.5} isAnimationActive={false} />
              {!intraday && <Line type="monotone" dataKey="sma50" name="SMA 50" stroke={C.cyan} dot={false} strokeWidth={1} isAnimationActive={false} />}
              {!intraday && <Line type="monotone" dataKey="sma200" name="SMA 200" stroke={C.magenta} dot={false} strokeWidth={1} isAnimationActive={false} />}
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-[#8a8a8a]">
            {error ? 'CHART NICHT VERFÜGBAR' : 'LADE CHART …'}
          </div>
        )}
      </div>

      {stock ? (
        <div className="shrink-0 border-t border-[#1f2836] px-2 py-1.5 text-[11px] tabular-nums">
          <div className={compact ? 'hidden' : 'grid grid-cols-2 gap-x-4'}>
            {levels.map((l) => (
              <div key={l.label} className="flex justify-between gap-2 border-b border-[#151b26] py-[2px]">
                <span style={{ color: l.color }}>{l.label}</span>
                <span className="text-white">
                  {fmtNum(l.value)} {l.dist !== null && <span className="text-[#8a8a8a]">({fmtPct(l.dist)})</span>}
                </span>
              </div>
            ))}
          </div>
          <div className={`flex flex-wrap gap-1 ${compact ? '' : 'mt-1.5'}`}>
            {stock.signals.length ? (
              stock.signals.map((k) => (
                <span key={k} className="bg-[#4af626]/15 px-1.5 text-[#4af626]">
                  ■ {SIGNAL_LABELS[k]}
                </span>
              ))
            ) : (
              <span className="text-[#8a8a8a]">Kein Rücksetzer-Signal</span>
            )}
            {stock.fib && (
              <span className="ml-auto text-[#8a8a8a]">
                Welle {stock.fib.swingLowDate} → {stock.fib.swingHighDate}
              </span>
            )}
          </div>
        </div>
      ) : (
        <p className="shrink-0 border-t border-[#1f2836] px-2 py-1.5 text-[11px] text-[#8a8a8a]">
          Nicht im Screener-Universum – nur Chart und News.
        </p>
      )}
    </Panel>
  )
}
