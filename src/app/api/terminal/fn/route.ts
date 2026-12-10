import { NextRequest, NextResponse } from 'next/server'
import { getAnnualFundamentals, getDividends, getSummary, parseSymbols } from '@/lib/yahoo'
import { getFilings } from '@/lib/sec'
import { getFedExpectations } from '@/lib/fed'
import { loadScreener } from '@/lib/screenerStore'

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Yahoo liefert Zahlen als { raw, fmt } – wir brauchen nur raw. */
const raw = (v: any): number | null => (v && typeof v === 'object' ? v.raw ?? null : typeof v === 'number' ? v : null)
const str = (v: any): string | null => (typeof v === 'string' ? v : v?.fmt ?? null)

const FA_TYPES = [
  'TotalRevenue',
  'OperatingRevenue',
  'GrossProfit',
  'OperatingIncome',
  'NetIncome',
  'OperatingCashFlow',
  'CapitalExpenditure',
  'FreeCashFlow',
  'CashAndCashEquivalents',
  'TotalDebt',
  'StockholdersEquity',
  'TotalAssets',
  'DilutedEPS',
  'BasicEPS',
]

async function des(symbol: string) {
  const s = await getSummary(symbol, ['assetProfile', 'summaryDetail', 'defaultKeyStatistics', 'price', 'financialData'])
  const p = s.assetProfile ?? {}
  return {
    name: s.price?.longName ?? s.price?.shortName ?? symbol,
    currency: s.price?.currency ?? null,
    exchange: s.price?.exchangeName ?? null,
    sector: p.sectorDisp ?? p.sector ?? null,
    industry: p.industryDisp ?? p.industry ?? null,
    country: p.country ?? null,
    city: p.city ?? null,
    website: p.website ?? null,
    employees: p.fullTimeEmployees ?? null,
    summary: p.longBusinessSummary ?? null,
    officers: (p.companyOfficers ?? []).slice(0, 5).map((o: any) => ({ name: o.name, title: o.title })),
    stats: {
      marketCap: raw(s.price?.marketCap),
      trailingPE: raw(s.summaryDetail?.trailingPE),
      forwardPE: raw(s.summaryDetail?.forwardPE),
      pegRatio: raw(s.defaultKeyStatistics?.pegRatio),
      priceToBook: raw(s.defaultKeyStatistics?.priceToBook),
      beta: raw(s.summaryDetail?.beta),
      dividendYield: raw(s.summaryDetail?.dividendYield),
      revenueGrowth: raw(s.financialData?.revenueGrowth),
      grossMargins: raw(s.financialData?.grossMargins),
      operatingMargins: raw(s.financialData?.operatingMargins),
      profitMargins: raw(s.financialData?.profitMargins),
      returnOnEquity: raw(s.financialData?.returnOnEquity),
      debtToEquity: raw(s.financialData?.debtToEquity),
      week52High: raw(s.summaryDetail?.fiftyTwoWeekHigh),
      week52Low: raw(s.summaryDetail?.fiftyTwoWeekLow),
    },
  }
}

async function fa(symbol: string) {
  const [years, s] = await Promise.all([getAnnualFundamentals(symbol, FA_TYPES), getSummary(symbol, ['price']).catch(() => null)])
  // Lücken bei Yahoo: Umsatz teils nur als OperatingRevenue, EPS teils nur unverwässert
  for (const y of Object.values(years)) {
    y.TotalRevenue ??= y.OperatingRevenue
    y.DilutedEPS ??= y.BasicEPS
  }
  return { name: s?.price?.longName ?? symbol, currency: s?.price?.financialCurrency ?? s?.price?.currency ?? null, years }
}

