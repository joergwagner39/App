/**
 * Zinserwartungen für die Fed, abgeleitet aus 30-Day-Fed-Funds-Futures
 * (CBOT, Kürzel ZQ) nach dem Verfahren von CME FedWatch, vereinfacht:
 * Jeder Monatskontrakt bepreist den Durchschnittszins des Monats
 * (100 − Preis). Für einen Sitzungsmonat wird daraus der Zins nach der
 * Sitzung zurückgerechnet. Aktuelles Zielband: FRED (DFEDTARL/DFEDTARU).
 */

/** Zinsentscheide (zweiter Sitzungstag). */
export const FOMC_DECISIONS = [
  '2026-01-28',
  '2026-03-18',
  '2026-04-29',
  '2026-06-17',
  '2026-07-29',
  '2026-09-16',
  '2026-10-28',
  '2026-12-09',
  '2027-01-27',
  '2027-03-17',
  '2027-04-28',
  '2027-06-09',
  '2027-07-28',
  '2027-09-15',
  '2027-10-27',
  '2027-12-08',
]

const MONTH_CODES = 'FGHJKMNQUVXZ'
const UA = 'Mozilla/5.0 (compatible; pullback-screener/1.0)'

async function futuresRate(year: number, month: number): Promise<number | null> {
  const symbol = `ZQ${MONTH_CODES[month]}${String(year).slice(2)}.CBT`
  const res = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?range=1d&interval=1d`, {
    headers: { 'User-Agent': UA },
    next: { revalidate: 900 },
  })
  if (!res.ok) return null
  const price = (await res.json()).chart?.result?.[0]?.meta?.regularMarketPrice
  return typeof price === 'number' ? 100 - price : null
}

async function targetRange(): Promise<{ lower: number; upper: number; since: string; asOf: string }> {
  const res = await fetch('https://fred.stlouisfed.org/graph/fredgraph.csv?id=DFEDTARL,DFEDTARU', {
    headers: { 'User-Agent': UA },
    next: { revalidate: 3600 },
  })
  if (!res.ok) throw new Error(`FRED ${res.status}`)
  const rows = (await res.text())
    .trim()
    .split('\n')
    .slice(1)
    .map((l) => l.split(','))
    .filter((r) => r[1] !== '.' && r[2] !== '.')
  const [asOf, lower, upper] = rows[rows.length - 1]
  let since = asOf
  for (let i = rows.length - 1; i >= 0 && rows[i][1] === lower; i--) since = rows[i][0]
  return { lower: Number(lower), upper: Number(upper), since, asOf }
}

export interface Meeting {
  date: string
  /** Wahrscheinlichkeiten für die Entscheidung in dieser Sitzung, in % */
  cut: number
  hold: number
  hike: number
  /** vom Markt erwarteter Zins (Mitte des Bandes) nach der Sitzung */
  expected: number
  /** wahrscheinlichstes Zielband nach der Sitzung und seine Wahrscheinlichkeit */
  likely: { lower: number; upper: number; prob: number }
}

export async function getFedExpectations() {
  const target = await targetRange()
  const today = new Date().toISOString().slice(0, 10)
  // ab dem Datenstand von FRED: eine gerade gefallene Entscheidung ist dort oft noch nicht drin
  const upcoming = FOMC_DECISIONS.filter((d) => d >= target.asOf).slice(0, 9)

  // benötigte Monatskontrakte: alle Monate von jetzt bis nach der letzten Sitzung
  const months: { y: number; m: number }[] = []
  const start = new Date(`${upcoming[0] ?? today}T00:00:00Z`)
  const end = new Date(`${upcoming[upcoming.length - 1] ?? today}T00:00:00Z`)
  for (let d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1)); d <= end || months.length < 2; ) {
    months.push({ y: d.getUTCFullYear(), m: d.getUTCMonth() })
    d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))
    if (d > end && months.length >= 2) {
      months.push({ y: d.getUTCFullYear(), m: d.getUTCMonth() })
      break
    }
  }
  const rates = await Promise.all(months.map((x) => futuresRate(x.y, x.m)))
  const rateOf = (y: number, m: number) => rates[months.findIndex((x) => x.y === y && x.m === m)] ?? null

  const step = 0.25
  // der effektive Fed-Funds-Satz liegt typischerweise rund 8 Basispunkte über der Untergrenze
  const anchor = target.lower + 0.08
  let pre = anchor
  const meetings: Meeting[] = []
  for (const date of upcoming) {
    const [y, mo, d] = date.split('-').map(Number)
    const m = mo - 1
    const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
    const nextHasMeeting = upcoming.some((x) => {
      const [ny, nm] = x.split('-').map(Number)
      const next = new Date(Date.UTC(y, m + 1, 1))
      return ny === next.getUTCFullYear() && nm - 1 === next.getUTCMonth()
    })
    const next = new Date(Date.UTC(y, m + 1, 1))
    const avg = rateOf(y, m)
    let post: number | null = null
    if (!nextHasMeeting) post = rateOf(next.getUTCFullYear(), next.getUTCMonth())
    if (post === null && avg !== null) {
      const w = d / days
      post = w < 0.95 ? (avg - pre * w) / (1 - w) : avg
    }
    if (post === null) break

    const delta = post - pre
    const moveProb = Math.min(Math.abs(delta) / step, 1) * 100
    const cut = delta < 0 ? moveProb : 0
    const hike = delta > 0 ? moveProb : 0

    // wahrscheinlichstes Band, ausgehend vom heutigen Band
    const offset = (post - anchor) / step
    const low = Math.floor(offset)
    const frac = offset - low
    const steps = frac > 0.5 ? low + 1 : low
    const prob = (frac > 0.5 ? frac : 1 - frac) * 100

    meetings.push({
      date,
      cut: Math.round(cut),
      hike: Math.round(hike),
      hold: Math.round(100 - cut - hike),
      expected: post,
      likely: { lower: target.lower + steps * step, upper: target.upper + steps * step, prob: Math.round(prob) },
    })
    pre = post
  }

  return { target, meetings }
}
