'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { AiStock } from '@/lib/aiStocks'
import { SIGNAL_LABELS, type ScreenerData, type SignalKey } from '@/lib/screener'
import ScreenerPanel, { SIGNALS, filterStocks, type SortKey } from './ScreenerPanel'
import DetailPanel from './DetailPanel'
import AiPanel from './AiPanel'
import NewsPanel, { type NewsTab } from './NewsPanel'
import TickerTape from './TickerTape'
import BreakingBar from './BreakingBar'
import { MacroTiles, MarketMonitor, Movers, SectorHeatmap, YieldCurve } from './MarketPanels'
import { INDICES, MACRO, RATES } from './markets'
import { useQuotes } from './useQuotes'
import { Panel } from './ui'

type View = 'HELP' | 'MON' | 'SCRN' | 'NEWS' | 'HEAT'

/** Funktionstasten wie im Terminal (F5 bleibt „Neu laden“). */
const FKEYS: { key: string; view: View; label: string }[] = [
  { key: 'F1', view: 'HELP', label: 'HILFE' },
  { key: 'F2', view: 'MON', label: 'MONITOR' },
  { key: 'F3', view: 'SCRN', label: 'SCREENER' },
  { key: 'F4', view: 'NEWS', label: 'NEWS' },
  { key: 'F8', view: 'HEAT', label: 'HEATMAP' },
]

const MARKET_SYMBOLS = [...INDICES, ...MACRO, ...RATES].map((m) => m.symbol)

