/**
 * Offizielle Meldungen (SEC EDGAR) für US-Titel. Die Daten sind öffentlich
 * und ohne Key, die SEC verlangt aber einen User-Agent mit Name und
 * Kontakt-E-Mail, z. B. SEC_USER_AGENT="Max Muster max@example.com".
 */

export class SecNotConfigured extends Error {}

function userAgent() {
  const ua = process.env.SEC_USER_AGENT
  if (!ua) throw new SecNotConfigured('SEC_USER_AGENT fehlt (Name und E-Mail, von der SEC verlangt)')
  return ua
}

interface TickerEntry {
  cik_str: number
  ticker: string
  title: string
}

export interface Filing {
  form: string
  date: string
  description: string
  url: string
}

async function cikFor(ticker: string): Promise<string | null> {
  const res = await fetch('https://www.sec.gov/files/company_tickers.json', {
    headers: { 'User-Agent': userAgent() },
    next: { revalidate: 86400 },
  })
  if (!res.ok) throw new Error(`SEC ${res.status}`)
  const all = Object.values((await res.json()) as Record<string, TickerEntry>)
  const hit = all.find((e) => e.ticker === ticker.toUpperCase())
  return hit ? String(hit.cik_str).padStart(10, '0') : null
}

/** Die letzten Einreichungen (10-K, 10-Q, 8-K, Form 4 …) eines US-Unternehmens. */
export async function getFilings(ticker: string, limit = 40): Promise<{ company: string; filings: Filing[] } | null> {
  const cik = await cikFor(ticker)
  if (!cik) return null
  const res = await fetch(`https://data.sec.gov/submissions/CIK${cik}.json`, {
    headers: { 'User-Agent': userAgent() },
    next: { revalidate: 3600 },
  })
  if (!res.ok) throw new Error(`SEC ${res.status}`)
  const body = await res.json()
  const r = body.filings.recent
  const filings: Filing[] = []
  for (let i = 0; i < r.form.length && filings.length < limit; i++) {
    const accession = (r.accessionNumber[i] as string).replace(/-/g, '')
    filings.push({
      form: r.form[i],
      date: r.filingDate[i],
      description: r.primaryDocDescription[i] || r.form[i],
      url: `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${accession}/${r.primaryDocument[i]}`,
    })
  }
  return { company: body.name, filings }
}
