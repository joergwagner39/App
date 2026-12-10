import { promises as fs } from 'fs'
import path from 'path'

/**
 * Live-Daten von Yahoo Finance für das Terminal (ohne API-Key). Antworten
 * werden 5 Minuten gecacht; fällt Yahoo aus, greifen die Routen auf die
 * täglich vom Screener geschriebenen Dateien in data/screener/ zurück.
 */

const UA = 'Mozilla/5.0 (compatible; pullback-screener/1.0)'
const BASE = 'https://query1.finance.yahoo.com'

async function yahoo<T>(url: string, revalidate = 300): Promise<T> {
  const res = await fetch(`${BASE}${url}`, { headers: { 'User-Agent': UA }, next: { revalidate } })
  if (!res.ok) throw new Error(`Yahoo ${res.status}`)
  return res.json() as Promise<T>
}

interface ChartResult {
  meta: { symbol: string; currency?: string; regularMarketPrice?: number; chartPreviousClose?: number; shortName?: string }
  timestamp?: number[]
  indicators: { quote: { close: (number | null)[]; volume?: (number | null)[] }[] }
}

async function chart(symbol: string, range: string, interval: string) {
  const body = await yahoo<{ chart: { result: ChartResult[] | null } }>(
    `/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}`,
  )
  const result = body.chart.result?.[0]
  if (!result) throw new Error(`Keine Daten für ${symbol}`)
  return result
}

export interface Quote {
  symbol: string
  price: number
  change: number
  changePct: number
  currency: string | null
  /** Intraday-Verlauf (15-Minuten-Schlusskurse) für Sparklines */
  spark: number[]
}

export async function getQuote(symbol: string): Promise<Quote> {
  const r = await chart(symbol, '1d', '15m')
  const { meta } = r
  const price = meta.regularMarketPrice ?? 0
  const prev = meta.chartPreviousClose ?? price
  return {
    symbol,
    price,
    change: price - prev,
    changePct: prev ? (price / prev - 1) * 100 : 0,
    currency: meta.currency ?? null,
    spark: r.indicators.quote[0].close.filter((c): c is number => c !== null),
  }
}

export interface Bar {
  /** Unix-Sekunden */
  t: number
  c: number
  v: number
}

/** Kerzen-Intervall je Zeitraum: intraday fein, sonst Tageskerzen. */
const INTERVALS = { '1d': '5m', '5d': '30m', '2y': '1d' } as const
export type BarRange = keyof typeof INTERVALS

export async function getBars(
  symbol: string,
  range: BarRange = '2y',
): Promise<{ bars: Bar[]; currency: string | null; previousClose: number | null }> {
  const r = await chart(symbol, range, INTERVALS[range])
  const { close, volume } = r.indicators.quote[0]
  const bars = (r.timestamp ?? []).flatMap((t, i) =>
    close[i] === null ? [] : [{ t, c: close[i] as number, v: volume?.[i] ?? 0 }],
  )
  return { bars, currency: r.meta.currency ?? null, previousClose: r.meta.chartPreviousClose ?? null }
}

export interface NewsItem {
  id: string
  title: string
  publisher: string | null
  link: string
  /** Unix-Sekunden */
  time: number | null
  tickers: string[]
}

interface YahooNews {
  uuid: string
  title: string
  publisher?: string
  link: string
  providerPublishTime?: number
  relatedTickers?: string[]
}

export async function getNews(symbol: string, count = 8): Promise<NewsItem[]> {
  const body = await yahoo<{ news?: YahooNews[] }>(
    `/v1/finance/search?q=${encodeURIComponent(symbol)}&quotesCount=0&newsCount=${count}`,
    600,
  )
  return (body.news ?? []).map((n) => ({
    id: n.uuid,
    title: n.title,
    publisher: n.publisher ?? null,
    link: n.link,
    time: n.providerPublishTime ?? null,
    tickers: n.relatedTickers?.length ? n.relatedTickers : [symbol],
  }))
}

/** News aus dem letzten Screener-Lauf (data/screener/news.json). */
export async function getStoredNews(): Promise<Record<string, NewsItem[]>> {
  try {
    const file = path.join(process.cwd(), 'data', 'screener', 'news.json')
    return JSON.parse(await fs.readFile(file, 'utf8')).news ?? {}
  } catch {
    return {}
  }
}

/** Kommagetrennte Ticker aus der URL, nur plausible Symbole, höchstens `max`. */
export function parseSymbols(raw: string | null, max: number): string[] {
  return Array.from(
    new Set(
      (raw ?? '')
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter((s) => /^[\^A-Z0-9.=\-]{1,15}$/.test(s)),
    ),
  ).slice(0, max)
}