async function anr(symbol: string) {
  const s = await getSummary(symbol, ['financialData', 'recommendationTrend', 'upgradeDowngradeHistory', 'price'])
  const f = s.financialData ?? {}
  return {
    name: s.price?.longName ?? symbol,
    currency: f.financialCurrency ?? s.price?.currency ?? null,
    price: raw(f.currentPrice),
    targetMean: raw(f.targetMeanPrice),
    targetMedian: raw(f.targetMedianPrice),
    targetHigh: raw(f.targetHighPrice),
    targetLow: raw(f.targetLowPrice),
    analysts: raw(f.numberOfAnalystOpinions),
    recommendation: f.recommendationKey ?? null,
    recommendationMean: raw(f.recommendationMean),
    trend: (s.recommendationTrend?.trend ?? []).map((t: any) => ({
      period: t.period,
      strongBuy: t.strongBuy,
      buy: t.buy,
      hold: t.hold,
      sell: t.sell,
      strongSell: t.strongSell,
    })),
    changes: (s.upgradeDowngradeHistory?.history ?? []).slice(0, 15).map((h: any) => ({
      date: h.epochGradeDate,
      firm: h.firm,
      from: h.fromGrade,
      to: h.toGrade,
      action: h.action,
    })),
  }
}

async function dvd(symbol: string) {
  const [s, history] = await Promise.all([getSummary(symbol, ['summaryDetail', 'price']), getDividends(symbol)])
  const d = s.summaryDetail ?? {}
  return {
    name: s.price?.longName ?? symbol,
    currency: s.price?.currency ?? null,
    rate: raw(d.dividendRate),
    yield: raw(d.dividendYield),
    payoutRatio: raw(d.payoutRatio),
    exDate: str(d.exDividendDate),
    fiveYearAvgYield: raw(d.fiveYearAvgDividendYield),
    history,
  }
}

async function hds(symbol: string) {
  const s = await getSummary(symbol, ['majorHoldersBreakdown', 'institutionOwnership', 'fundOwnership', 'price'])
  const m = s.majorHoldersBreakdown ?? {}
  const list = (x: any) =>
    (x?.ownershipList ?? []).slice(0, 10).map((o: any) => ({
      name: o.organization,
      pct: raw(o.pctHeld),
      shares: raw(o.position),
      value: raw(o.value),
      change: raw(o.pctChange),
      date: str(o.reportDate),
    }))
  return {
    name: s.price?.longName ?? symbol,
    insiders: raw(m.insidersPercentHeld),
    institutions: raw(m.institutionsPercentHeld),
    institutionCount: raw(m.institutionsCount),
    institutionsList: list(s.institutionOwnership),
    funds: list(s.fundOwnership),
  }
}

async function ins(symbol: string) {
  const s = await getSummary(symbol, ['insiderTransactions', 'netSharePurchaseActivity', 'price'])
  const n = s.netSharePurchaseActivity ?? {}
  return {
    name: s.price?.longName ?? symbol,
    currency: s.price?.currency ?? null,
    summary: {
      period: n.period ?? null,
      buys: raw(n.buyInfoShares),
      buyCount: raw(n.buyInfoCount),
      sells: raw(n.sellInfoShares),
      sellCount: raw(n.sellInfoCount),
      net: raw(n.netInfoShares),
    },
    transactions: (s.insiderTransactions?.transactions ?? []).slice(0, 40).map((t: any) => ({
      date: str(t.startDate),
      name: t.filerName,
      relation: t.filerRelation,
      text: t.transactionText || '',
      shares: raw(t.shares),
      value: raw(t.value),
    })),
  }
}

