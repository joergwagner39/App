/* eslint-disable @typescript-eslint/no-explicit-any */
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
  indicators: {
    quote: {
      open?: (number | null)[]
      high?: (number | null)[]
      low?: (number | null)[]
      close: (number | null)[]
      volume?: (number | null)[]
    }[]
  }
  events?: { dividends?: Record<string, { amount: number; date: number }> }
}

async function chart(symbol: string, range: string, interval: string, events = '') {
  const body = await yahoo<{ chart: { result: ChartResult[] | null } }>(
    `/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}${events ? `&events=${events}` : ''}`,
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
  o: number
  h: number
  l: number
  c: number
  v: number
}

/** Kerzen-Intervall je Zeitraum: intraday fein, sonst Tages- bzw. Wochenkerzen. */
const INTERVALS = { '1d': '5m', '5d': '30m', '2y': '1d', '5y': '1wk' } as const
export type BarRange = keyof typeof INTERVALS

export async function getBars(
  symbol: string,
  range: BarRange = '2y',
): Promise<{ bars: Bar[]; currency: string | null; previousClose: number | null }> {
  const r = await chart(symbol, range, INTERVALS[range])
  const { open, high, low, close, volume } = r.indicators.quote[0]
  const bars = (r.timestamp ?? []).flatMap((t, i) => {
    const c = close[i]
    if (c === null) return []
    return [{ t, o: open?.[i] ?? c, h: high?.[i] ?? c, l: low?.[i] ?? c, c, v: volume?.[i] ?? 0 }]
  })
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

export async function getDividends(symbol: string) {
  const r = await chart(symbol, '10y', '3mo', 'div')
  return Object.values(r.events?.dividends ?? {}).sort((a, b) => b.date - a.date)
}

/* ---------- quoteSummary & Fundamentaldaten (brauchen Cookie + Crumb) ---------- */

let session: { cookie: string; crumb: string; until: number } | null = null

async function yahooSession() {
  if (session && session.until > Date.now()) return session
  const res = await fetch('https://fc.yahoo.com', { headers: { 'User-Agent': UA }, cache: 'no-store', redirect: 'manual' })
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ')
  const crumbRes = await fetch(`${BASE}/v1/test/getcrumb`, { headers: { 'User-Agent': UA, Cookie: cookie }, cache: 'no-store' })
  const crumb = await crumbRes.text()
  if (!crumbRes.ok || !crumb || crumb.includes('<')) throw new Error('Yahoo-Crumb nicht verfügbar')
  session = { cookie, crumb, until: Date.now() + 30 * 60_000 }
  return session
}

const memo = new Map<string, { until: number; value: unknown }>()

/** Kleiner In-Memory-Cache für Antworten, die nicht über den Next-Fetch-Cache laufen. */
async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = memo.get(key)
  if (hit && hit.until > Date.now()) return hit.value as T
  const value = await load()
  memo.set(key, { until: Date.now() + ttlMs, value })
  if (memo.size > 500) memo.delete(memo.keys().next().value as string)
  return value
}

/** Yahoo quoteSummary mit den gewünschten Modulen (assetProfile, financialData, …). */
export function getSummary(symbol: string, modules: string[]): Promise<Record<string, any>> {
  return cached(`qs:${symbol}:${modules.join(',')}`, 10 * 60_000, async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const { cookie, crumb } = await yahooSession()
      const res = await fetch(
        `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(symbol)}?modules=${modules.join(',')}&crumb=${encodeURIComponent(crumb)}`,
        { headers: { 'User-Agent': UA, Cookie: cookie }, cache: 'no-store' },
      )
      if (res.status === 401 || res.status === 403) {
        session = null
        continue
      }
      if (!res.ok) throw new Error(`Yahoo ${res.status}`)
      const body = await res.json()
      const result = body.quoteSummary?.result?.[0]
      if (!result) throw new Error(`Keine Daten für ${symbol}`)
      return result
    }
    throw new Error('Yahoo verweigert den Zugriff')
  })
}

/** Jahreszahlen (Gewinn- und Verlustrechnung, Bilanz, Cashflow) der letzten Jahre. */
export async function getAnnualFundamentals(symbol: string, types: string[]) {
  const now = Math.floor(Date.now() / 1000)
  const body = await yahoo<{ timeseries: { result: Record<string, any>[] } }>(
    `/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(symbol)}?type=${types
      .map((t) => `annual${t}`)
      .join(',')}&period1=${now - 6 * 365 * 86400}&period2=${now}`,
    6 * 3600,
  )
  const out: Record<string, Record<string, number>> = {}
  for (const series of body.timeseries.result ?? []) {
    const type = series.meta.type[0] as string
    for (const p of series[type] ?? []) {
      if (!p?.reportedValue) continue
      const year = (p.asOfDate as string).slice(0, 4)
      out[year] ??= {}
      out[year][type.replace(/^annual/, '')] = p.reportedValue.raw
    }
  }
  return out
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
