'use client'

import type { ScreenerStock } from '@/lib/screener'
import type { PatternData } from '@/lib/patterns'
import {
  AnrView,
  ChartView,
  CompView,
  DesView,
  DvdView,
  FaView,
  FedView,
  FUNCTIONS,
  GnView,
  HdsView,
  HpView,
  InsView,
  KiView,
  NewsView,
  PatView,
  SecView,
  TaView,
  fnLabel,
  type FnCode,
} from './FnViews'
import { Panel } from './ui'
import { HeatmapGrid } from './MarketPanels'
import type { LiveQuote } from './useQuotes'

export interface Win {
  fn: FnCode
  symbol: string
}

export type Layout = 1 | 2 | 4

const MARKET_NEWS = ['^GSPC', '^IXIC', '^GDAXI', '^STOXX50E']

export const isMarketFn = (fn: FnCode) => !!FUNCTIONS.find((f) => f.code === fn)?.market

function Body({
  win,
  stock,
  hits,
  onSelect,
  stocks,
  quotes,
  onPick,
  pat,
}: {
  win: Win
  stock: ScreenerStock | null
  hits: string[]
  onSelect: (t: string) => void
  stocks: ScreenerStock[]
  quotes: Record<string, LiveQuote>
  onPick: (t: string) => void
  pat: PatternData | null | undefined
}) {
  const s = win.symbol
  switch (win.fn) {
    case 'CHART':
      return <ChartView symbol={s} stock={stock} />
    case 'DES':
      return <DesView symbol={s} />
    case 'NEWS':
      return <NewsView symbols={[s]} onSelect={onSelect} />
    case 'TOP':
      return <NewsView symbols={[...MARKET_NEWS, ...hits.slice(0, 6)]} onSelect={onSelect} />
    case 'FA':
      return <FaView symbol={s} />
    case 'ANR':
      return <AnrView symbol={s} />
    case 'DVD':
      return <DvdView symbol={s} />
    case 'HDS':
      return <HdsView symbol={s} />
    case 'GN':
      return <GnView symbol={s} />
    case 'TA':
      return <TaView stock={stock} />
    case 'PAT':
      return <PatView symbol={s} pat={pat} />
    case 'INS':
      return <InsView symbol={s} />
    case 'HP':
      return <HpView symbol={s} />
    case 'COMP':
      return <CompView symbol={s} />
    case 'SEC':
      return <SecView symbol={s} />
    case 'KI':
      return <KiView symbol={s} onSelect={onSelect} />
    case 'FED':
      return <FedView />
    case 'HEAT':
      return (
        <div className="h-full p-px">
          <HeatmapGrid stocks={stocks} quotes={quotes} selected={s} onSelect={onPick} />
        </div>
      )
  }
}

/** Mehrfenster-Arbeitsplatz: jedes Fenster zeigt eine Funktion für einen Titel. */
export default function Workspace({
  windows,
  layout,
  active,
  onActivate,
  onChange,
  bySymbol,
  hits,
  quotes,
  pat,
}: {
  windows: Win[]
  layout: Layout
  active: number
  onActivate: (i: number) => void
  onChange: (i: number, patch: Partial<Win>) => void
  bySymbol: Map<string, ScreenerStock>
  hits: string[]
  quotes: Record<string, LiveQuote>
  pat?: PatternData | null
}) {
  const stocks = Array.from(bySymbol.values())
  const shown = windows.slice(0, layout)
  const grid =
    layout === 1
      ? 'lg:grid-cols-1 lg:grid-rows-1'
      : layout === 2
        ? 'lg:grid-cols-2 lg:grid-rows-1'
        : 'lg:grid-cols-2 lg:grid-rows-2'

  return (
    <div className={`grid flex-1 grid-cols-[minmax(0,1fr)] gap-px bg-[#1f2836] p-px lg:min-h-0 ${grid}`}>
      {shown.map((w, i) => {
        const market = isMarketFn(w.fn)
        const stock = bySymbol.get(w.symbol) ?? null
        const name = market ? 'Markt' : stock?.name ?? w.symbol
        const select = (t: string) => onChange(i, { symbol: t, ...(isMarketFn(w.fn) ? { fn: 'NEWS' as FnCode } : {}) })
        // Klick in der Heatmap lädt den Titel ins erste andere Titel-Fenster
        const pick = (t: string) => {
          const target = shown.findIndex((x, k) => k !== i && !isMarketFn(x.fn))
          if (target >= 0) onChange(target, { symbol: t })
          else onChange(i, { symbol: t, fn: 'CHART' })
        }
        return (
          <div key={i} className="h-[70vh] lg:h-auto lg:min-h-0">
            <Panel
              active={i === active}
              onActivate={() => onActivate(i)}
              title={
                <span>
                  <span className={i === active ? '' : 'text-white'}>{i + 1}</span> ‹ {w.fn}{' '}
                  <span className="font-normal normal-case">
                    {fnLabel(w.fn)}
                    {!market && ` · ${name}`}
                  </span>
                </span>
              }
              right={!market && <span className="font-bold">{w.symbol}</span>}
              className="h-full"
              bodyClassName="flex flex-col"
            >
              <div className="min-h-0 flex-1 overflow-auto">
                <Body win={w} stock={stock} hits={hits} onSelect={select} stocks={stocks} quotes={quotes} onPick={pick} pat={pat} />
              </div>
              <div className="flex shrink-0 flex-wrap gap-1 border-t border-[#1f2836] bg-[#0e131c] px-1.5 py-1 text-[10px]">
                {FUNCTIONS.map((f) => (
                  <button
                    key={f.code}
                    onClick={() => onChange(i, { fn: f.code })}
                    title={`${f.code} <GO>`}
                    className={`border px-1.5 py-px ${
                      w.fn === f.code
                        ? 'border-[#ffa028] bg-[#ffa028] text-black'
                        : f.market
                          ? 'border-[#1f2836] text-[#5fb4ff] hover:border-[#5fb4ff]'
                          : 'border-[#1f2836] text-[#c8d0dc] hover:border-[#ffa028] hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </Panel>
          </div>
        )
      })}
    </div>
  )
}
