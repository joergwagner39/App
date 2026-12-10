'use client'

import { useEffect, useState } from 'react'
import { fmtNewsTime } from './ui'

interface NewsItem {
  id: string
  title: string
  link: string
  time: number | null
  tickers: string[]
}

/** Laufschrift mit den neuesten Meldungen zu den Screener-Treffern. */
export default function BreakingBar({ symbols }: { symbols: string[] }) {
  const [news, setNews] = useState<NewsItem[]>([])
  const key = symbols.join(',')

  useEffect(() => {
    if (!key) return
    let alive = true
    const load = () =>
      fetch(`/api/terminal/news?symbols=${encodeURIComponent(key)}`)
        .then((r) => r.json())
        .then((b: { news: NewsItem[] }) => alive && setNews(b.news.slice(0, 15)))
        .catch(() => {})
    load()
    const id = setInterval(load, 5 * 60_000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [key])

  const row = news.map((n) => (
    <a key={n.id} href={n.link} target="_blank" rel="noreferrer" className="mr-8 whitespace-nowrap hover:underline">
      <span className="text-[#ffa028]">■ {fmtNewsTime(n.time)}</span>{' '}
      <span className="text-[#5fb4ff]">{n.tickers[0]}</span> <span className="text-white">{n.title}</span>
    </a>
  ))

  return (
    <div className="flex shrink-0 items-center overflow-hidden border-t border-[#1f2836] bg-[#0e131c] text-[11px]">
      <span className="z-10 shrink-0 bg-[#ff433d] px-2 py-0.5 font-bold text-black">BREAKING</span>
      <div className="min-w-0 flex-1 overflow-hidden py-0.5">
        {news.length ? (
          <div className="terminal-tape inline-flex pl-4" style={{ animationDuration: `${news.length * 10}s` }}>
            <div className="inline-flex">{row}</div>
            <div className="inline-flex" aria-hidden>
              {row}
            </div>
          </div>
        ) : (
          <span className="pl-4 text-[#8a8a8a]">Lade Meldungen …</span>
        )}
      </div>
    </div>
  )
}
