'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { AiStock } from '@/lib/aiStocks'
import type { ScreenerData, SignalKey } from '@/lib/screener'
import ScreenerPanel, { SIGNALS, filterStocks, type SortKey } from './ScreenerPanel'
import DetailPanel from './DetailPanel'
import AiPanel from './AiPanel'
import NewsPanel, { type NewsTab } from './NewsPanel'
import TickerTape from './TickerTape'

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

export default function Terminal({ data, ai }: { data: ScreenerData; ai: AiStock }) {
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
    const match =
      data.stocks.find((s) => s.ticker === upper) ??
      data.stocks.find((s) => s.ticker.split('.')[0] === upper) ??
      data.stocks.find((s) => s.name.toUpperCase().startsWith(upper))
    const ticker = match?.ticker ?? upper
    setSelected(ticker)
    setMessage(match ? `${match.ticker} ${match.name}` : `${ticker} – nicht im Screener, lade Chart & News`)
    setCommand('')
    inputRef.current?.blur()
  }

  // Tastatur wie im Terminal: Buchstaben tippen in die Kommandozeile,
  // Pfeile wählen Zeilen, 1–6 schalten Signal-Filter
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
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
  const newsTabs: NewsTab[] = [
    { key: 'sel', label: selected, symbols: [selected] },
    { key: 'hits', label: `Treffer (${Math.min(hits.length, 25)})`, symbols: hits.slice(0, 25).map((s) => s.ticker) },
    { key: 'ai', label: `KI: ${ai.ticker}`, symbols: [ai.ticker] },
  ]

  const stand = new Date(data.generatedAt).toLocaleString('de-DE', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Europe/Berlin',
  })

  return (
    <div className="terminal flex min-h-screen flex-col bg-black text-[#d0d0d0] lg:h-screen">
      {/* Kommandozeile */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 bg-[#111] px-2 py-1 text-xs">
        <span className="bg-[#ffa028] px-1.5 font-bold text-black">SCRN</span>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            run(command)
          }}
          className="flex min-w-[220px] flex-1 items-center gap-1"
        >
          <span className="text-[#ffa028]">&gt;</span>
          <input
            ref={inputRef}
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="Ticker oder Name tippen, Enter = <GO>"
            spellCheck={false}
            className="terminal-caret min-w-0 flex-1 bg-transparent uppercase text-[#ffa028] outline-none placeholder:normal-case placeholder:text-[#555]"
          />
          <button type="submit" className="border border-[#ffa028] px-1.5 text-[#ffa028] hover:bg-[#ffa028] hover:text-black">
            &lt;GO&gt;
          </button>
        </form>
        {message && <span className="hidden truncate text-[#5fb4ff] md:inline">{message}</span>}
        <span className="ml-auto flex gap-3">
          <Clock zone="America/New_York" label="NY" />
          <Clock zone="Europe/Berlin" label="FFM" />
          <span className="whitespace-nowrap">
            <span className="text-[#8a8a8a]">DATEN </span>
            <span className="text-white">{stand}</span>
          </span>
        </span>
      </div>

      <TickerTape />

      <div className="grid flex-1 grid-cols-[minmax(0,1fr)] gap-px bg-[#2a2a2a] p-px lg:min-h-0 lg:grid-cols-12 lg:grid-rows-[minmax(0,1.25fr)_minmax(0,0.8fr)_minmax(0,0.95fr)]">
        <div className="h-[60vh] lg:col-span-7 lg:row-span-2 lg:h-auto lg:min-h-0">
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
        </div>
        <div className="lg:col-span-5 lg:min-h-0">
          <DetailPanel ticker={selected} stock={bySymbol.get(selected) ?? null} />
        </div>
        <div className="h-[45vh] lg:col-span-5 lg:h-auto lg:min-h-0">
          <AiPanel stock={ai} quote={bySymbol.get(ai.ticker) ?? null} onSelect={setSelected} />
        </div>
        <div className="h-[60vh] lg:col-span-12 lg:h-auto lg:min-h-0">
          <NewsPanel tabs={newsTabs} known={known} onSelect={setSelected} />
        </div>
      </div>

      <footer className="flex shrink-0 flex-wrap gap-x-4 bg-[#111] px-2 py-0.5 text-[10px] text-[#8a8a8a]">
        <span>
          <span className="text-[#ffa028]">↑↓</span> Aktie wählen
        </span>
        <span>
          <span className="text-[#ffa028]">1–6</span> Signal-Filter
        </span>
        <span>
          <span className="text-[#ffa028]">A–Z</span> Ticker suchen
        </span>
        <span className="ml-auto">Kurse & News: Yahoo Finance, verzögert · Keine Anlageberatung</span>
      </footer>
    </div>
  )
}
