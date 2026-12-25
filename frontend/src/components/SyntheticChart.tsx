import React, { useState } from 'react'

interface Point {
  t: number
  nav: number
}

export const SyntheticChart: React.FC<{
  series: Point[]
  height?: number
}> = ({ series, height = 185 }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)

  if (!series || series.length < 2) {
    return (
      <div style={{ height, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ink-muted)', fontSize: '0.84rem' }}>
        Loading synthetic replay curve...
      </div>
    )
  }

  const width = 560
  const padX = 12
  const padY = 18
  const vals = series.map((p) => p.nav)
  const minV = Math.min(99.2, ...vals)
  const maxV = Math.max(100.8, ...vals)
  const span = Math.max(0.4, maxV - minV)

  const xOf = (i: number) => padX + (i / (series.length - 1)) * (width - padX * 2)
  const yOf = (v: number) => padY + (1 - (v - minV) / span) * (height - padY * 2)

  const pts = series.map((p, i) => `${xOf(i).toFixed(1)},${yOf(p.nav).toFixed(1)}`).join(' ')
  const areaPts = `${xOf(0).toFixed(1)},${height - padY} ${pts} ${xOf(series.length - 1).toFixed(1)},${height - padY}`
  const isUp = series[series.length - 1].nav >= 100
  const strokeColor = isUp ? 'var(--emerald)' : 'var(--rose)'
  const base100Y = yOf(100)

  const activePoint = hoverIdx !== null ? series[hoverIdx] : null

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      {activePoint && hoverIdx !== null && (
        <div
          className="mono"
          style={{
            position: 'absolute',
            top: 4,
            right: 8,
            background: 'var(--bg-card)',
            border: '1px solid var(--border-hairline)',
            borderRadius: 7,
            padding: '4px 9px',
            fontSize: '0.76rem',
            boxShadow: 'var(--shadow-card)',
            pointerEvents: 'none',
            zIndex: 4,
          }}
        >
          {new Date(activePoint.t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })} ·{' '}
          <strong style={{ color: activePoint.nav >= 100 ? 'var(--emerald)' : 'var(--rose)' }}>
            NAV {activePoint.nav.toFixed(2)} ({activePoint.nav >= 100 ? '+' : ''}
            {(activePoint.nav - 100).toFixed(2)}%)
          </strong>
        </div>
      )}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
        onMouseLeave={() => setHoverIdx(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          const rel = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
          setHoverIdx(Math.round(rel * (series.length - 1)))
        }}
      >
        <defs>
          <linearGradient id="comboAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.22" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <line
          x1={padX}
          x2={width - padX}
          y1={base100Y}
          y2={base100Y}
          stroke="var(--border-strong)"
          strokeDasharray="4 4"
          strokeWidth="1"
        />
        <text x={padX + 2} y={base100Y - 5} fill="var(--ink-muted)" fontSize="10">
          Base 100.00
        </text>
        <polygon points={areaPts} fill="url(#comboAreaGrad)" />
        <polyline fill="none" stroke={strokeColor} strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round" points={pts} />
        {hoverIdx !== null && (
          <>
            <line
              x1={xOf(hoverIdx)}
              x2={xOf(hoverIdx)}
              y1={padY}
              y2={height - padY}
              stroke="var(--ink-muted)"
              strokeDasharray="2 2"
              strokeWidth="1"
            />
            <circle cx={xOf(hoverIdx)} cy={yOf(series[hoverIdx].nav)} r="4.5" fill={strokeColor} stroke="var(--bg-card)" strokeWidth="2" />
          </>
        )}
      </svg>
    </div>
  )
}
