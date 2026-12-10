import { NextRequest, NextResponse } from 'next/server'
import { getNews, getStoredNews, parseSymbols, type NewsItem } from '@/lib/yahoo'

/** Schlagzeilen zu mehreren Tickern, neueste zuerst, ohne Duplikate. */
export async function GET(req: NextRequest) {
  const symbols = parseSymbols(req.nextUrl.searchParams.get('symbols'), 25)
  const settled = await Promise.allSettled(symbols.map((s) => getNews(s)))

  let stored: Record<string, NewsItem[]> | null = null
  const items: NewsItem[] = []
  let live = 0
  for (let i = 0; i < settled.length; i++) {
    const r = settled[i]
    if (r.status === 'fulfilled' && r.value.length) {
      live++
      items.push(...r.value)
    } else {
      stored ??= await getStoredNews()
      items.push(...(stored[symbols[i]] ?? []))
    }
  }

  const seen = new Set<string>()
  const news = items
    .filter((n) => !seen.has(n.id) && seen.add(n.id))
    .sort((a, b) => (b.time ?? 0) - (a.time ?? 0))
    .slice(0, 60)
  return NextResponse.json({ news, source: live === symbols.length ? 'live' : live ? 'gemischt' : 'gespeichert' })
}
