'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { C, fmtNum } from './ui'

export interface Candle {
  t: number
  o: number
  h: number
  l: number
  c: number
  v: number
}

export interface Overlay {
  name: string
  color: string
  values: (number | null)[]
}

export interface Level {
  y: number
  label: string
  color: string
}

const AXIS = 52
const VOL_SHARE = 0.18

/** Kerzenchart mit Volumen, gleitenden Durchschnitten und Niveau-Linien (reines SVG). */
export default function CandleChart({
  candles,
  overlays = [],
  levels = [],
  timeFormat,
}: {
  candles: Candle[]
  overlays?: Overlay[]
  levels?: Level[]
  timeFormat: (t: number) => string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [hover, setHover] = useState<number | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const { min, max, maxVol, shown } = useMemo(() => {
    let lo = Infinity
    let hi = -Infinity
    for (const c of candles) {
      lo = Math.min(lo, c.l)
      hi = Math.max(hi, c.h)
    }
    for (const o of overlays) for (const v of o.values) if (v !== null) (lo = Math.min(lo, v)), (hi = Math.max(hi, v))
    // Niveaus nur einbeziehen, wenn sie in der Nähe des Kursbereichs liegen
    const span = hi - lo || 1
    const shown = levels.filter((l) => l.y > lo - span * 0.25 && l.y < hi + span * 0.25)
    for (const l of shown) (lo = Math.min(lo, l.y)), (hi = Math.max(hi, l.y))
    const pad = (hi - lo || 1) * 0.04
    return { min: lo - pad, max: hi + pad, maxVol: Math.max(1, ...candles.map((c) => c.v)), shown }
  }, [candles, overlays, levels])

  const { w, h } = size
  const plotW = Math.max(0, w - AXIS)
  const priceH = Math.max(0, h * (1 - VOL_SHARE) - 16)
  const volTop = priceH + 4
  const volH = Math.max(0, h - 16 - volTop)
  const n = candles.length
  const step = n ? plotW / n : 0
  const body = Math.max(1, Math.min(9, step * 0.7))
  const x = (i: number) => i * step + step / 2
  const y = (p: number) => ((max - p) / (max - min || 1)) * priceH

  const ticks = useMemo(() => {
    const count = Math.max(2, Math.floor(priceH / 45))
    const raw = (max - min) / count
    const mag = 10 ** Math.floor(Math.log10(raw || 1))
    const stepP = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
    const out: number[] = []
    for (let p = Math.ceil(min / stepP) * stepP; p <= max; p += stepP) out.push(p)
    return out
  }, [min, max, priceH])

  const timeTicks = useMemo(() => {
    const count = Math.max(2, Math.floor(plotW / 90))
    return Array.from({ length: count }, (_, k) => Math.round((k / count) * (n - 1) + (n - 1) / count / 2)).filter(
      (i) => i >= 0 && i < n,
    )
  }, [plotW, n])

  // Niveau-Beschriftungen: dicht beieinanderliegende auf freie Spalten nach rechts verteilen
  const cols: number[] = []
  const placed = [...shown]
    .sort((p, q) => q.y - p.y)
    .map((l) => {
      const yy = y(l.y)
      let col = cols.findIndex((prev) => yy - prev >= 11)
      if (col < 0) col = cols.length
      cols[col] = yy
      return { ...l, dx: 4 + col * 110 }
    })

  const last = candles[n - 1]
  const hv = hover !== null ? candles[hover] : last
  const digits = (last?.c ?? 0) < 10 ? 3 : 2

  return (
    <div ref={ref} className="relative h-full w-full select-none">
      {hv && (
        <div className="pointer-events-none absolute left-1 top-0 z-10 flex flex-wrap gap-x-2 text-[10px] tabular-nums">
          <span className="text-[#8a8a8a]">{timeFormat(hv.t)}</span>
          <span>
            <span className="text-[#8a8a8a]">O</span> <span className="text-white">{fmtNum(hv.o, digits)}</span>
          </span>
          <span>
            <span className="text-[#8a8a8a]">H</span> <span className="text-white">{fmtNum(hv.h, digits)}</span>
          </span>
          <span>
            <span className="text-[#8a8a8a]">L</span> <span className="text-white">{fmtNum(hv.l, digits)}</span>
          </span>
          <span>
            <span className="text-[#8a8a8a]">C</span>{' '}
            <span className={hv.c >= hv.o ? 'text-[#26c281]' : 'text-[#ff433d]'}>{fmtNum(hv.c, digits)}</span>
          </span>
          <span>
            <span className="text-[#8a8a8a]">Vol</span> <span className="text-white">{(hv.v / 1e6).toFixed(2).replace('.', ',')} Mio.</span>
          </span>
          {overlays.map((o) => {
            const v = o.values[hover ?? n - 1]
            return v !== null && v !== undefined ? (
              <span key={o.name} style={{ color: o.color }}>
                {o.name} {fmtNum(v, digits)}
              </span>
            ) : null
          })}
        </div>
      )}
      {w > 0 && h > 0 && n > 0 && (
        <svg
          width={w}
          height={h}
          onMouseMove={(e) => {
            const bx = e.clientX - e.currentTarget.getBoundingClientRect().left
            const i = Math.floor(bx / (step || 1))
            setHover(i >= 0 && i < n ? i : null)
          }}
          onMouseLeave={() => setHover(null)}
        >
          {ticks.map((p) => (
            <g key={p}>
              <line x1={0} x2={plotW} y1={y(p)} y2={y(p)} stroke="#151b26" />
              <text x={plotW + 4} y={y(p) + 3} fontSize={10} fill="#6b7686">
                {fmtNum(p, p < 10 ? 2 : 0)}
              </text>
            </g>
          ))}
          {timeTicks.map((i) => (
            <g key={i}>
              <line x1={x(i)} x2={x(i)} y1={0} y2={priceH} stroke="#121824" />
              <text x={x(i)} y={h - 3} fontSize={10} fill="#6b7686" textAnchor="middle">
                {timeFormat(candles[i].t)}
              </text>
            </g>
          ))}

          {placed.map((l) => (
            <g key={`${l.label}-${l.y}`}>
              <line x1={0} x2={plotW} y1={y(l.y)} y2={y(l.y)} stroke={l.color} strokeDasharray="4 3" strokeWidth={1} />
              <text x={l.dx} y={y(l.y) - 3} fontSize={10} fill={l.color}>
                {l.label} {fmtNum(l.y, digits)}
              </text>
            </g>
          ))}

          {candles.map((c, i) => {
            const up = c.c >= c.o
            const color = up ? '#26c281' : '#ff433d'
            const top = y(Math.max(c.o, c.c))
            const vh = (c.v / maxVol) * volH
            return (
              <g key={c.t}>
                <rect x={x(i) - body / 2} y={volTop + volH - vh} width={body} height={vh} fill={color} opacity={0.35} />
                <line x1={x(i)} x2={x(i)} y1={y(c.h)} y2={y(c.l)} stroke={color} strokeWidth={1} />
                <rect x={x(i) - body / 2} y={top} width={body} height={Math.max(1, y(Math.min(c.o, c.c)) - top)} fill={color} />
              </g>
            )
          })}

          {overlays.map((o) => (
            <polyline
              key={o.name}
              fill="none"
              stroke={o.color}
              strokeWidth={1.2}
              points={o.values
                .map((v, i) => (v === null ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`))
                .filter(Boolean)
                .join(' ')}
            />
          ))}

          {last && (
            <g>
              <line x1={0} x2={plotW} y1={y(last.c)} y2={y(last.c)} stroke={C.amber} strokeDasharray="1 3" />
              <rect x={plotW} y={y(last.c) - 7} width={AXIS} height={14} fill={last.c >= last.o ? '#26c281' : '#ff433d'} />
              <text x={plotW + 4} y={y(last.c) + 3} fontSize={10} fill="#000" fontWeight="bold">
                {fmtNum(last.c, digits)}
              </text>
            </g>
          )}

          {hover !== null && (
            <line x1={x(hover)} x2={x(hover)} y1={0} y2={h - 14} stroke="#6b7686" strokeDasharray="2 2" />
          )}
        </svg>
      )}
    </div>
  )
}
