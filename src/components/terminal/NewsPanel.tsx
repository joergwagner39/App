'use client'

import { useEffect, useState } from 'react'
import { Panel, fmtNewsTime } from './ui'

interface NewsItem {
  id: string
  title: string
  publisher: string | null
  link: string
  time: number | null
  tickers: string[]
}

export interface NewsTab {
  key: string
  label: string
  symbols: string[]
}

export default function NewsPanel({
  tabs,
  known,
  onSelect,
}: {
  tabs: NewsTab[]
  /** Ticker im Screener-Universum: dort führt ein Klick zur Aktie */
  known: Set<string>
  onSelect: (t: string) => void
}) {
  const [tab, setTab] = useState(tabs[0]?.key)
  const current = tabs.find((t) => t.key === tab) ?? tabs[0]
  const query = current?.symbols.join(',') ?? ''

  const [news, setNews] = useState<NewsItem[] | null>(null)
  const [source, setSource] = useState('')

  useEffect(() => {
    if (!query) return
    let alive = true
    setNews(null)
    const load = () =>
      fetch(`/api/terminal/news?symbols=${encodeURIComponent(query)}`)
        .then((r) => r.json())
        .then((b: { news: NewsItem[]; source: string }) => {
          if (!alive) return
          setNews(b.news)
          setSource(b.source)
        })
        .catch(() => alive && setNews([]))
    load()
    const id = setInterval(load, 5 * 60_000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [query])

  return (
    <Panel
      title="N · News"
      right={
        <span className="flex flex-wrap gap-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-1.5 ${t.key === current?.key ? 'bg-[#ffa028] text-black' : 'hover:bg-white/10'}`}
            >
              {t.label}
            </button>
          ))}
        </span>
      }
      className="h-full"
      bodyClassName="overflow-auto"
    >
      {news === null ? (
        <p className="px-2 py-3 text-xs text-[#8a8a8a]">LADE NEWS …</p>
      ) : news.length === 0 ? (
        <p className="px-2 py-3 text-xs text-[#8a8a8a]">KEINE MELDUNGEN</p>
      ) : (
        <ol className="text-[12px]">
          {news.map((n, i) => (
            <li key={n.id} className="flex items-baseline gap-2 border-b border-[#151b26] px-2 py-[3px] hover:bg-[#121824]">
              <span className="w-6 shrink-0 text-right text-[#8a8a8a]">{i + 1})</span>
              <a href={n.link} target="_blank" rel="noreferrer" className="min-w-0 flex-1 text-white hover:text-[#5fb4ff]">
                {n.title}
              </a>
              <span className="hidden shrink-0 gap-1 sm:flex">
                {n.tickers.slice(0, 3).map((t) =>
                  known.has(t) ? (
                    <button key={t} onClick={() => onSelect(t)} className="text-[#ffa028] hover:underline">
                      {t}
                    </button>
                  ) : (
                    <span key={t} className="text-[#8a6a3a]">
                      {t}
                    </span>
                  ),
                )}
              </span>
              <span className="hidden w-32 shrink-0 truncate text-right text-[#5fb4ff] md:block">{n.publisher}</span>
              <span className="w-12 shrink-0 text-right tabular-nums text-[#ffa028]">{fmtNewsTime(n.time)}</span>
            </li>
          ))}
        </ol>
      )}
      {source && source !== 'live' && news?.length ? (
        <p className="px-2 py-1 text-[10px] text-[#8a8a8a]">Quelle teils aus dem letzten Screener-Lauf ({source}).</p>
      ) : null}
    </Panel>
  )
}
