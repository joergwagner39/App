/** Märkte für Monitor, Makro-Kacheln und Zinskurve. */
export interface Market {
  symbol: string
  code: string
  name: string
  digits?: number
}

export const INDICES: Market[] = [
  { symbol: '^GSPC', code: 'SPX', name: 'S&P 500' },
  { symbol: '^NDX', code: 'NDX', name: 'Nasdaq 100' },
  { symbol: '^DJI', code: 'INDU', name: 'Dow Jones' },
  { symbol: '^RUT', code: 'RTY', name: 'Russell 2000' },
  { symbol: '^VIX', code: 'VIX', name: 'Volatilität' },
  { symbol: '^GDAXI', code: 'DAX', name: 'DAX' },
  { symbol: '^STOXX50E', code: 'SX5E', name: 'Euro Stoxx 50' },
  { symbol: '^FTSE', code: 'UKX', name: 'FTSE 100' },
  { symbol: '^N225', code: 'NKY', name: 'Nikkei 225' },
  { symbol: '^HSI', code: 'HSI', name: 'Hang Seng' },
  { symbol: '000001.SS', code: 'SHCOMP', name: 'Shanghai' },
  { symbol: '^KS11', code: 'KOSPI', name: 'KOSPI' },
]

export const MACRO: Market[] = [
  { symbol: 'EURUSD=X', code: 'EURUSD', name: 'Euro', digits: 4 },
  { symbol: 'JPY=X', code: 'USDJPY', name: 'Yen' },
  { symbol: 'GBPUSD=X', code: 'GBPUSD', name: 'Pfund', digits: 4 },
  { symbol: 'DX-Y.NYB', code: 'DXY', name: 'Dollar-Index' },
  { symbol: 'CL=F', code: 'WTI', name: 'Öl WTI' },
  { symbol: 'BZ=F', code: 'BRENT', name: 'Öl Brent' },
  { symbol: 'GC=F', code: 'GOLD', name: 'Gold', digits: 1 },
  { symbol: 'HG=F', code: 'COPPER', name: 'Kupfer', digits: 3 },
  { symbol: 'BTC-USD', code: 'BTC', name: 'Bitcoin', digits: 0 },
  { symbol: 'ETH-USD', code: 'ETH', name: 'Ether', digits: 0 },
  { symbol: 'SOL-USD', code: 'SOL', name: 'Solana' },
  { symbol: 'NG=F', code: 'NATGAS', name: 'Erdgas', digits: 3 },
]

/** US-Staatsanleihen; Yahoo liefert die Rendite in Prozent. */
export const RATES: (Market & { years: number })[] = [
  { symbol: '^IRX', code: '3M', name: '13 Wochen', years: 0.25 },
  { symbol: '^FVX', code: '5J', name: '5 Jahre', years: 5 },
  { symbol: '^TNX', code: '10J', name: '10 Jahre', years: 10 },
  { symbol: '^TYX', code: '30J', name: '30 Jahre', years: 30 },
]
