import React, { useMemo, useState } from 'react'

export interface TimePoint {
  t: number
  v: number
}

export const HeroScrubChart: React.FC<{
  series: TimePoint[]
  isUp: boolean
  onScrub: (pt: TimePoint | null) => void
  height?: number
}> = ({ series, isUp, onScrub, height = 228 }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)

  const geom = useMemo(() => {
    if (!series || series.length < 2) return null
    const width = 760
    const padY = 18
    const vals = series.map((p) => p.v)
    const minV = Math.min(...vals)
    const maxV = Math.max(...vals)
    const span = Math.max(minV * 0.0005, maxV - minV, 0.01)

    const xOf = (i: number) => (i / (series.length - 1)) * width
    const yOf = (v: number) => padY + (1 - (v - minV) / span) * (height - padY * 2)
    const points = series.map((p, i) => `${xOf(i).toFixed(1)},${yOf(p.v).toFixed(1)}`).join(' ')
    const baselineY = yOf(series[0].v)
    return { width, points, baselineY, xOf, yOf }
  }, [series, height])

  if (!geom) {
    return <div style={{ height }} />
  }

  const color = isUp ? 'var(--green)' : 'var(--red)'

  return (
    <div style={{ position: 'relative', width: '100%', userSelect: 'none' }}>
      <svg
        viewBox={`0 0 ${geom.width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible', cursor: 'crosshair' }}
        onMouseLeave={() => {
          setHoverIdx(null)
          onScrub(null)
        }}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          const rel = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
          const idx = Math.round(rel * (series.length - 1))
          setHoverIdx(idx)
          onScrub(series[idx])
        }}
      >
        <line
          x1={0}
          x2={geom.width}
          y1={geom.baselineY}
          y2={geom.baselineY}
          stroke="var(--border)"
          strokeDasharray="3 5"
          strokeWidth="1.2"
        />
        <polyline
          fill="none"
          stroke={color}
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={geom.points}
        />
        {hoverIdx !== null && series[hoverIdx] && (
          <>
            <line
              x1={geom.xOf(hoverIdx)}
              x2={geom.xOf(hoverIdx)}
              y1={4}
              y2={height - 4}
              stroke="var(--muted)"
              strokeWidth="1"
            />
            <circle
              cx={geom.xOf(hoverIdx)}
              cy={geom.yOf(series[hoverIdx].v)}
              r="5"
              fill={color}
              stroke="var(--bg)"
              strokeWidth="2"
            />
          </>
        )}
      </svg>
    </div>
  )
}

export const MiniSparkline: React.FC<{
  seed: string
  changePct: number
  width?: number
  height?: number
}> = ({ seed, changePct, width = 96, height = 28 }) => {
  const pts = useMemo(() => {
    let h = 2166136261
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i)
      h = Math.imul(h, 16777619)
    }
    const n = 18
    const vals: number[] = [0]
    for (let i = 1; i < n; i++) {
      h ^= h << 13
      h ^= h >>> 17
      h ^= h << 5
      const step = ((h & 0xffff) / 65535 - 0.5) * 0.9
      const drift = (changePct >= 0 ? 0.16 : -0.16) * (1 + Math.min(2, Math.abs(changePct) * 0.2))
      vals.push(vals[i - 1] + step + drift)
    }
    const min = Math.min(...vals)
    const max = Math.max(...vals)
    const span = Math.max(0.2, max - min)
    return vals
      .map((v, i) => `${((i / (n - 1)) * 92 + 2).toFixed(1)},${(26 - ((v - min) / span) * 22).toFixed(1)}`)
      .join(' ')
  }, [seed, changePct])

  const color = changePct >= 0 ? 'var(--green)' : 'var(--red)'
  return (
    <svg viewBox="0 0 96 28" width={width} height={height} style={{ display: 'block', flexShrink: 0 }}>
      <polyline fill="none" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" points={pts} />
    </svg>
  )
}
