'use client'

import { useEffect, useState } from 'react'

export interface LiveQuote {
  symbol: string
  price: number
  change: number
  changePct: number
  currency: string | null
  spark: number[]
}

/** Live-Kurse über /api/terminal/quotes, jede Minute neu geladen. */
export function useQuotes(symbols: string[], everyMs = 60_000) {
  const [quotes, setQuotes] = useState<Record<string, LiveQuote>>({})
  const key = symbols.join(',')

  useEffect(() => {
    if (!key) return
    let alive = true
    const load = () =>
      fetch(`/api/terminal/quotes?symbols=${encodeURIComponent(key)}`)
        .then((r) => r.json())
        .then((b: { quotes: LiveQuote[] }) => {
          if (alive) setQuotes(Object.fromEntries(b.quotes.map((q) => [q.symbol, q])))
        })
        .catch(() => {})
    load()
    const id = setInterval(load, everyMs)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [key, everyMs])

  return quotes
}
