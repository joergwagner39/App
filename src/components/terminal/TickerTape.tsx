'use client'

import { useEffect, useState } from 'react'
import { fmtNum, fmtPct, signColor } from './ui'

const MARKETS: { symbol: string; label: string; digits?: number }[] = [
  { symbol: '^GSPC', label: 'S&P 500' },
  { symbol: '^NDX', label: 'NASDAQ 100' },
  { symbol: '^DJI', label: 'DOW' },
  { symbol: '^GDAXI', label: 'DAX' },
  { symbol: '^STOXX50E', label: 'STOXX 50' },
  { symbol: '^N225', label: 'NIKKEI' },
  { symbol: '^VIX', label: 'VIX' },
  { symbol: '^TNX', label: 'US 10Y', digits: 3 },
  { symbol: 'EURUSD=X', label: 'EUR/USD', digits: 4 },
  { symbol: 'GC=F', label: 'GOLD' },
  { symbol: 'CL=F', label: 'WTI' },
  { symbol: 'BTC-USD', label: 'BTC', digits: 0 },
]

interface Quote {
  symbol: string
  price: number
  change: number
  changePct: number
}

export default function TickerTape() {
  const [quotes, setQuotes] = useState<Record<string, Quote>>({})

  useEffect(() => {
    let alive = true
    const load = () =>
      fetch(`/api/terminal/quotes?symbols=${MARKETS.map((m) => encodeURIComponent(m.symbol)).join(',')}`)
        .then((r) => r.json())
        .then((b: { quotes: Quote[] }) => {
          if (alive) setQuotes(Object.fromEntries(b.quotes.map((q) => [q.symbol, q])))
        })
        .catch(() => {})
    load()
    const id = setInterval(load, 60_000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [])

  const items = MARKETS.map((m) => {
    const q = quotes[m.symbol]
    return (
      <span key={m.symbol} className="mr-6 inline-flex items-baseline gap-1.5 whitespace-nowrap">
        <span className="text-[#ffa028]">{m.label}</span>
        <span className="text-white">{q ? fmtNum(q.price, m.digits ?? 2) : '…'}</span>
        {q && (
          <span className={signColor(q.change)}>
            {q.change >= 0 ? '▲' : '▼'} {fmtPct(q.changePct, 2)}
          </span>
        )}
      </span>
    )
  })

  return (
    <div className="relative overflow-hidden border-y border-[#2a2a2a] bg-[#0a0a0a] py-1 text-xs">
      <div className="terminal-tape inline-flex">
        <div className="inline-flex">{items}</div>
        <div className="inline-flex" aria-hidden>
          {items}
        </div>
      </div>
    </div>
  )
}
