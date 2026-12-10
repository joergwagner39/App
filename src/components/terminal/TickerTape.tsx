'use client'

import { fmtNum, fmtPct, signColor } from './ui'

export interface TapeItem {
  key: string
  label: string
  price: number | null
  changePct: number | null
  digits?: number
}

/** Laufband mit Kursen; hält bei Mouse-over an. */
export default function TickerTape({ items }: { items: TapeItem[] }) {
  const row = items.map((m) => (
    <span key={m.key} className="mr-6 inline-flex items-baseline gap-1.5 whitespace-nowrap">
      <span className="font-bold text-[#ffa028]">{m.label}</span>
      <span className="text-white">{m.price !== null ? fmtNum(m.price, m.digits ?? 2) : '…'}</span>
      {m.changePct !== null && (
        <span className={signColor(m.changePct)}>
          {m.changePct >= 0 ? '▲' : '▼'} {fmtPct(m.changePct, 2)}
        </span>
      )}
    </span>
  ))

  return (
    <div className="relative shrink-0 overflow-hidden border-y border-[#2a2a2a] bg-[#0a0a0a] py-1 text-xs">
      <div className="terminal-tape inline-flex" style={{ animationDuration: `${Math.max(30, items.length * 3)}s` }}>
        <div className="inline-flex">{row}</div>
        <div className="inline-flex" aria-hidden>
          {row}
        </div>
      </div>
    </div>
  )
}
