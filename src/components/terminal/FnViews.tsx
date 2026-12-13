'use client'

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AI_STOCKS } from '@/lib/aiStocks'
import { SIGNAL_LABELS, type ScreenerStock } from '@/lib/screener'
import type { PatternData } from '@/lib/patterns'
import CandleChart, { type Candle } from './CandleChart'
import { C, fmtNewsTime, fmtNum, fmtPct, signColor } from './ui'

/* ---------- Funktionsverzeichnis ---------- */

export type FnCode =
  | 'CHART'
  | 'DES'
  | 'NEWS'
  | 'FA'
  | 'ANR'
  | 'DVD'
  | 'HDS'
  | 'GN'
  | 'TA'
  | 'INS'
  | 'HP'
  | 'COMP'
  | 'SEC'
  | 'KI'
  | 'FED'
  | 'TOP'
  | 'HEAT'
  | 'PAT'

export const FUNCTIONS: { code: FnCode; label: string; market?: boolean }[] = [
  { code: 'DES', label: 'Kurzporträt' },
  { code: 'CHART', label: 'Chart' },
  { code: 'NEWS', label: 'Schlagzeilen' },
  { code: 'FA', label: 'Jahreszahlen' },
  { code: 'ANR', label: 'Analysten' },
  { code: 'DVD', label: 'Dividenden' },
  { code: 'HDS', label: 'Aktionäre' },
  { code: 'GN', label: 'Gesamtnote' },
  { code: 'TA', label: 'Technische Analyse' },
  { code: 'PAT', label: 'Muster & Chance' },
  { code: 'INS', label: 'Käufe und Verkäufe' },
  { code: 'HP', label: 'Kurshistorie' },
  { code: 'COMP', label: 'Vergleich' },
  { code: 'SEC', label: 'Offizielle Meldungen (USA)' },
  { code: 'KI', label: 'KI-Steckbrief' },
  { code: 'FED', label: 'Zinserwartungen', market: true },
  { code: 'TOP', label: 'Top-Schlagzeilen', market: true },
  { code: 'HEAT', label: 'Heatmap', market: true },
]

export const fnLabel = (code: FnCode) => FUNCTIONS.find((f) => f.code === code)?.label ?? code

/* ---------- Hilfen ---------- */

function useJson<T>(url: string | null) {
  const [state, setState] = useState<{ data: T | null; error: string | null; loading: boolean }>({
    data: null,
    error: null,
    loading: !!url,
  })
  useEffect(() => {
    if (!url) return
    let alive = true
    setState({ data: null, error: null, loading: true })
    fetch(url)
      .then(async (r) => {
        const body = await r.json()
        if (!r.ok) throw new Error(body.error ?? `HTTP ${r.status}`)
        return body as T
      })
      .then((data) => alive && setState({ data, error: null, loading: false }))
      .catch((e) => alive && setState({ data: null, error: (e as Error).message, loading: false }))
    return () => {
      alive = false
    }
  }, [url])
  return state
}

const useFn = <T,>(fn: FnCode, symbol: string) => useJson<T>(`/api/terminal/fn?fn=${fn}&symbol=${encodeURIComponent(symbol)}`)

function Status({ loading, error, children }: { loading: boolean; error: string | null; children: ReactNode }) {
  if (loading) return <p className="p-3 text-[11px] text-[#6b7686]">LADE …</p>
  if (error) return <p className="p-3 text-[11px] text-[#ff433d]">KEINE DATEN · {error}</p>
  return <>{children}</>
}

/** Große Zahlen kompakt: Mrd./Mio. */
function big(v: number | null | undefined, digits = 2) {
  if (v === null || v === undefined) return '—'
  const a = Math.abs(v)
  if (a >= 1e12) return `${fmtNum(v / 1e12, digits)} Bio.`
  if (a >= 1e9) return `${fmtNum(v / 1e9, digits)} Mrd.`
  if (a >= 1e6) return `${fmtNum(v / 1e6, digits)} Mio.`
  return fmtNum(v, 0)
}

