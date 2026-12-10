import type { ReactNode } from 'react'

/** Farben im Stil eines Bloomberg-Terminals. */
export const C = {
  amber: '#ffa028',
  orange: '#fb8b1e',
  green: '#4af626',
  red: '#ff433d',
  blue: '#5fb4ff',
  cyan: '#2de1e1',
  magenta: '#ff5fd2',
  dim: '#8a8a8a',
  line: '#2a2a2a',
}

export function Panel({
  title,
  right,
  children,
  className = '',
  bodyClassName = '',
}: {
  title: ReactNode
  right?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <section className={`flex min-h-0 flex-col border border-[#2a2a2a] bg-black ${className}`}>
      <header className="flex shrink-0 items-center justify-between gap-2 bg-[#fb8b1e] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-black">
        <span className="truncate">{title}</span>
        {right && <span className="flex shrink-0 items-center gap-2 font-normal normal-case">{right}</span>}
      </header>
      <div className={`min-h-0 flex-1 ${bodyClassName}`}>{children}</div>
    </section>
  )
}

export function fmtNum(v: number | null | undefined, digits = 2) {
  if (v === null || v === undefined || Number.isNaN(v)) return '—'
  return v.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

export function fmtPct(v: number | null | undefined, digits = 1) {
  if (v === null || v === undefined) return '—'
  return `${v > 0 ? '+' : ''}${fmtNum(v, digits)}%`
}

export function signColor(v: number | null | undefined) {
  if (v === null || v === undefined || v === 0) return 'text-[#d0d0d0]'
  return v > 0 ? 'text-[#4af626]' : 'text-[#ff433d]'
}

/** Zeit einer Meldung: heute nur Uhrzeit, sonst Datum. */
export function fmtNewsTime(unix: number | null) {
  if (!unix) return '—'
  const d = new Date(unix * 1000)
  const sameDay = d.toDateString() === new Date().toDateString()
  return sameDay
    ? d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })
}
