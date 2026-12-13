/** Ergebnis von scripts/screener/patterns.py (data/screener/patterns.json). */

export type PatternBias = 'bull' | 'bear'

export interface PatternSignalStats {
  label: string
  group: 'Kerze' | 'Chart' | 'Niveau' | 'Momentum' | 'Trend'
  bias: PatternBias
  desc: string
  n10: number
  up10: number | null
  avg10: number | null
  n20: number
  up20: number | null
  avg20: number | null
}

export interface PatternLevel {
  price: number
  label: string
  strength: number
  kind: 'support' | 'resistance'
  dist: number
}

export interface PatternStock {
  asOf: string
  price: number
  signals: { key: string; date: string; daysAgo: number }[]
  levels: PatternLevel[]
  p10: number
  p20: number
}

export interface CalibrationBin {
  from: number
  to: number
  n: number
  pred: number | null
  actual: number | null
}

export interface PatternData {
  generatedAt: string
  horizons: number[]
  recentDays: number
  universe: number
  observations: number
  from: string
  to: string
  tradingDays: number
  base: { up10: number; up20: number }
  signals: Record<string, PatternSignalStats>
  validation: {
    split: string
    h10: { trainBase: number; testBase: number; bins: CalibrationBin[] }
    h20: { trainBase: number; testBase: number; bins: CalibrationBin[] }
  }
  stocks: Record<string, PatternStock>
  errors: { ticker: string; error: string }[]
}
