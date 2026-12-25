import React, { useState } from 'react'

interface Point {
  t: number
  nav: number
}

export const SyntheticChart: React.FC<{
  series: Point[]
  height?: number
}> = ({ series, height = 195 }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)

  if (!series || series.length < 2) {
    return (
      <div className="muted mono" style={{ height, display: 'flex', alignItems: 'center', fontSize: '0.78rem' }}>
        Reconstructing synthetic index series...
      </div>
    )
  }

  const width = 560
  const padX = 6
  const padY = 18
  const vals = series.map((p) => p.nav)
  const minV = Math.min(99.2, ...vals)
  const maxV = Math.max(100.8, ...vals)
  const span = Math.max(0.4, maxV - minV)

  const xOf = (i: number) => padX + (i / (series.length - 1)) * (width - padX * 2)
  const yOf = (v: number) => padY + (1 - (v - minV) / span) * (height - padY * 2)

  const pts = series.map((p, i) => `${xOf(i).toFixed(1)},${yOf(p.nav).toFixed(1)}`).join(' ')
  const isUp = series[series.length - 1].nav >= 100
  const strokeColor = isUp ? 'var(--pos)' : 'var(--neg)'
  const base100Y = yOf(100)
  const activePoint = hoverIdx !== null ? series[hoverIdx] : null

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      {activePoint && hoverIdx !== null && (
        <div
          className="mono"
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            background: 'var(--paper)',
            border: '1px solid var(--line-strong)',
            padding: '2px 8px',
            fontSize: '0.74rem',
            pointerEvents: 'none',
            zIndex: 3,
          }}
        >
          {new Date(activePoint.t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })} ·{' '}
          <strong className={activePoint.nav >= 100 ? 'pos' : 'neg'}>
            {activePoint.nav.toFixed(2)} ({activePoint.nav >= 100 ? '+' : '−'}
            {Math.abs(activePoint.nav - 100).toFixed(2)}%)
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
        <line
          x1={padX}
          x2={width - padX}
          y1={base100Y}
          y2={base100Y}
          stroke="var(--line-strong)"
          strokeDasharray="3 3"
          strokeWidth="1"
        />
        <text x={padX + 2} y={base100Y - 5} fill="var(--muted)" fontSize="10" fontFamily="ui-monospace, monospace">
          100.00
        </text>
        <polyline fill="none" stroke={strokeColor} strokeWidth="1.85" strokeLinejoin="round" points={pts} />
        {hoverIdx !== null && (
          <>
            <line
              x1={xOf(hoverIdx)}
              x2={xOf(hoverIdx)}
              y1={padY}
              y2={height - padY}
              stroke="var(--line-strong)"
              strokeWidth="1"
            />
            <circle cx={xOf(hoverIdx)} cy={yOf(series[hoverIdx].nav)} r="3.5" fill={strokeColor} />
          </>
        )}
      </svg>
    </div>
  )
}
