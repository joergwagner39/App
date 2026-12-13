import { promises as fs } from 'fs'
import path from 'path'
import type { ScreenerData } from './screener'
import type { PatternData } from './patterns'

const dir = () => path.join(process.cwd(), 'data', 'screener')

/** Ergebnis des letzten Screener-Laufs (data/screener/latest.json). */
export async function loadScreener(): Promise<ScreenerData | null> {
  try {
    return JSON.parse(await fs.readFile(path.join(dir(), 'latest.json'), 'utf8')) as ScreenerData
  } catch {
    return null
  }
}

/** Mustererkennung mit Wahrscheinlichkeiten (data/screener/patterns.json). */
export async function loadPatterns(): Promise<PatternData | null> {
  try {
    return JSON.parse(await fs.readFile(path.join(dir(), 'patterns.json'), 'utf8')) as PatternData
  } catch {
    return null
  }
}
