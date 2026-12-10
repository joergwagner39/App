import { NextRequest, NextResponse } from 'next/server'
import { getDailyBars, parseSymbols } from '@/lib/yahoo'

export async function GET(req: NextRequest) {
  const [symbol] = parseSymbols(req.nextUrl.searchParams.get('symbol'), 1)
  if (!symbol) return NextResponse.json({ error: 'symbol fehlt' }, { status: 400 })
  try {
    return NextResponse.json(await getDailyBars(symbol))
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 })
  }
}
