import { NextRequest, NextResponse } from 'next/server'
import { getBars, parseSymbols, type BarRange } from '@/lib/yahoo'

const RANGES: BarRange[] = ['1d', '5d', '2y', '5y']

export async function GET(req: NextRequest) {
  const [symbol] = parseSymbols(req.nextUrl.searchParams.get('symbol'), 1)
  if (!symbol) return NextResponse.json({ error: 'symbol fehlt' }, { status: 400 })
  const wanted = req.nextUrl.searchParams.get('range') as BarRange
  const range = RANGES.includes(wanted) ? wanted : '2y'
  try {
    return NextResponse.json(await getBars(symbol, range))
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 })
  }
}
