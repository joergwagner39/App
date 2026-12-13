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
import Workspace, { isMarketFn, type Layout, type Win } from './Workspace'
import { FUNCTIONS, type FnCode } from './FnViews'

type View = 'TERM' | 'MON' | 'SCRN' | 'NEWS' | 'HEAT' | 'HELP'

/** Reiter wie im Terminal; F-Tasten springen direkt (F5 bleibt „Neu laden“). */
const TABS: { key: string; view: View; label: string; words: string[] }[] = [
  { key: 'F2', view: 'TERM', label: 'TERMINAL', words: ['TERMINAL', 'TERM'] },
  { key: 'F3', view: 'MON', label: 'ÜBERSICHT', words: ['ÜBERSICHT', 'MON', 'MONITOR'] },
  { key: 'F4', view: 'SCRN', label: 'SCREENER', words: ['SCREENER', 'SCRN'] },
  { key: 'F6', view: 'NEWS', label: 'NACHRICHTEN', words: ['NACHRICHTEN', 'N'] },
  { key: 'F8', view: 'HEAT', label: 'HEATMAP', words: ['HEATMAP'] },
  { key: 'F1', view: 'HELP', label: 'HILFE', words: ['HILFE', 'HELP'] },
]

const WORKSPACE_KEY = 'scrn-workspace-v2'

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
    <div className="flex gap-3 border-b border-[#151b26] py-1">
      <span className="w-24 shrink-0 font-bold text-[#ffa028]">{k}</span>
      <span>{text}</span>
    </div>
  )
  return (
    <Panel title="HELP · Bedienung & Signale" className="h-full" bodyClassName="overflow-auto p-3 text-[12px] leading-relaxed">
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="mb-1 text-[#ffa028]">TASTEN</h3>
          {TABS.map((f) => row(f.key, `${f.label}`))}
          {row('NVDA CHART', 'Titel und Funktion ins aktive Fenster laden. Nur „FA“ wechselt die Funktion, nur „SAP“ den Titel.')}
          {row('Funktionen', FUNCTIONS.map((f) => `${f.code} ${f.label}`).join(' · '))}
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
  const [view, setView] = useState<View>('TERM')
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
  const [selected, setSelectedRaw] = useState(() => rows[0]?.ticker ?? data.stocks[0]?.ticker ?? ai.ticker)

  // Arbeitsplatz mit bis zu vier Fenstern, im Browser gemerkt
  const [layout, setLayout] = useState<Layout>(4)
  const [activeWin, setActiveWin] = useState(0)
  const [windows, setWindows] = useState<Win[]>(() => [
    { fn: 'CHART', symbol: selected },
    { fn: 'FA', symbol: selected },
    { fn: 'HEAT', symbol: selected },
    { fn: 'FED', symbol: selected },
  ])
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(WORKSPACE_KEY) ?? 'null')
      if (saved?.windows?.length === 4) {
        setWindows(saved.windows)
        setLayout(saved.layout ?? 4)
        setActiveWin(Math.min(saved.active ?? 0, (saved.layout ?? 4) - 1))
      }
    } catch {}
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(WORKSPACE_KEY, JSON.stringify({ windows, layout, active: activeWin }))
    } catch {}
  }, [windows, layout, activeWin])

  const patchWin = (i: number, patch: Partial<Win>) => {
    setWindows((ws) => ws.map((w, k) => (k === i ? { ...w, ...patch } : w)))
    if (patch.symbol) setSelectedRaw(patch.symbol)
  }
  /** Titel wählen: überall markieren und ins aktive Fenster laden. */
  const setSelected = (t: string) => {
    setSelectedRaw(t)
    setWindows((ws) =>
      ws.map((w, k) => (k === activeWin ? { symbol: t, fn: isMarketFn(w.fn) ? ('CHART' as FnCode) : w.fn } : w)),
    )
  }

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
    // Befehle wie „NVDA CHART“, „FA“, „SAP“, „FED“ oder „SCREENER“
    const tokens = q.toUpperCase().split(/\s+/)
    const tab = TABS.find((t) => tokens.length === 1 && (t.words.includes(tokens[0]) || t.key === tokens[0]))
    if (tab) {
      setView(tab.view)
    } else {
      const fnToken = tokens.find((t) => FUNCTIONS.some((f) => f.code === t))
      const fn = fnToken as FnCode | undefined
      const rest = tokens.filter((t) => t !== fnToken).join(' ')
      let ticker: string | null = null
      if (rest) {
        const match =
          data.stocks.find((s) => s.ticker === rest) ??
          data.stocks.find((s) => s.ticker.split('.')[0] === rest) ??
          data.stocks.find((s) => s.name.toUpperCase().startsWith(rest))
        ticker = match?.ticker ?? rest.replace(/\s+/g, '')
        setMessage(match ? `${match.ticker} ${match.name}` : `${ticker} – nicht im Screener`)
      }
      const current = windows[activeWin]
      const nextFn: FnCode = fn ?? (isMarketFn(current.fn) && ticker ? 'CHART' : current.fn)
      patchWin(activeWin, { fn: nextFn, ...(ticker ? { symbol: ticker } : {}) })
      if (ticker && view !== 'TERM' && !fn) setSelectedRaw(ticker)
      if (fn || view === 'HELP' || view === 'HEAT') setView('TERM')
    }
    setCommand('')
    inputRef.current?.blur()
  }

  // Tastatur wie im Terminal: F-Tasten wechseln die Ansicht, Buchstaben tippen
  // in die Kommandozeile, Pfeile wählen Zeilen, 1–6 schalten Signal-Filter
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const fkey = TABS.find((f) => f.key === e.key)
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, selected, activeWin])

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
  const grid = 'grid flex-1 grid-cols-[minmax(0,1fr)] gap-px bg-[#1f2836] p-px lg:min-h-0 lg:grid-cols-12'

  return (
    <div className="terminal flex min-h-screen flex-col bg-[#0b0f17] text-[#d0d0d0] lg:h-screen">
      {/* Kopfzeile */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-[#1f2836] bg-[#0e131c] px-2 py-1 text-[10px]">
        <span className="flex items-end gap-px" aria-hidden>
          <span className="h-1.5 w-1 bg-[#ffa028]" />
          <span className="h-2.5 w-1 bg-[#ffa028]" />
          <span className="h-2 w-1 bg-[#ffa028]" />
        </span>
        <span className="font-bold tracking-wider text-[#ffa028]">STOCK ANALYSE</span>
        <span className="border border-[#ffa028]/50 px-1.5 text-[#ffa028]">
          ● VERZÖGERT <span className="text-[#8a96a8]">Daten {stand}</span>
        </span>
        <span className="ml-auto flex gap-3">
          <Clock zone="America/New_York" label="NY" />
          <Clock zone="Europe/Berlin" label="FFM" />
        </span>
      </div>

      {/* Reiter */}
      <div className="flex shrink-0 flex-wrap items-center gap-px border-b border-[#1f2836] bg-[#0b0f17] px-1 text-[11px]">
        {TABS.map((t) => (
          <button
            key={t.view}
            onClick={() => setView(t.view)}
            title={`${t.key}`}
            className={`px-2.5 py-1 tracking-wide ${
              view === t.view ? 'bg-[#ffa028] font-bold text-black' : 'text-[#8a96a8] hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
        <span className="ml-auto hidden px-2 text-[10px] text-[#6b7686] md:inline">
          {active.length ? `FILTER: ${active.map((k) => SIGNAL_LABELS[k]).join(' + ')}` : `${hits.length} SCREENER-TREFFER`}
        </span>
      </div>

      <TickerTape items={tape} />

      {/* Befehlszeile */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-[#1f2836] bg-[#0b0f17] px-2 py-1 text-xs">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            run(command)
          }}
          className="flex min-w-[240px] flex-1 items-center gap-1"
        >
          <span className="font-bold text-[#ffa028]">&gt;</span>
          <input
            ref={inputRef}
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="Befehl oder Titel – z. B. NVDA CHART · SAP FA · FED · HILFE"
            spellCheck={false}
            className="terminal-caret min-w-0 flex-1 bg-transparent uppercase text-[#ffa028] outline-none placeholder:normal-case placeholder:text-[#4a5568]"
          />
          <button type="submit" className="border border-[#ffa028] px-1.5 text-[10px] text-[#ffa028] hover:bg-[#ffa028] hover:text-black">
            &lt;GO&gt;
          </button>
        </form>
        {message && <span className="hidden truncate text-[10px] text-[#5fb4ff] md:inline">{message}</span>}
        {view === 'TERM' && (
          <span className="flex items-center gap-1 text-[10px] text-[#8a96a8]">
            Fenster
            {([1, 2, 4] as Layout[]).map((n) => (
              <button
                key={n}
                onClick={() => {
                  setLayout(n)
                  setActiveWin((a) => Math.min(a, n - 1))
                }}
                className={`px-1.5 ${layout === n ? 'bg-[#ffa028] font-bold text-black' : 'bg-[#121824] text-[#c8d0dc] hover:text-white'}`}
              >
                {n}
              </button>
            ))}
          </span>
        )}
      </div>

      {view === 'TERM' && (
        <Workspace
          windows={windows}
          layout={layout}
          active={activeWin}
          onActivate={(i) => {
            setActiveWin(i)
            if (!isMarketFn(windows[i].fn)) setSelectedRaw(windows[i].symbol)
          }}
          onChange={patchWin}
          bySymbol={bySymbol}
          hits={hitSymbols}
          quotes={stockQuotes}
          pat={data.patterns}
        />
      )}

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
