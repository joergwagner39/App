import { NextRequest, NextResponse } from 'next/server'
import { getQuote, parseSymbols } from '@/lib/yahoo'

export async function GET(req: NextRequest) {
  const symbols = parseSymbols(req.nextUrl.searchParams.get('symbols'), 20)
  const settled = await Promise.allSettled(symbols.map(getQuote))
  const quotes = settled.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
  return NextResponse.json({ quotes })
}