const ratio = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${fmtNum(v * 100, 1)} %`)

function KV({ k, v, className = '' }: { k: ReactNode; v: ReactNode; className?: string }) {
  return (
    <div className="flex justify-between gap-2 border-b border-[#151b26] py-[2px]">
      <span className="text-[#8a96a8]">{k}</span>
      <span className={`text-right tabular-nums text-white ${className}`}>{v}</span>
    </div>
  )
}

const H = ({ children }: { children: ReactNode }) => (
  <h4 className="mb-1 mt-3 text-[10px] font-bold uppercase tracking-wider text-[#ffa028] first:mt-0">{children}</h4>
)

function movingAverage(values: number[], n: number) {
  const out: (number | null)[] = []
  let sum = 0
  for (let i = 0; i < values.length; i++) {
    sum += values[i]
    if (i >= n) sum -= values[i - n]
    out.push(i >= n - 1 ? sum / n : null)
  }
  return out
}

/* ---------- CHART ---------- */

const CHART_RANGES = {
  '1T': { api: '1d', bars: 0 },
  '5T': { api: '5d', bars: 0 },
  '1M': { api: '2y', bars: 21 },
  '3M': { api: '2y', bars: 63 },
  '6M': { api: '2y', bars: 126 },
  '1J': { api: '2y', bars: 252 },
  '5J': { api: '5y', bars: 0 },
} as const
type ChartRange = keyof typeof CHART_RANGES

export function ChartView({ symbol, stock }: { symbol: string; stock: ScreenerStock | null }) {
  const [range, setRange] = useState<ChartRange>('1J')
  const { api, bars } = CHART_RANGES[range]
  const { data, error, loading } = useJson<{ bars: Candle[]; currency: string | null; previousClose: number | null }>(
    `/api/terminal/chart?symbol=${encodeURIComponent(symbol)}&range=${api}`,
  )

  const view = useMemo(() => {
    const all = data?.bars ?? []
    const closes = all.map((b) => b.c)
    const daily = api === '2y'
    const weekly = api === '5y'
    const overlays = daily
      ? [
          { name: 'SMA 50', color: C.cyan, values: movingAverage(closes, 50) },
          { name: 'SMA 200', color: C.magenta, values: movingAverage(closes, 200) },
        ]
      : weekly
        ? [
            { name: 'SMA 50W', color: C.cyan, values: movingAverage(closes, 50) },
            { name: 'SMA 200W', color: C.blue, values: movingAverage(closes, 200) },
          ]
        : []
    const from = bars ? Math.max(0, all.length - bars) : 0
    return {
      candles: all.slice(from),
      overlays: overlays.map((o) => ({ ...o, values: o.values.slice(from) })),
    }
  }, [data, api, bars])

  const last = view.candles[view.candles.length - 1]
  const first = view.candles[0]
  const base = range === '1T' ? data?.previousClose ?? first?.o : first?.c
  const chg = last && base ? (last.c / base - 1) * 100 : null

  const levels =
    api === '1d'
      ? data?.previousClose
        ? [{ y: data.previousClose, label: 'Vortag', color: '#6b7686' }]
        : []
      : [
          ...(stock?.fib ? [{ y: stock.fib.fib618, label: 'Fibo 61,8 %', color: C.green }] : []),
          ...(stock?.sma200w && api === '2y' ? [{ y: stock.sma200w, label: 'SMA 200W', color: C.blue }] : []),
        ]

  const timeFormat = (t: number) => {
    const d = new Date(t * 1000)
    if (range === '1T') return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
    if (range === '5T' || range === '1M') return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })
    return d.toLocaleDateString('de-DE', { month: 'short', year: '2-digit' })
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 flex-wrap items-baseline gap-x-2 px-2 py-1">
        <span className="text-[15px] font-bold tabular-nums text-white">{fmtNum(last?.c)}</span>
        <span className="text-[10px] text-[#8a96a8]">{data?.currency}</span>
        <span className={`text-[11px] tabular-nums ${signColor(chg)}`}>{fmtPct(chg, 2)}</span>
        <span className="text-[10px] text-[#6b7686]">im Zeitraum</span>
        <span className="ml-auto flex gap-px text-[10px]">
          {(Object.keys(CHART_RANGES) as ChartRange[]).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`px-1.5 py-px ${range === r ? 'bg-[#ffa028] font-bold text-black' : 'bg-[#121824] text-[#8a96a8] hover:text-white'}`}
            >
              {r}
            </button>
          ))}
        </span>
      </div>
      <div className="min-h-0 flex-1 px-1 pb-1">
        <Status loading={loading} error={error}>
          <CandleChart candles={view.candles} overlays={view.overlays} levels={levels} timeFormat={timeFormat} />
        </Status>
      </div>
    </div>
  )
}

/* ---------- DES: Kurzporträt ---------- */

export function DesView({ symbol }: { symbol: string }) {
  const { data, error, loading } = useFn<any>('DES', symbol)
  const s = data?.stats ?? {}
  return (
    <Status loading={loading} error={error}>
      {data && (
        <div className="grid gap-4 p-2 text-[11px] md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div>
            <div className="text-[14px] font-bold text-white">{data.name}</div>
            <div className="mb-2 text-[#8a96a8]">
              {[data.sector, data.industry, data.country, data.exchange].filter(Boolean).join(' · ')}
            </div>
            <p className="leading-relaxed text-[#c8d0dc]">{data.summary ?? 'Keine Beschreibung verfügbar.'}</p>
            {data.officers?.length > 0 && (
              <>
                <H>Management</H>
                {data.officers.map((o: any) => (
                  <KV key={o.name} k={o.name} v={<span className="text-[#8a96a8]">{o.title}</span>} />
                ))}
              </>
            )}
          </div>
          <div>
            <H>Kennzahlen</H>
            <KV k="Börsenwert" v={`${big(s.marketCap)} ${data.currency ?? ''}`} />
            <KV k="KGV (12M / erw.)" v={`${fmtNum(s.trailingPE, 1)} / ${fmtNum(s.forwardPE, 1)}`} />
            <KV k="PEG" v={fmtNum(s.pegRatio)} />
            <KV k="Kurs/Buchwert" v={fmtNum(s.priceToBook)} />
            <KV k="Beta" v={fmtNum(s.beta)} />
            <KV k="Dividendenrendite" v={ratio(s.dividendYield)} />
            <KV k="Umsatzwachstum" v={ratio(s.revenueGrowth)} className={signColor(s.revenueGrowth)} />
            <KV k="Bruttomarge" v={ratio(s.grossMargins)} />
            <KV k="Operative Marge" v={ratio(s.operatingMargins)} />
            <KV k="Nettomarge" v={ratio(s.profitMargins)} />
            <KV k="Eigenkapitalrendite" v={ratio(s.returnOnEquity)} />
            <KV k="Verschuldung/EK" v={s.debtToEquity !== null ? `${fmtNum(s.debtToEquity, 0)} %` : '—'} />
            <KV k="52W Tief / Hoch" v={`${fmtNum(s.week52Low)} / ${fmtNum(s.week52High)}`} />
            <H>Firma</H>
            <KV k="Mitarbeiter" v={data.employees?.toLocaleString('de-DE') ?? '—'} />
            <KV k="Sitz" v={[data.city, data.country].filter(Boolean).join(', ') || '—'} />
            {data.website && (
              <KV
                k="Website"
                v={
                  <a href={data.website} target="_blank" rel="noreferrer" className="text-[#5fb4ff] hover:underline">
                    {data.website.replace(/^https?:\/\//, '')}
                  </a>
                }
              />
            )}
          </div>
        </div>
      )}
    </Status>
  )
}

/* ---------- FA: Jahreszahlen ---------- */

const FA_ROWS: { key: string; label: string; eps?: boolean }[] = [
  { key: 'TotalRevenue', label: 'Umsatz' },
  { key: 'GrossProfit', label: 'Bruttogewinn' },
  { key: 'OperatingIncome', label: 'Betriebsgewinn' },
  { key: 'NetIncome', label: 'Reingewinn' },
  { key: 'DilutedEPS', label: 'Gewinn je Aktie', eps: true },
  { key: 'OperatingCashFlow', label: 'Geldfluss aus Geschäft' },
  { key: 'CapitalExpenditure', label: 'Investitionen' },
  { key: 'FreeCashFlow', label: 'Freier Geldfluss' },
  { key: 'CashAndCashEquivalents', label: 'Flüssige Mittel' },
  { key: 'TotalDebt', label: 'Schulden' },
  { key: 'StockholdersEquity', label: 'Eigenkapital' },
  { key: 'TotalAssets', label: 'Bilanzsumme' },
]

export function FaView({ symbol }: { symbol: string }) {
  const { data, error, loading } = useFn<{ name: string; currency: string | null; years: Record<string, Record<string, number>> }>(
    'FA',
    symbol,
  )
  const years = Object.keys(data?.years ?? {}).sort().slice(-4)
  const val = (y: string, k: string) => data?.years[y]?.[k] ?? null
  const kpis: { label: string; f: (y: string, prev?: string) => number | null }[] = [
    {
      label: 'Umsatzwachstum',
      f: (y, p) => (p && val(y, 'TotalRevenue') && val(p, 'TotalRevenue') ? (val(y, 'TotalRevenue')! / val(p, 'TotalRevenue')! - 1) : null),
    },
    { label: 'Bruttomarge', f: (y) => (val(y, 'TotalRevenue') ? (val(y, 'GrossProfit') ?? NaN) / val(y, 'TotalRevenue')! : null) },
    { label: 'Operative Marge', f: (y) => (val(y, 'TotalRevenue') ? (val(y, 'OperatingIncome') ?? NaN) / val(y, 'TotalRevenue')! : null) },
    { label: 'Nettomarge', f: (y) => (val(y, 'TotalRevenue') ? (val(y, 'NetIncome') ?? NaN) / val(y, 'TotalRevenue')! : null) },
    { label: 'FCF-Marge', f: (y) => (val(y, 'TotalRevenue') ? (val(y, 'FreeCashFlow') ?? NaN) / val(y, 'TotalRevenue')! : null) },
    { label: 'Eigenkapitalrendite', f: (y) => (val(y, 'StockholdersEquity') ? (val(y, 'NetIncome') ?? NaN) / val(y, 'StockholdersEquity')! : null) },
  ]
  const fmtV = (v: number | null, eps?: boolean) =>
    v === null ? '—' : eps ? fmtNum(v) : fmtNum(v / 1e9, 2)

  return (
    <Status loading={loading} error={error}>
      {data && years.length === 0 && <p className="p-3 text-[11px] text-[#6b7686]">Keine Jahreszahlen verfügbar.</p>}
      {years.length > 0 && (
        <table className="w-full border-collapse text-[11px] tabular-nums">
          <thead>
            <tr className="text-[#8a96a8]">
              <th className="px-2 py-1 text-left font-normal">Mrd. {data?.currency}</th>
              {years.map((y) => (
                <th key={y} className="px-2 py-1 text-right font-normal">
                  {y}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {FA_ROWS.map((r) => (
              <tr key={r.key} className="border-b border-[#151b26]">
                <td className="px-2 py-[2px] text-[#c8d0dc]">{r.label}</td>
                {years.map((y) => {
                  const v = val(y, r.key)
                  return (
                    <td key={y} className={`px-2 text-right ${v !== null && v < 0 ? 'text-[#ff433d]' : 'text-white'}`}>
                      {fmtV(v, r.eps)}
                    </td>
                  )
                })}
              </tr>
            ))}
            <tr>
              <td colSpan={years.length + 1} className="px-2 pb-1 pt-3 text-[10px] font-bold uppercase tracking-wider text-[#ffa028]">
                Kennzahlen
              </td>
            </tr>
            {kpis.map((k) => (
              <tr key={k.label} className="border-b border-[#151b26]">
                <td className="px-2 py-[2px] text-[#c8d0dc]">{k.label}</td>
                {years.map((y, i) => {
                  const v = k.f(y, years[i - 1])
                  const ok = v !== null && Number.isFinite(v)
                  return (
                    <td key={y} className={`px-2 text-right ${ok && v! < 0 ? 'text-[#ff433d]' : 'text-white'}`}>
                      {ok ? `${fmtNum(v! * 100, 1)} %` : '—'}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Status>
  )
}

/* ---------- NEWS / TOP ---------- */

interface NewsItem {
  id: string
  title: string
  publisher: string | null
  link: string
  time: number | null
  tickers: string[]
}

export function NewsView({ symbols, onSelect }: { symbols: string[]; onSelect: (t: string) => void }) {
  const { data, error, loading } = useJson<{ news: NewsItem[] }>(
    symbols.length ? `/api/terminal/news?symbols=${encodeURIComponent(symbols.join(','))}` : null,
  )
  return (
    <Status loading={loading} error={error}>
      <table className="w-full border-collapse text-[11px]">
        <tbody>
          {(data?.news ?? []).map((n) => (
            <tr key={n.id} className="border-b border-[#151b26] align-top hover:bg-[#121824]">
              <td className="w-11 whitespace-nowrap px-2 py-[3px] tabular-nums text-[#8a96a8]">{fmtNewsTime(n.time)}</td>
              <td className="hidden w-28 truncate px-1 py-[3px] text-[#ffa028] sm:table-cell">{n.publisher}</td>
              <td className="px-1 py-[3px]">
                <a href={n.link} target="_blank" rel="noreferrer" className="text-[#e6ebf2] hover:text-[#5fb4ff]">
                  {n.title}
                </a>{' '}
                {n.tickers.slice(0, 3).map((t) => (
                  <button key={t} onClick={() => onSelect(t)} className="ml-1 text-[10px] text-[#5fb4ff] hover:underline">
                    {t}
                  </button>
                ))}
              </td>
            </tr>
          ))}
          {data && data.news.length === 0 && (
            <tr>
              <td className="p-3 text-[#6b7686]">Keine Meldungen.</td>
            </tr>
          )}
        </tbody>
      </table>
    </Status>
  )
}

/* ---------- ANR: Analysten ---------- */

const REC_LABELS: Record<string, string> = {
  strong_buy: 'Starker Kauf',
  buy: 'Kaufen',
  hold: 'Halten',
  underperform: 'Untergewichten',
  sell: 'Verkaufen',
}

export function AnrView({ symbol }: { symbol: string }) {
  const { data, error, loading } = useFn<any>('ANR', symbol)
  const lo = data?.targetLow ?? 0
  const hi = data?.targetHigh ?? 0
  const pos = (v: number | null) => (v === null || hi === lo ? 50 : Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100)))
  const upside = data?.price && data?.targetMean ? (data.targetMean / data.price - 1) * 100 : null
  return (
    <Status loading={loading} error={error}>
      {data && (
        <div className="p-2 text-[11px]">
          <div className="flex flex-wrap items-baseline gap-x-4">
            <span className="text-[16px] font-bold text-[#ffa028]">{REC_LABELS[data.recommendation] ?? data.recommendation ?? '—'}</span>
            <span className="text-[#8a96a8]">
              Ø-Note {fmtNum(data.recommendationMean)} (1 = starker Kauf, 5 = Verkauf) · {data.analysts ?? 0} Analysten
            </span>
          </div>
          <H>Kursziele ({data.currency})</H>
          {data.targetHigh ? (
            <div className="relative mb-6 mt-5 h-1.5 bg-[#1f2836]">
              <div className="absolute -top-4 text-[10px] text-[#8a96a8]" style={{ left: 0 }}>
                Tief {fmtNum(data.targetLow)}
              </div>
              <div className="absolute -top-4 right-0 text-[10px] text-[#8a96a8]">Hoch {fmtNum(data.targetHigh)}</div>
              <div className="absolute -top-1 h-3.5 w-0.5 bg-white" style={{ left: `${pos(data.price)}%` }} title="Kurs" />
              <div className="absolute top-3 -translate-x-1/2 text-[10px] text-white" style={{ left: `${pos(data.price)}%` }}>
                Kurs {fmtNum(data.price)}
              </div>
              <div className="absolute -top-1 h-3.5 w-0.5 bg-[#26c281]" style={{ left: `${pos(data.targetMean)}%` }} />
              <div className="absolute top-3 -translate-x-1/2 text-[10px] text-[#26c281]" style={{ left: `${pos(data.targetMean)}%` }}>
                Ziel {fmtNum(data.targetMean)} ({fmtPct(upside)})
              </div>
            </div>
          ) : (
            <p className="text-[#6b7686]">Keine Kursziele.</p>
          )}
          <H>Empfehlungen</H>
          {(data.trend as any[]).map((t) => {
            const total = t.strongBuy + t.buy + t.hold + t.sell + t.strongSell || 1
            const seg = [
              [t.strongBuy, '#1f9d55'],
              [t.buy, '#26c281'],
              [t.hold, '#8a96a8'],
              [t.sell, '#ff7a45'],
              [t.strongSell, '#ff433d'],
            ] as const
            return (
              <div key={t.period} className="mb-1 flex items-center gap-2">
                <span className="w-10 text-[#8a96a8]">{t.period === '0m' ? 'jetzt' : t.period.replace('m', ' M')}</span>
                <div className="flex h-3 flex-1">
                  {seg.map(([n, color], i) =>
                    n ? <div key={i} style={{ width: `${(n / total) * 100}%`, background: color }} title={String(n)} /> : null,
                  )}
                </div>
                <span className="w-24 text-right tabular-nums text-[#c8d0dc]">
                  {t.strongBuy + t.buy}/{t.hold}/{t.sell + t.strongSell}
                </span>
              </div>
            )
          })}
          <p className="text-[10px] text-[#6b7686]">Kaufen / Halten / Verkaufen</p>
          {data.changes?.length > 0 && (
            <>
              <H>Letzte Änderungen</H>
              <table className="w-full text-[11px]">
                <tbody>
                  {(data.changes as any[]).map((c, i) => (
                    <tr key={i} className="border-b border-[#151b26]">
                      <td className="py-[2px] pr-2 tabular-nums text-[#8a96a8]">{new Date(c.date * 1000).toLocaleDateString('de-DE')}</td>
                      <td className="pr-2 text-white">{c.firm}</td>
                      <td className={c.action === 'up' ? 'text-[#26c281]' : c.action === 'down' ? 'text-[#ff433d]' : 'text-[#c8d0dc]'}>
                        {c.from ? `${c.from} → ` : ''}
                        {c.to}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      )}
    </Status>
  )
}

/* ---------- DVD: Dividenden ---------- */

export function DvdView({ symbol }: { symbol: string }) {
  const { data, error, loading } = useFn<any>('DVD', symbol)
  const byYear = useMemo(() => {
    const m = new Map<number, number>()
    for (const d of (data?.history ?? []) as { amount: number; date: number }[]) {
      const y = new Date(d.date * 1000).getFullYear()
      m.set(y, (m.get(y) ?? 0) + d.amount)
    }
    return Array.from(m.entries()).sort((a, b) => a[0] - b[0])
  }, [data])
  const maxY = Math.max(0.0001, ...byYear.map(([, v]) => v))
  return (
    <Status loading={loading} error={error}>
      {data && (
        <div className="grid gap-4 p-2 text-[11px] md:grid-cols-2">
          <div>
            <H>Aktuell</H>
            <KV k="Dividende je Aktie (Jahr)" v={`${fmtNum(data.rate)} ${data.currency ?? ''}`} />
            <KV k="Rendite" v={ratio(data.yield)} />
            <KV k="Ø-Rendite 5 Jahre" v={data.fiveYearAvgYield !== null ? `${fmtNum(data.fiveYearAvgYield)} %` : '—'} />
            <KV k="Ausschüttungsquote" v={ratio(data.payoutRatio)} />
            <KV k="Ex-Tag" v={data.exDate ?? '—'} />
            <H>Summe je Jahr</H>
            <div className="flex h-24 items-end gap-1">
              {byYear.map(([y, v]) => (
                <div key={y} className="flex flex-1 flex-col items-center gap-0.5">
                  <span className="text-[9px] text-[#c8d0dc]">{fmtNum(v)}</span>
                  <div className="w-full bg-[#ffa028]" style={{ height: `${(v / maxY) * 64}px` }} />
                  <span className="text-[9px] text-[#8a96a8]">{String(y).slice(2)}</span>
                </div>
              ))}
              {byYear.length === 0 && <span className="text-[#6b7686]">Keine Dividenden in den letzten 10 Jahren.</span>}
            </div>
          </div>
          <div>
            <H>Zahlungen</H>
            {(data.history as any[]).slice(0, 24).map((d) => (
              <KV key={d.date} k={new Date(d.date * 1000).toLocaleDateString('de-DE')} v={`${fmtNum(d.amount, 4)} ${data.currency ?? ''}`} />
            ))}
          </div>
        </div>
      )}
    </Status>
  )
}

/* ---------- HDS: Aktionäre ---------- */

export function HdsView({ symbol }: { symbol: string }) {
  const { data, error, loading } = useFn<any>('HDS', symbol)
  const table = (rows: any[]) => (
    <table className="w-full text-[11px] tabular-nums">
      <thead className="text-[#8a96a8]">
        <tr>
          <th className="text-left font-normal">Name</th>
          <th className="text-right font-normal">Anteil</th>
          <th className="text-right font-normal">Wert</th>
          <th className="text-right font-normal">Δ</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.name} className="border-b border-[#151b26]">
            <td className="max-w-[160px] truncate py-[2px] pr-2 text-white">{r.name}</td>
            <td className="text-right text-white">{ratio(r.pct)}</td>
            <td className="text-right text-[#c8d0dc]">{big(r.value, 1)}</td>
            <td className={`text-right ${signColor(r.change)}`}>{r.change !== null ? fmtPct(r.change * 100) : '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
  return (
    <Status loading={loading} error={error}>
      {data && (
        <div className="p-2 text-[11px]">
          <div className="grid grid-cols-3 gap-2">
            <KV k="Insider" v={ratio(data.insiders)} />
            <KV k="Institutionen" v={ratio(data.institutions)} />
            <KV k="Anzahl" v={data.institutionCount?.toLocaleString('de-DE') ?? '—'} />
          </div>
          <div className="mt-1 grid gap-4 lg:grid-cols-2">
            <div>
              <H>Größte Institutionen</H>
              {table(data.institutionsList)}
            </div>
            <div>
              <H>Größte Fonds</H>
              {table(data.funds)}
            </div>
          </div>
        </div>
      )}
    </Status>
  )
}

/* ---------- INS: Käufe und Verkäufe (Insider) ---------- */

export function InsView({ symbol }: { symbol: string }) {
  const { data, error, loading } = useFn<any>('INS', symbol)
  return (
    <Status loading={loading} error={error}>
      {data && (
        <div className="p-2 text-[11px]">
          <div className="grid grid-cols-3 gap-2">
            <KV k={`Käufe (${data.summary.buyCount ?? 0})`} v={big(data.summary.buys, 1)} className="text-[#26c281]" />
            <KV k={`Verkäufe (${data.summary.sellCount ?? 0})`} v={big(data.summary.sells, 1)} className="text-[#ff433d]" />
            <KV k="Netto (Stück)" v={big(data.summary.net, 1)} className={signColor(data.summary.net)} />
          </div>
          <p className="mb-2 text-[10px] text-[#6b7686]">Insider-Aktivität der letzten {data.summary.period ?? '6m'} in Stück</p>
          <table className="w-full text-[11px] tabular-nums">
            <thead className="text-[#8a96a8]">
              <tr>
                <th className="text-left font-normal">Datum</th>
                <th className="text-left font-normal">Person</th>
                <th className="text-left font-normal">Vorgang</th>
                <th className="text-right font-normal">Stück</th>
                <th className="text-right font-normal">Wert</th>
              </tr>
            </thead>
            <tbody>
              {(data.transactions as any[]).map((t, i) => {
                const sale = /sale|sell/i.test(t.text)
                const buy = /purchase|buy/i.test(t.text)
                return (
                  <tr key={i} className="border-b border-[#151b26] align-top">
                    <td className="whitespace-nowrap py-[2px] pr-2 text-[#8a96a8]">{t.date}</td>
                    <td className="pr-2 text-white">
                      {t.name}
                      <div className="text-[10px] text-[#6b7686]">{t.relation}</div>
                    </td>
                    <td className={`pr-2 ${sale ? 'text-[#ff433d]' : buy ? 'text-[#26c281]' : 'text-[#c8d0dc]'}`}>
                      {t.text || '—'}
                    </td>
                    <td className="text-right text-white">{big(t.shares, 1)}</td>
                    <td className="text-right text-[#c8d0dc]">{big(t.value, 1)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Status>
  )
}

/* ---------- GN: Gesamtnote ---------- */

export function GnView({ symbol }: { symbol: string }) {
  const { data, error, loading } = useFn<any>('GN', symbol)
  const color = (score: number | null) =>
    score === null ? '#6b7686' : score >= 70 ? '#26c281' : score >= 50 ? '#ffa028' : '#ff433d'
  return (
    <Status loading={loading} error={error}>
      {data && (
        <div className="flex flex-col gap-3 p-2 text-[11px] sm:flex-row">
          <div className="flex shrink-0 flex-col items-center justify-center border border-[#1f2836] px-6 py-3">
            <span className="text-[48px] font-bold leading-none" style={{ color: color(data.total) }}>
              {data.grade}
            </span>
            <span className="mt-1 text-[#8a96a8]">{data.total !== null ? `${fmtNum(data.total, 0)} / 100` : ''}</span>
          </div>
          <div className="flex-1">
            {(data.parts as any[]).map((p) => (
              <div key={p.key} className="mb-2">
                <div className="flex justify-between">
                  <span className="font-bold text-white">{p.key}</span>
                  <span className="tabular-nums" style={{ color: color(p.score) }}>
                    {p.score !== null ? fmtNum(p.score, 0) : '—'}
                  </span>
                </div>
                <div className="h-1.5 bg-[#1f2836]">
                  <div className="h-full" style={{ width: `${p.score ?? 0}%`, background: color(p.score) }} />
                </div>
                <div className="text-[10px] text-[#8a96a8]">{p.detail}</div>
              </div>
            ))}
            <p className="text-[10px] text-[#6b7686]">
              Eigene Faustformel aus Yahoo-Kennzahlen und Screener-Signalen. A ≥ 75, B ≥ 62, C ≥ 50, D ≥ 38, sonst E.
            </p>
          </div>
        </div>
      )}
    </Status>
  )
}

/* ---------- TA: Technische Analyse ---------- */

export function TaView({ stock }: { stock: ScreenerStock | null }) {
  if (!stock) return <p className="p-3 text-[11px] text-[#6b7686]">Technische Analyse gibt es für Titel im Screener-Universum.</p>
  const rows: { label: string; value: number | null; dist: number | null; color: string; hint: string }[] = [
    { label: 'SMA 50 Tage', value: stock.sma50d, dist: stock.dist.sma50d, color: C.cyan, hint: 'kurzfristiger Trend' },
    { label: 'SMA 200 Tage', value: stock.sma200d, dist: stock.dist.sma200d, color: C.magenta, hint: stock.sma200dRising ? 'steigt ↗' : 'fällt ↘' },
    { label: 'SMA 200 Wochen', value: stock.sma200w, dist: stock.dist.sma200w, color: C.blue, hint: 'langfristige Basis' },
    { label: 'Fibo 38,2 %', value: stock.fib?.fib382 ?? null, dist: null, color: '#8a96a8', hint: '' },
    { label: 'Fibo 50 %', value: stock.fib?.fib500 ?? null, dist: null, color: '#8a96a8', hint: '' },
    { label: 'Fibo 61,8 %', value: stock.fib?.fib618 ?? null, dist: stock.dist.fib618, color: C.green, hint: 'goldener Schnitt' },
    { label: 'Fibo 78,6 %', value: stock.fib?.fib786 ?? null, dist: null, color: '#8a96a8', hint: '' },
    { label: '52W-Hoch', value: stock.high52w, dist: stock.drawdown, color: '#8a96a8', hint: '' },
  ]
  const trend =
    stock.dist.sma200d !== null && stock.dist.sma200d > 0 && stock.sma200dRising
      ? 'Aufwärtstrend: Kurs über steigendem 200-Tage-Schnitt.'
      : stock.dist.sma200d !== null && stock.dist.sma200d < 0 && stock.sma200dRising === false
        ? 'Abwärtstrend: Kurs unter fallendem 200-Tage-Schnitt – Rücksetzer mit Vorsicht.'
        : 'Seitwärts / Übergang: Kurs und 200-Tage-Schnitt ohne klare Richtung.'
  return (
    <div className="grid gap-4 p-2 text-[11px] md:grid-cols-2">
      <div>
        <H>Niveaus</H>
        {rows.map((r) => (
          <KV
            key={r.label}
            k={<span style={{ color: r.color }}>{r.label}</span>}
            v={
              <>
                {fmtNum(r.value)} {r.dist !== null && <span className="text-[#8a96a8]">({fmtPct(r.dist)})</span>}
              </>
            }
          />
        ))}
        {stock.fib && (
          <p className="mt-1 text-[10px] text-[#6b7686]">
            Welle {fmtNum(stock.fib.swingLow)} ({stock.fib.swingLowDate}) → {fmtNum(stock.fib.swingHigh)} ({stock.fib.swingHighDate})
          </p>
        )}
      </div>
      <div>
        <H>Momentum</H>
        <KV k="RSI 14 Tag" v={fmtNum(stock.rsiD, 1)} className={(stock.rsiD ?? 50) < 30 ? 'text-[#26c281]' : (stock.rsiD ?? 50) > 70 ? 'text-[#ff433d]' : ''} />
        <KV k="RSI 14 Woche" v={fmtNum(stock.rsiW, 1)} className={(stock.rsiW ?? 50) < 30 ? 'text-[#26c281]' : ''} />
        <KV k="Abstand 52W-Hoch" v={fmtPct(stock.drawdown)} />
        <H>Signale</H>
        <div className="flex flex-wrap gap-1">
          {stock.signals.length ? (
            stock.signals.map((k) => (
              <span key={k} className="bg-[#26c281]/15 px-1.5 text-[#26c281]">
                ■ {SIGNAL_LABELS[k]}
              </span>
            ))
          ) : (
            <span className="text-[#8a96a8]">Kein Rücksetzer-Signal</span>
          )}
        </div>
        <H>Einordnung</H>
        <p className="leading-relaxed text-[#c8d0dc]">{trend}</p>
      </div>
    </div>
  )
}

/* ---------- HP: Kurshistorie ---------- */

export function HpView({ symbol }: { symbol: string }) {
  const { data, error, loading } = useJson<{ bars: Candle[]; currency: string | null }>(
    `/api/terminal/chart?symbol=${encodeURIComponent(symbol)}&range=2y`,
  )
  const rows = (data?.bars ?? []).slice(-120).reverse()
  return (
    <Status loading={loading} error={error}>
      <table className="w-full border-collapse text-[11px] tabular-nums">
        <thead className="sticky top-0 bg-[#121824] text-[#8a96a8]">
          <tr>
            {['Datum', 'Eröffnung', 'Hoch', 'Tief', 'Schluss', '%', 'Volumen'].map((h, i) => (
              <th key={h} className={`px-2 py-1 font-normal ${i ? 'text-right' : 'text-left'}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((b, i) => {
            const prev = rows[i + 1]
            const chg = prev ? (b.c / prev.c - 1) * 100 : null
            return (
              <tr key={b.t} className="border-b border-[#151b26]">
                <td className="px-2 py-[2px] text-[#8a96a8]">{new Date(b.t * 1000).toLocaleDateString('de-DE')}</td>
                <td className="px-2 text-right text-[#c8d0dc]">{fmtNum(b.o)}</td>
                <td className="px-2 text-right text-[#c8d0dc]">{fmtNum(b.h)}</td>
                <td className="px-2 text-right text-[#c8d0dc]">{fmtNum(b.l)}</td>
                <td className="px-2 text-right text-white">{fmtNum(b.c)}</td>
                <td className={`px-2 text-right ${signColor(chg)}`}>{fmtPct(chg, 2)}</td>
                <td className="px-2 text-right text-[#8a96a8]">{big(b.v, 1)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Status>
  )
}

/* ---------- COMP: Vergleich ---------- */

function useCloses(symbol: string) {
  return useJson<{ bars: Candle[] }>(`/api/terminal/chart?symbol=${encodeURIComponent(symbol)}&range=2y`)
}

export function CompView({ symbol }: { symbol: string }) {
  const europe = /\.(DE|PA|AS|MI|CO|SW|L)$/.test(symbol)
  const benchmarks = europe ? ['^STOXX50E', '^GDAXI'] : ['^GSPC', '^NDX']
  const a = useCloses(symbol)
  const b = useCloses(benchmarks[0])
  const c = useCloses(benchmarks[1])
  const names = [symbol, europe ? 'Euro Stoxx 50' : 'S&P 500', europe ? 'DAX' : 'Nasdaq 100']
  const colors = [C.amber, C.blue, C.magenta]

  const series = useMemo(() => {
    const sets = [a.data?.bars, b.data?.bars, c.data?.bars]
    if (!sets[0]?.length) return []
    const from = sets[0][Math.max(0, sets[0].length - 252)].t
    const maps = sets.map((bars) => new Map((bars ?? []).filter((x) => x.t >= from - 4 * 86400).map((x) => [new Date(x.t * 1000).toDateString(), x.c])))
    const bases = sets.map((bars) => (bars ?? []).find((x) => x.t >= from)?.c ?? null)
    return sets[0]
      .filter((x) => x.t >= from)
      .map((x) => {
        const key = new Date(x.t * 1000).toDateString()
        const row: Record<string, number | null> = { t: x.t * 1000 }
        maps.forEach((m, i) => {
          const v = m.get(key)
          row[names[i]] = v !== undefined && bases[i] ? (v / bases[i]! - 1) * 100 : null
        })
        return row
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.data, b.data, c.data])

  const lastOf = (name: string) => {
    for (let i = series.length - 1; i >= 0; i--) if (series[i][name] !== null) return series[i][name]
    return null
  }

  return (
    <Status loading={a.loading} error={a.error}>
      <div className="flex h-full flex-col p-1">
        <div className="flex shrink-0 flex-wrap gap-3 px-1 text-[11px]">
          <span className="text-[#8a96a8]">Performance 1 Jahr</span>
          {names.map((n, i) => (
            <span key={n} style={{ color: colors[i] }}>
              ■ {n} <span className={signColor(lastOf(n))}>{fmtPct(lastOf(n))}</span>
            </span>
          ))}
        </div>
        <div className="min-h-[160px] flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series} margin={{ top: 6, right: 4, bottom: 0, left: 0 }}>
              <XAxis
                dataKey="t"
                type="number"
                domain={['dataMin', 'dataMax']}
                tickFormatter={(t) => new Date(t).toLocaleDateString('de-DE', { month: 'short', year: '2-digit' })}
                stroke="#1f2836"
                tick={{ fontSize: 10, fill: '#6b7686' }}
                minTickGap={40}
              />
              <YAxis orientation="right" stroke="#1f2836" width={44} tick={{ fontSize: 10, fill: '#6b7686' }} tickFormatter={(v) => `${v}%`} />
              <Tooltip
                contentStyle={{ background: '#0b0f17', border: '1px solid #ffa028', fontSize: 11, fontFamily: 'inherit' }}
                labelFormatter={(t) => new Date(t as number).toLocaleDateString('de-DE')}
                formatter={(v: number, n: string) => [fmtPct(v), n]}
              />
              {names.map((n, i) => (
                <Line key={n} dataKey={n} stroke={colors[i]} dot={false} strokeWidth={i ? 1 : 1.6} isAnimationActive={false} connectNulls />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </Status>
  )
}

/* ---------- SEC: Offizielle Meldungen ---------- */

const FORM_HINTS: Record<string, string> = {
  '10-K': 'Jahresbericht',
  '10-Q': 'Quartalsbericht',
  '8-K': 'Ad-hoc-Meldung',
  '4': 'Insider-Geschäft',
  'DEF 14A': 'Hauptversammlung',
  '144': 'geplanter Insider-Verkauf',
  'SC 13G': 'Großaktionär',
  'SC 13G/A': 'Großaktionär',
  '20-F': 'Jahresbericht (Ausland)',
  '6-K': 'Meldung (Ausland)',
}

export function SecView({ symbol }: { symbol: string }) {
  const { data, error, loading } = useFn<{ company: string; filings: { form: string; date: string; description: string; url: string }[] } | null>(
    'SEC',
    symbol,
  )
  return (
    <Status loading={loading} error={error}>
      {!data ? (
        <p className="p-3 text-[11px] text-[#6b7686]">Keine SEC-Meldungen – nur für in den USA gelistete Unternehmen.</p>
      ) : (
        <table className="w-full border-collapse text-[11px]">
          <thead className="text-[#8a96a8]">
            <tr>
              <th className="px-2 py-1 text-left font-normal">Datum</th>
              <th className="px-2 text-left font-normal">Formular</th>
              <th className="px-2 text-left font-normal">Inhalt · {data.company}</th>
            </tr>
          </thead>
          <tbody>
            {data.filings.map((f, i) => (
              <tr key={i} className="border-b border-[#151b26] hover:bg-[#121824]">
                <td className="whitespace-nowrap px-2 py-[2px] tabular-nums text-[#8a96a8]">{f.date}</td>
                <td className="whitespace-nowrap px-2 font-bold text-[#ffa028]">{f.form}</td>
                <td className="px-2">
                  <a href={f.url} target="_blank" rel="noreferrer" className="text-[#e6ebf2] hover:text-[#5fb4ff]">
                    {f.description}
                  </a>{' '}
                  {FORM_HINTS[f.form] && <span className="text-[10px] text-[#6b7686]">· {FORM_HINTS[f.form]}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Status>
  )
}

/* ---------- KI: Steckbrief ---------- */

export function KiView({ symbol, onSelect }: { symbol: string; onSelect: (t: string) => void }) {
  const ai = AI_STOCKS.find((a) => a.ticker === symbol)
  if (!ai)
    return (
      <div className="p-3 text-[11px] text-[#8a96a8]">
        <p className="mb-2">Für {symbol} gibt es keinen KI-Steckbrief. Verfügbar für:</p>
        <div className="flex flex-wrap gap-1">
          {AI_STOCKS.map((a) => (
            <button key={a.ticker} onClick={() => onSelect(a.ticker)} className="border border-[#1f2836] px-1.5 text-[#ffa028] hover:border-[#ffa028]">
              {a.ticker}
            </button>
          ))}
        </div>
      </div>
    )
  return (
    <div className="p-2 text-[11px] leading-relaxed">
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="text-[14px] font-bold text-white">{ai.name}</span>
        <span className="border border-[#5fb4ff] px-1 text-[10px] uppercase text-[#5fb4ff]">{ai.layer}</span>
      </div>
      <p className="mt-1 text-[12px] text-[#ffd9a0]">{ai.pitch}</p>
      <H>Geschäftsmodell</H>
      <p className="text-[#c8d0dc]">{ai.model}</p>
      <H>Rolle in der KI</H>
      <p className="text-[#c8d0dc]">{ai.aiRole}</p>
      <H>Umsatzquellen</H>
      <ul className="text-[#c8d0dc]">
        {ai.revenue.map((r) => (
          <li key={r}>
            <span className="text-[#ffa028]">›</span> {r}
          </li>
        ))}
      </ul>
      <H>Risiken</H>
      <p className="text-[#c8d0dc]">{ai.risks}</p>
    </div>
  )
}

/* ---------- FED: Zinserwartungen ---------- */

interface FedData {
  target: { lower: number; upper: number; since: string; asOf: string }
  meetings: {
    date: string
    cut: number
    hold: number
    hike: number
    expected: number
    likely: { lower: number; upper: number; prob: number }
  }[]
}

export function FedView() {
  const { data, error, loading } = useJson<FedData>('/api/terminal/fn?fn=FED')
  const de = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('de-DE')
  const next = data?.meetings[0]
  return (
    <Status loading={loading} error={error}>
      {data && (
        <div className="p-2 text-[11px]">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="text-[#8a96a8]">Leitzins (Zielband)</div>
              <div className="text-[18px] font-bold tabular-nums text-white">
                {fmtNum(data.target.lower)} – {fmtNum(data.target.upper)} %
              </div>
              <div className="text-[10px] text-[#6b7686]">
                Stand {de(data.target.asOf)} · seit {de(data.target.since)}
              </div>
            </div>
            {next && (
              <div>
                <div className="text-[#8a96a8]">Nächste Sitzung {de(next.date)}</div>
                <div className="mt-1 flex h-4 text-[10px] font-bold text-black">
                  {next.cut > 0 && (
                    <div className="flex items-center justify-center bg-[#5fb4ff]" style={{ width: `${next.cut}%` }}>
                      {next.cut} %
                    </div>
                  )}
                  {next.hold > 0 && (
                    <div className="flex items-center justify-center bg-[#8a96a8]" style={{ width: `${next.hold}%` }}>
                      {next.hold} %
                    </div>
                  )}
                  {next.hike > 0 && (
                    <div className="flex items-center justify-center bg-[#ffa028]" style={{ width: `${next.hike}%` }}>
                      {next.hike} %
                    </div>
                  )}
                </div>
                <div className="mt-0.5 flex gap-3 text-[10px] text-[#8a96a8]">
                  <span>
                    <span className="text-[#5fb4ff]">■</span> Senkung {next.cut} %
                  </span>
                  <span>■ Unverändert {next.hold} %</span>
                  <span>
                    <span className="text-[#ffa028]">■</span> Erhöhung {next.hike} %
                  </span>
                </div>
              </div>
            )}
          </div>
          <table className="mt-3 w-full border-collapse tabular-nums">
            <thead className="text-[#8a96a8]">
              <tr>
                <th className="py-1 text-left font-normal">Sitzung</th>
                <th className="text-right font-normal">Senkung</th>
                <th className="text-right font-normal">Unverändert</th>
                <th className="text-right font-normal">Erhöhung</th>
                <th className="hidden text-right font-normal sm:table-cell">Wahrscheinlichstes Band</th>
                <th className="text-right font-normal">Erwartung</th>
              </tr>
            </thead>
            <tbody>
              {data.meetings.map((m) => (
                <tr key={m.date} className="border-b border-[#151b26]">
                  <td className="py-[2px] text-white">{de(m.date)}</td>
                  <td className="text-right text-[#5fb4ff]">{m.cut ? `${m.cut} %` : '–'}</td>
                  <td className="text-right text-[#c8d0dc]">{m.hold ? `${m.hold} %` : '–'}</td>
                  <td className="text-right text-[#ffa028]">{m.hike ? `${m.hike} %` : '–'}</td>
                  <td className="hidden text-right text-[#c8d0dc] sm:table-cell">
                    {fmtNum(m.likely.lower)} – {fmtNum(m.likely.upper)} % <span className="text-[#6b7686]">({m.likely.prob} %)</span>
                  </td>
                  <td className="text-right text-white">{fmtNum(m.expected)} %</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[10px] text-[#6b7686]">
            Modell aus 30-Day-Fed-Funds-Futures (CBOT) nach dem FedWatch-Prinzip, vereinfacht. Zielband: FRED.
          </p>
        </div>
      )}
    </Status>
  )
}

/* ---------- PAT: Muster, Unterstützungen und Wahrscheinlichkeit ---------- */

const pct0 = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${Math.round(v * 100)} %`)
const pts = (v: number) =>
  `${v >= 0 ? '+' : '−'}${Math.abs(v * 100)
    .toFixed(1)
    .replace('.', ',')} Pkt.`

function edgeColor(up: number | null, base: number) {
  if (up === null) return 'text-[#6b7686]'
  if (up >= base + 0.02) return 'text-[#4af626]'
  if (up <= base - 0.02) return 'text-[#ff433d]'
  return 'text-[#c8d0dc]'
}

function ProbBar({ p, base, hz }: { p: number; base: number; hz: number }) {
  const up = Math.round(p * 100)
  return (
    <div className="flex-1 border border-[#1f2836] bg-[#0e131c] p-2">
      <div className="text-[10px] uppercase tracking-wider text-[#8a96a8]">in {hz} Handelstagen</div>
      <div className="mt-0.5 flex items-baseline justify-between tabular-nums">
        <span className="text-[18px] font-bold text-[#4af626]">▲ {up} %</span>
        <span className="text-[18px] font-bold text-[#ff433d]">{100 - up} % ▼</span>
      </div>
      <div className="mt-1 flex h-1.5 w-full overflow-hidden bg-[#ff433d]/70">
        <div className="h-full bg-[#4af626]" style={{ width: `${up}%` }} />
      </div>
      <div className="mt-1 flex justify-between text-[10px] tabular-nums">
        <span className="text-[#8a96a8]">steigt / fällt</span>
        <span className={edgeColor(p, base)}>
          Basis {pct0(base)} · {pts(p - base)}
        </span>
      </div>
    </div>
  )
}

export function PatView({ symbol, pat }: { symbol: string; pat: PatternData | null | undefined }) {
  const st = pat?.stocks[symbol]
  const { data, error, loading } = useJson<{ bars: Candle[] }>(
    st ? `/api/terminal/chart?symbol=${encodeURIComponent(symbol)}&range=2y` : null,
  )
  const [showStats, setShowStats] = useState(false)

  const candles = useMemo(() => (data?.bars ?? []).slice(-126), [data])

  if (!pat)
    return (
      <p className="p-3 text-[11px] text-[#ff433d]">
        KEINE DATEN · einmal <span className="text-white">python scripts/screener/patterns.py</span> ausführen
      </p>
    )
  if (!st)
    return (
      <p className="p-3 text-[11px] text-[#8a96a8]">
        Für {symbol} gibt es keine Musterdaten. Ausgewertet werden nur die Aktien des Screener-Universums.
      </p>
    )

  const b10 = pat.base.up10
  const b20 = pat.base.up20
  const sigs = st.signals
    .map((s) => ({ ...s, stats: pat.signals[s.key] }))
    .filter((s) => s.stats)
    .sort((a, b) => a.daysAgo - b.daysAgo)
  // Nummerierung vom Kurs nach außen: W1 = nächster Widerstand, S1 = nächste Unterstützung
  const res = st.levels.filter((l) => l.kind === 'resistance').sort((a, b) => a.price - b.price)
  const sup = st.levels.filter((l) => l.kind === 'support').sort((a, b) => b.price - a.price)
  const named = [
    ...res.map((l, i) => ({ ...l, tag: `W${i + 1}` })).reverse(),
    ...sup.map((l, i) => ({ ...l, tag: `S${i + 1}` })),
  ]
  const levels = named.map((l) => ({
    y: l.price,
    label: l.tag,
    color: l.kind === 'support' ? C.green : C.red,
  }))
  const years = Math.round((Date.parse(pat.to) - Date.parse(pat.from)) / (365.25 * 864e5))
  const all = Object.entries(pat.signals).sort((a, b) => (b[1].up20 ?? 0) - (a[1].up20 ?? 0))
  const cal = pat.validation.h20

  return (
    <div className="space-y-2 p-2 text-[11px]">
      <div className="flex gap-2">
        <ProbBar p={st.p10} base={b10} hz={10} />
        <ProbBar p={st.p20} base={b20} hz={20} />
      </div>

      <div className="h-[200px] border border-[#1f2836]">
        <Status loading={loading} error={error}>
          <CandleChart
            candles={candles}
            levels={levels}
            timeFormat={(t) =>
              new Date(t * 1000).toLocaleDateString('de-DE', {
                day: '2-digit',
                month: '2-digit',
              })
            }
          />
        </Status>
      </div>

      <div>
        <H>Erkannte Muster (letzte {pat.recentDays} Handelstage)</H>
        {sigs.length === 0 ? (
          <p className="text-[#6b7686]">Keine Muster – die Wahrscheinlichkeit entspricht der Basisrate.</p>
        ) : (
          <table className="w-full border-collapse tabular-nums">
            <thead className="text-[9px] uppercase text-[#ffa028]">
              <tr>
                <th className="py-0.5 text-left font-normal">Muster</th>
                <th className="text-left font-normal">Lehrbuch</th>
                <th className="text-right font-normal">Wann</th>
                <th className="text-right font-normal" title="So oft lag der Kurs 20 Handelstage später höher">
                  ↑ 20T
                </th>
                <th className="text-right font-normal">ggü. Basis</th>
                <th className="text-right font-normal">Ø 20T</th>
                <th className="text-right font-normal">Fälle</th>
              </tr>
            </thead>
            <tbody>
              {sigs.map((s) => (
                <tr key={s.key} className="border-b border-[#151b26]" title={s.stats.desc}>
                  <td className="py-[2px] text-white">
                    {s.stats.label} <span className="text-[9px] text-[#6b7686]">{s.stats.group}</span>
                  </td>
                  <td className={s.stats.bias === 'bull' ? 'text-[#4af626]' : 'text-[#ff433d]'}>
                    {s.stats.bias === 'bull' ? '▲ steigend' : '▼ fallend'}
                  </td>
                  <td className="text-right text-[#8a96a8]">{s.daysAgo === 0 ? 'heute' : `vor ${s.daysAgo} T.`}</td>
                  <td className={`text-right ${edgeColor(s.stats.up20, b20)}`}>{pct0(s.stats.up20)}</td>
                  <td className={`text-right ${edgeColor(s.stats.up20, b20)}`}>
                    {s.stats.up20 === null ? '—' : pts(s.stats.up20 - b20)}
                  </td>
                  <td className={`text-right ${signColor(s.stats.avg20)}`}>
                    {s.stats.avg20 === null ? '—' : fmtPct(s.stats.avg20 * 100, 1)}
                  </td>
                  <td className="text-right text-[#8a96a8]">{s.stats.n20.toLocaleString('de-DE')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-1 text-[10px] text-[#6b7686]">
          „Lehrbuch“ ist die übliche Lesart. Die Spalten daneben zeigen, was in den letzten {years} Jahren im Universum
          wirklich passiert ist. Grün/Rot = mindestens 2 Punkte besser/schlechter als die Basisrate.
        </p>
      </div>

      <div>
        <H>Unterstützungen & Widerstände</H>
        {named.map((l) => (
          <KV
            key={`${l.label}-${l.price}`}
            k={
              <span>
                <span className={l.kind === 'support' ? 'text-[#4af626]' : 'text-[#ff433d]'}>{l.tag}</span> {l.label}
              </span>
            }
            v={
              <span>
                {fmtNum(l.price)} <span className={`text-[10px] ${signColor(l.dist)}`}>{fmtPct(l.dist, 1)}</span>
              </span>
            }
          />
        ))}
      </div>

      <div>
        <button
          onClick={() => setShowStats((v) => !v)}
          className="text-[10px] font-bold uppercase tracking-wider text-[#ffa028]"
        >
          {showStats ? '▾' : '▸'} Statistik aller Muster & Methode
        </button>
        {showStats && (
          <div className="mt-1 space-y-2">
            <table className="w-full border-collapse tabular-nums">
              <thead className="text-[9px] uppercase text-[#ffa028]">
                <tr>
                  <th className="py-0.5 text-left font-normal">Muster</th>
                  <th className="text-right font-normal">↑ 10T</th>
                  <th className="text-right font-normal">↑ 20T</th>
                  <th className="text-right font-normal">ggü. Basis</th>
                  <th className="text-right font-normal">Ø 20T</th>
                  <th className="text-right font-normal">Fälle</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-[#1f2836] text-[#ffa028]">
                  <td className="py-[2px]">Basisrate (alle Tage)</td>
                  <td className="text-right">{pct0(b10)}</td>
                  <td className="text-right">{pct0(b20)}</td>
                  <td />
                  <td />
                  <td className="text-right">{pat.observations.toLocaleString('de-DE')}</td>
                </tr>
                {all.map(([k, v]) => (
                  <tr key={k} className="border-b border-[#151b26]" title={v.desc}>
                    <td className="py-[2px] text-white">
                      <span className={v.bias === 'bull' ? 'text-[#4af626]' : 'text-[#ff433d]'}>
                        {v.bias === 'bull' ? '▲' : '▼'}
                      </span>{' '}
                      {v.label}
                    </td>
                    <td className={`text-right ${edgeColor(v.up10, b10)}`}>{pct0(v.up10)}</td>
                    <td className={`text-right ${edgeColor(v.up20, b20)}`}>{pct0(v.up20)}</td>
                    <td className={`text-right ${edgeColor(v.up20, b20)}`}>
                      {v.up20 === null ? '—' : pts(v.up20 - b20)}
                    </td>
                    <td className={`text-right ${signColor(v.avg20)}`}>
                      {v.avg20 === null ? '—' : fmtPct(v.avg20 * 100, 1)}
                    </td>
                    <td className="text-right text-[#8a96a8]">{v.n20.toLocaleString('de-DE')}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div>
              <H>Kontrolle der Wahrscheinlichkeit (20 Tage)</H>
              <p className="mb-1 text-[10px] text-[#8a96a8]">
                Trefferquoten aus der Zeit bis {cal && pat.validation.split}, geprüft an den Tagen danach. Liegt
                „tatsächlich“ nahe an „vorhergesagt“, ist die Zahl brauchbar. Basis danach: {pct0(cal.testBase)}.
              </p>
              <table className="w-full border-collapse tabular-nums">
                <thead className="text-[9px] uppercase text-[#ffa028]">
                  <tr>
                    <th className="py-0.5 text-left font-normal">Vorhersage</th>
                    <th className="text-right font-normal">Fälle</th>
                    <th className="text-right font-normal">vorhergesagt</th>
                    <th className="text-right font-normal">tatsächlich</th>
                  </tr>
                </thead>
                <tbody>
                  {cal.bins
                    .filter((b) => b.n > 0)
                    .map((b) => (
                      <tr key={b.from} className="border-b border-[#151b26]">
                        <td className="py-[2px] text-white">
                          {Math.round(b.from * 100)}–{Math.round(b.to * 100)} %
                        </td>
                        <td className="text-right text-[#8a96a8]">{b.n.toLocaleString('de-DE')}</td>
                        <td className="text-right text-white">{pct0(b.pred)}</td>
                        <td className="text-right text-white">{pct0(b.actual)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            <p className="text-[10px] leading-snug text-[#8a96a8]">
              Methode: {pat.universe} Aktien, Tageskurse {pat.from} bis {pat.to}. Ein Muster zählt nur mit Daten, die am
              jeweiligen Tag bekannt waren. Mehrere Muster werden über ihre Abweichung von der Basisrate kombiniert
              (naive Bayes, zur Basis geschrumpft, bei mehreren Mustern gedämpft). Achtung: Das Universum besteht aus
              heute erfolgreichen Aktien – Käufe nach Kursstürzen sehen deshalb rückblickend besser aus, als sie damals
              waren (Survivorship Bias). Statistik aus der Vergangenheit, keine Prognose, keine Anlageberatung.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