/** Gesamtnote A–E aus Qualität, Wachstum, Bewertung, Analysten und Technik. */
async function gn(symbol: string) {
  const [s, screener] = await Promise.all([
    getSummary(symbol, ['financialData', 'defaultKeyStatistics', 'summaryDetail', 'price']),
    loadScreener(),
  ])
  const f = s.financialData ?? {}
  const stock = screener?.stocks.find((x) => x.ticker === symbol) ?? null
  const clamp = (v: number) => Math.max(0, Math.min(100, v))
  const scale = (v: number | null, lo: number, hi: number) => (v === null ? null : clamp(((v - lo) / (hi - lo)) * 100))
  const avg = (xs: (number | null)[]) => {
    const ok = xs.filter((x): x is number => x !== null)
    return ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null
  }

  const price = raw(f.currentPrice)
  const target = raw(f.targetMeanPrice)
  const upside = price && target ? (target / price - 1) * 100 : null
  const fwdPE = raw(s.summaryDetail?.forwardPE) ?? raw(s.defaultKeyStatistics?.forwardPE)
  const growth = raw(f.revenueGrowth)

  const parts = [
    {
      key: 'Qualität',
      score: avg([scale(raw(f.returnOnEquity), 0, 0.4), scale(raw(f.operatingMargins), 0, 0.4), scale(raw(f.grossMargins), 0.2, 0.8)]),
      detail: `ROE ${pct(raw(f.returnOnEquity))} · op. Marge ${pct(raw(f.operatingMargins))} · Bruttomarge ${pct(raw(f.grossMargins))}`,
    },
    {
      key: 'Wachstum',
      score: avg([scale(growth, -0.05, 0.3), scale(raw(f.earningsGrowth), -0.1, 0.4)]),
      detail: `Umsatz ${pct(growth)} · Gewinn ${pct(raw(f.earningsGrowth))} (ggü. Vorjahresquartal)`,
    },
    {
      key: 'Bewertung',
      // günstiger ist besser; Wachstum rechtfertigt ein höheres KGV (PEG-Gedanke)
      score: fwdPE !== null && fwdPE > 0 ? clamp(100 - ((fwdPE / Math.max(1, (growth ?? 0.1) * 100 + 10)) - 0.5) * 60) : null,
      detail: `KGV erw. ${fwdPE?.toFixed(1) ?? '—'} · PEG ${raw(s.defaultKeyStatistics?.pegRatio)?.toFixed(2) ?? '—'}`,
    },
    {
      key: 'Analysten',
      score: avg([scale(upside, -10, 40), raw(f.recommendationMean) !== null ? clamp(((5 - (raw(f.recommendationMean) as number)) / 3) * 100) : null]),
      detail: `Kursziel ${upside !== null ? `${upside > 0 ? '+' : ''}${upside.toFixed(0)} %` : '—'} · ${f.recommendationKey ?? '—'} (${raw(f.numberOfAnalystOpinions) ?? 0} Analysten)`,
    },
    {
      key: 'Technik',
      score: stock
        ? clamp(40 + stock.signals.length * 15 + (stock.sma200dRising ? 15 : -10) + ((stock.rsiD ?? 50) < 40 ? 10 : 0))
        : null,
      detail: stock ? `${stock.signals.length} Rücksetzer-Signale · 200er ${stock.sma200dRising ? 'steigt' : 'fällt'} · RSI ${stock.rsiD?.toFixed(0) ?? '—'}` : 'nicht im Screener',
    },
  ]
  const total = avg(parts.map((p) => p.score))
  const grade = total === null ? '—' : total >= 75 ? 'A' : total >= 62 ? 'B' : total >= 50 ? 'C' : total >= 38 ? 'D' : 'E'
  return { name: s.price?.longName ?? symbol, total, grade, parts }
}

function pct(v: number | null) {
  return v === null ? '—' : `${(v * 100).toFixed(1).replace('.', ',')} %`
}

const HANDLERS: Record<string, (symbol: string) => Promise<unknown>> = {
  DES: des,
  FA: fa,
  ANR: anr,
  DVD: dvd,
  HDS: hds,
  INS: ins,
  GN: gn,
  SEC: (symbol) => getFilings(symbol.split('.')[0]),
  FED: () => getFedExpectations(),
}

/** Daten für ein Terminal-Fenster: /api/terminal/fn?fn=FA&symbol=NVDA */
export async function GET(req: NextRequest) {
  const fn = (req.nextUrl.searchParams.get('fn') ?? '').toUpperCase()
  const [symbol] = parseSymbols(req.nextUrl.searchParams.get('symbol'), 1)
  const handler = HANDLERS[fn]
  if (!handler) return NextResponse.json({ error: `Unbekannte Funktion ${fn}` }, { status: 400 })
  if (!symbol && fn !== 'FED') return NextResponse.json({ error: 'symbol fehlt' }, { status: 400 })
  try {
    return NextResponse.json(await handler(symbol))
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 })
  }
}
