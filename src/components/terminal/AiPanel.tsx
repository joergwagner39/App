'use client'

import { useState } from 'react'
import type { AiStock } from '@/lib/aiStocks'
import type { ScreenerStock } from '@/lib/screener'
import { Panel, fmtNum, fmtPct, signColor } from './ui'

const TABS = ['Modell', 'KI-Rolle', 'Umsatz', 'Risiken'] as const

export default function AiPanel({
  stock,
  quote,
  onSelect,
}: {
  stock: AiStock
  quote: ScreenerStock | null
  onSelect: (t: string) => void
}) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Modell')

  return (
    <Panel
      title="KI · Aktie des Tages"
      right={<span>{new Date().toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })}</span>}
      className="h-full"
      bodyClassName="flex flex-col"
    >
      <div className="flex shrink-0 flex-wrap items-baseline gap-x-2 border-b border-[#1f2836] px-2 py-1.5">
        <button onClick={() => onSelect(stock.ticker)} className="text-base font-bold text-[#ffa028] hover:underline" title="Im Terminal laden">
          {stock.ticker} &lt;GO&gt;
        </button>
        <span className="text-sm text-white">{stock.name}</span>
        <span className="border border-[#5fb4ff] px-1 text-[10px] uppercase text-[#5fb4ff]">{stock.layer}</span>
        {quote && (
          <span className="ml-auto text-xs tabular-nums">
            <span className="text-white">{fmtNum(quote.price)}</span>{' '}
            <span className={signColor(quote.change1d)}>{fmtPct(quote.change1d, 2)}</span>{' '}
            <span className="text-[#8a8a8a]">v.Hoch {fmtPct(quote.drawdown)}</span>
          </span>
        )}
      </div>

      <p className="shrink-0 px-2 py-1.5 text-[12px] leading-snug text-[#ffd9a0]">{stock.pitch}</p>

      <div className="flex shrink-0 gap-1 px-2 text-[11px]">
        {TABS.map((t, i) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`border px-1.5 ${tab === t ? 'border-[#ffa028] bg-[#ffa028] text-black' : 'border-[#3a3a3a] text-[#ffa028]'}`}
          >
            {i + 1}) {t}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-2 py-1.5 text-[12px] leading-relaxed text-[#d0d0d0]">
        {tab === 'Modell' && <p>{stock.model}</p>}
        {tab === 'KI-Rolle' && <p>{stock.aiRole}</p>}
        {tab === 'Umsatz' && (
          <ul>
            {stock.revenue.map((r) => (
              <li key={r}>
                <span className="text-[#ffa028]">›</span> {r}
              </li>
            ))}
          </ul>
        )}
        {tab === 'Risiken' && <p>{stock.risks}</p>}
      </div>
    </Panel>
  )
}