function Clock({ zone, label }: { zone: string; label: string }) {
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => {
    setNow(new Date())
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return (
    <span className="whitespace-nowrap">
      <span className="text-[#8a8a8a]">{label} </span>
      <span className="tabular-nums text-white">
        {now ? now.toLocaleTimeString('de-DE', { timeZone: zone, hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '--:--:--'}
      </span>
    </span>
  )
}

/** Ein Feld im Layout: auf dem Handy feste Höhe, ab lg füllt es die Grid-Zelle. */
function Cell({ className, h = 'h-[55vh]', children }: { className: string; h?: string; children: ReactNode }) {
  return <div className={`${h} lg:h-auto lg:min-h-0 ${className}`}>{children}</div>
}

function Help() {
  const row = (k: string, text: ReactNode) => (
    <div className="flex gap-3 border-b border-[#141414] py-1">
      <span className="w-24 shrink-0 font-bold text-[#ffa028]">{k}</span>
      <span>{text}</span>
    </div>
  )
  return (
    <Panel title="HELP · Bedienung & Signale" className="h-full" bodyClassName="overflow-auto p-3 text-[12px] leading-relaxed">
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="mb-1 text-[#ffa028]">TASTEN</h3>
          {FKEYS.map((f) => row(f.key, `${f.label}-Ansicht`))}
          {row('A–Z', 'Ticker oder Firmenname in die Kommandozeile, Enter = <GO>. Geht auch für Aktien außerhalb des Screeners.')}
          {row('↑ ↓', 'Nächste / vorherige Aktie in der Screener-Liste')}
          {row('1 – 6', 'Signal-Filter an/aus (mehrere = alle müssen zutreffen)')}
          {row('ESC', 'Kommandozeile verlassen')}
        </div>
        <div>
          <h3 className="mb-1 text-[#ffa028]">SIGNALE</h3>
          {row('50T / 200T', 'Kurs liegt nah am 50- bzw. 200-Tage-Durchschnitt (±3 % / ±4 %). Pfeil ↗ = 200er steigt, Trend intakt.')}
          {row('200W', 'Kurs nah am 200-Wochen-Durchschnitt (±6 %) – seltener, oft starker Rücksetzer.')}
          {row('FIB', 'Kurs am 61,8 %-Retracement der letzten Aufwärtswelle (Tief → Hoch der letzten 12 Monate, mind. +15 %).')}
          {row('RSI-T / W', 'RSI(14) auf Tages- bzw. Wochenbasis unter 30 = überverkauft.')}
          <p className="mt-3 text-[#8a8a8a]">
            Universum: kuratierte Qualitäts- und Wachstumsaktien (data/screener/universe.json). Screener-Werte vom letzten
            Tageslauf, Kurse, Charts und News live von Yahoo Finance (verzögert). Keine Anlageberatung.
          </p>
        </div>
      </div>
    </Panel>
  )
}

export default function Terminal({ data, ai }: { data: ScreenerData; ai: AiStock }) {
  const [view, setView] = useState<View>('MON')
  const [active, setActive] = useState<SignalKey[]>([])
  const [style, setStyle] = useState('alle')
  const [onlyHits, setOnlyHits] = useState(true)
  const [sort, setSort] = useState<SortKey>('signals')
  const [asc, setAsc] = useState(true)
  const [command, setCommand] = useState('')
  const [message, setMessage] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const rows = useMemo(() => filterStocks(data, active, style, onlyHits, sort, asc), [data, active, style, onlyHits, sort, asc])
  const bySymbol = useMemo(() => new Map(data.stocks.map((s) => [s.ticker, s])), [data.stocks])
  const known = useMemo(() => new Set(bySymbol.keys()), [bySymbol])
  const [selected, setSelected] = useState(() => rows[0]?.ticker ?? data.stocks[0]?.ticker ?? ai.ticker)

  const marketQuotes = useQuotes(MARKET_SYMBOLS)
  const stockQuotes = useQuotes(useMemo(() => data.stocks.map((s) => s.ticker), [data.stocks]))

  const toggle = (k: SignalKey) => setActive((a) => (a.includes(k) ? a.filter((x) => x !== k) : [...a, k]))
  const onSort = (k: SortKey) => {
    if (sort === k) setAsc(!asc)
    else {
      setSort(k)
      setAsc(true)
    }
  }

  function run(raw: string) {
    const q = raw.trim().replace(/\s*<?GO>?$/i, '').trim()
    if (!q) return
    const upper = q.toUpperCase()
    const fkey = FKEYS.find((f) => f.view === upper || f.key === upper || f.label === upper)
    if (fkey) {
      setView(fkey.view)
    } else {
      const match =
        data.stocks.find((s) => s.ticker === upper) ??
        data.stocks.find((s) => s.ticker.split('.')[0] === upper) ??
        data.stocks.find((s) => s.name.toUpperCase().startsWith(upper))
      const ticker = match?.ticker ?? upper
      setSelected(ticker)
      setMessage(match ? `${match.ticker} ${match.name}` : `${ticker} – nicht im Screener, lade Chart & News`)
      if (view === 'HELP' || view === 'HEAT') setView('MON')
    }
    setCommand('')
    inputRef.current?.blur()
  }

  // Tastatur wie im Terminal: F-Tasten wechseln die Ansicht, Buchstaben tippen
  // in die Kommandozeile, Pfeile wählen Zeilen, 1–6 schalten Signal-Filter
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const fkey = FKEYS.find((f) => f.key === e.key)
      if (fkey) {
        e.preventDefault()
        setView(fkey.view)
        return
      }
      const el = e.target as HTMLElement
      if (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA') {
        if (e.key === 'Escape') (el as HTMLInputElement).blur()
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const i = rows.findIndex((r) => r.ticker === selected)
        const next = rows[Math.max(0, Math.min(rows.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]
        if (next) setSelected(next.ticker)
      } else if (/^[1-6]$/.test(e.key)) {
        toggle(SIGNALS[Number(e.key) - 1])
      } else if (e.key === '/' || /^[a-z]$/i.test(e.key)) {
        inputRef.current?.focus()
        if (e.key === '/') e.preventDefault()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [rows, selected])

  const hits = data.stocks.filter((s) => s.signals.length > 0)
  const hitSymbols = hits.slice(0, 25).map((s) => s.ticker)
  const newsTabs: NewsTab[] = [
    { key: 'sel', label: selected, symbols: [selected] },
    { key: 'hits', label: `Treffer (${hitSymbols.length})`, symbols: hitSymbols },
    { key: 'ai', label: `KI: ${ai.ticker}`, symbols: [ai.ticker] },
  ]

  const tape = data.stocks.map((s) => {
    const q = stockQuotes[s.ticker]
    return {
      key: s.ticker,
      label: s.ticker,
      price: q?.price ?? s.price,
      changePct: q?.changePct ?? s.change1d,
    }
  })

  const stand = new Date(data.generatedAt).toLocaleString('de-DE', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Europe/Berlin',
  })
  const sel = bySymbol.get(selected) ?? null

  const screener = (
    <ScreenerPanel
      data={data}
      rows={rows}
      selected={selected}
      onSelect={setSelected}
      active={active}
      onToggle={toggle}
      style={style}
      onStyle={setStyle}
      onlyHits={onlyHits}
      onOnlyHits={setOnlyHits}
      sort={sort}
      asc={asc}
      onSort={onSort}
    />
  )
  const heatmap = <SectorHeatmap stocks={data.stocks} quotes={stockQuotes} selected={selected} onSelect={setSelected} />
  const grid = 'grid flex-1 grid-cols-[minmax(0,1fr)] gap-px bg-[#2a2a2a] p-px lg:min-h-0 lg:grid-cols-12'

  return (
    <div className="terminal flex min-h-screen flex-col bg-black text-[#d0d0d0] lg:h-screen">
      {/* Titelzeile */}
      <div className="flex shrink-0 items-center gap-3 bg-[#1a1a1a] px-2 py-0.5 text-[10px] text-[#8a8a8a]">
        <span className="flex gap-1" aria-hidden>
          <span className="h-2 w-2 rounded-full bg-[#ff5f57]" />
          <span className="h-2 w-2 rounded-full bg-[#febc2e]" />
          <span className="h-2 w-2 rounded-full bg-[#28c840]" />
        </span>
        <span className="font-bold text-[#ffa028]">SCRN TERMINAL</span>
        <span className="hidden sm:inline">pullback-screener · qualität & wachstum · {data.stocks.length} titel</span>
        <span className="ml-auto flex gap-3">
          <Clock zone="America/New_York" label="NY" />
          <Clock zone="Europe/Berlin" label="FFM" />
          <span className="hidden whitespace-nowrap sm:inline">
            DATEN <span className="text-white">{stand}</span>
          </span>
        </span>
      </div>

      {/* Funktionstasten */}
      <div className="flex shrink-0 flex-wrap gap-px bg-[#111] px-1 py-0.5 text-[11px]">
        {FKEYS.map((f) => (
          <button
            key={f.key}
            onClick={() => setView(f.view)}
            className={`px-2 py-0.5 ${view === f.view ? 'bg-[#ffa028] font-bold text-black' : 'text-[#d0d0d0] hover:bg-[#222]'}`}
          >
            <span className={view === f.view ? '' : 'text-[#ffa028]'}>{f.key}</span> {f.label}
          </button>
        ))}
        <span className="ml-auto hidden items-center gap-2 px-2 text-[#8a8a8a] md:flex">
          {active.length ? `FILTER: ${active.map((k) => SIGNAL_LABELS[k]).join(' + ')}` : `${hits.length} TREFFER`}
        </span>
      </div>

      {/* Kommandozeile */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 bg-black px-2 py-1 text-xs">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            run(command)
          }}
          className="flex min-w-[220px] flex-1 items-center gap-1"
        >
          <span className="bg-[#ffa028] px-1.5 font-bold text-black">{selected}</span>
          <span className="text-[#ffa028]">&gt;</span>
          <input
            ref={inputRef}
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="Ticker, Name oder Ansicht (MON, SCRN, NEWS, HEAT) – Enter = <GO>"
            spellCheck={false}
            className="terminal-caret min-w-0 flex-1 bg-transparent uppercase text-[#ffa028] outline-none placeholder:normal-case placeholder:text-[#555]"
          />
          <button type="submit" className="border border-[#ffa028] px-1.5 text-[#ffa028] hover:bg-[#ffa028] hover:text-black">
            &lt;GO&gt;
          </button>
        </form>
        {message && <span className="hidden truncate text-[#5fb4ff] md:inline">{message}</span>}
      </div>

      <TickerTape items={tape} />

      {view === 'MON' && (
        <div className={`${grid} lg:grid-rows-[minmax(0,1.15fr)_minmax(0,0.85fr)_minmax(0,1fr)]`}>
          <Cell className="lg:col-span-3" h="h-auto">
            <MarketMonitor quotes={marketQuotes} />
          </Cell>
          <Cell className="lg:col-span-6" h="h-auto">
            <DetailPanel ticker={selected} stock={sel} compact />
          </Cell>
          <Cell className="lg:col-span-3" h="h-auto">
            <Movers stocks={data.stocks} quotes={stockQuotes} onSelect={setSelected} />
          </Cell>
          <Cell className="lg:col-span-4">
            <NewsPanel tabs={newsTabs} known={known} onSelect={setSelected} />
          </Cell>
          <Cell className="lg:col-span-4" h="h-auto">
            <MacroTiles quotes={marketQuotes} />
          </Cell>
          <Cell className="lg:col-span-4" h="h-64">
            <YieldCurve quotes={marketQuotes} />
          </Cell>
          <Cell className="lg:col-span-5">{screener}</Cell>
          <Cell className="lg:col-span-3" h="h-[45vh]">
            <AiPanel stock={ai} quote={bySymbol.get(ai.ticker) ?? null} onSelect={setSelected} />
          </Cell>
          <Cell className="lg:col-span-4" h="h-[45vh]">
            {heatmap}
          </Cell>
        </div>
      )}

      {view === 'SCRN' && (
        <div className={`${grid} lg:grid-rows-[minmax(0,1.25fr)_minmax(0,0.8fr)_minmax(0,0.95fr)]`}>
          <Cell className="lg:col-span-7 lg:row-span-2" h="h-[60vh]">
            {screener}
          </Cell>
          <Cell className="lg:col-span-5" h="h-auto">
            <DetailPanel ticker={selected} stock={sel} />
          </Cell>
          <Cell className="lg:col-span-5" h="h-[45vh]">
            <AiPanel stock={ai} quote={bySymbol.get(ai.ticker) ?? null} onSelect={setSelected} />
          </Cell>
          <Cell className="lg:col-span-12" h="h-[60vh]">
            <NewsPanel tabs={newsTabs} known={known} onSelect={setSelected} />
          </Cell>
        </div>
      )}

      {view === 'NEWS' && (
        <div className={`${grid} lg:grid-rows-[minmax(0,1fr)]`}>
          <Cell className="lg:col-span-8" h="h-[75vh]">
            <NewsPanel tabs={newsTabs} known={known} onSelect={setSelected} />
          </Cell>
          <Cell className="lg:col-span-4" h="h-auto">
            <DetailPanel ticker={selected} stock={sel} />
          </Cell>
        </div>
      )}

      {view === 'HEAT' && (
        <div className={`${grid} lg:grid-rows-[minmax(0,1fr)]`}>
          <Cell className="lg:col-span-8" h="h-[75vh]">
            {heatmap}
          </Cell>
          <Cell className="lg:col-span-4" h="h-auto">
            <DetailPanel ticker={selected} stock={sel} />
          </Cell>
        </div>
      )}

      {view === 'HELP' && (
        <div className={`${grid} lg:grid-rows-[minmax(0,1fr)]`}>
          <Cell className="lg:col-span-12" h="h-auto">
            <Help />
          </Cell>
        </div>
      )}

      <BreakingBar symbols={hitSymbols} />
    </div>
  )
}
