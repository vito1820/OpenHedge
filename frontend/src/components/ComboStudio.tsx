import React, { useEffect, useState } from 'react'
import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import NumberFlow from '@number-flow/react'
import { localizePreset, localizeStress, t } from '../i18n'
import type { ComboLeg, Lang } from '../types'
import { fmtPct } from './OrderTicketRail'
import { HeroScrubChart } from './RobinhoodCharts'

const SortableLegRow: React.FC<{
  leg: ComboLeg & { id: string }
  onUpdate: (id: string, patch: Partial<ComboLeg>) => void
  onRemove: (id: string) => void
  onInspectBook: (sym: string) => void
}> = ({ leg, onUpdate, onRemove, onInspectBook }) => {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: leg.id })
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div ref={setNodeRef} style={style} className="leg-item">
      <span className="mono muted" style={{ cursor: 'grab' }} {...attributes} {...listeners}>
        ⋮⋮
      </span>
      <button
        type="button"
        className={`pill-btn ${leg.side === 'LONG' ? 'pill-green' : 'pill-red'}`}
        style={{ padding: '5px 8px', fontSize: '0.74rem' }}
        onClick={() => onUpdate(leg.id, { side: leg.side === 'LONG' ? 'SHORT' : 'LONG' })}
      >
        {leg.side}
      </button>
      <input
        className="rh-input mono"
        style={{ padding: '7px 10px', fontSize: '0.82rem', background: 'var(--bg)' }}
        value={leg.symbol}
        onChange={(e) => onUpdate(leg.id, { symbol: e.target.value })}
        onFocus={() => onInspectBook(leg.symbol)}
      />
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <input
          type="range"
          min={4}
          max={80}
          value={Math.round(leg.weight * 100)}
          onChange={(e) => onUpdate(leg.id, { weight: Number(e.target.value) / 100 })}
          style={{ width: 70 }}
        />
        <span className="mono" style={{ fontSize: '0.78rem', width: 34, textAlign: 'right' }}>
          {Math.round(leg.weight * 100)}%
        </span>
      </div>
      <select
        className="rh-input mono"
        style={{ padding: '6px 6px', fontSize: '0.78rem', background: 'var(--bg)' }}
        value={leg.leverage}
        onChange={(e) => onUpdate(leg.id, { leverage: Number(e.target.value) })}
      >
        {[1, 1.5, 2, 3, 5, 10].map((lv) => (
          <option key={lv} value={lv}>
            {lv}x
          </option>
        ))}
      </select>
      <button type="button" className="pill-btn" style={{ padding: '4px 8px' }} onClick={() => onRemove(leg.id)}>
        ×
      </button>
    </div>
  )
}

export const ComboStudio: React.FC<{
  lang: Lang
  presets: any[]
  initialDraft?: { name: string; thesis: string; legs: ComboLeg[] } | null
  onExecuteCombo: (payload: any) => Promise<void>
  onArmTwap: (symbol: string, side: string, notional: number) => Promise<void>
  onToast?: (msg: string, kind?: 'success' | 'error') => void
}> = ({ lang, presets, initialDraft, onExecuteCombo, onArmTwap, onToast }) => {
  const defaultLoc = localizePreset('pure-ai-silicon-alpha', 'Pure AI Silicon Alpha (Zero Beta)', '', lang)
  const [name, setName] = useState(defaultLoc.name)
  const [thesis, setThesis] = useState(defaultLoc.thesis)
  const [notional, setNotional] = useState(50000)
  const [tpPct, setTpPct] = useState(11.0)
  const [slPct, setSlPct] = useState(4.5)
  const [legs, setLegs] = useState<Array<ComboLeg & { id: string }>>([
    { id: 'l-1', symbol: 'xyz:NVDA', side: 'LONG', weight: 0.38, leverage: 2 },
    { id: 'l-2', symbol: 'xyz:PLTR', side: 'LONG', weight: 0.17, leverage: 2 },
    { id: 'l-3', symbol: 'xyz:INTC', side: 'SHORT', weight: 0.20, leverage: 2 },
    { id: 'l-4', symbol: 'xyz:XYZ100', side: 'SHORT', weight: 0.25, leverage: 2 },
  ])
  const [preview, setPreview] = useState<any>(null)
  const [scrubNav, setScrubNav] = useState<number | null>(null)
  const [backtest, setBacktest] = useState<any>(null)
  const [optimizing, setOptimizing] = useState(false)
  const [bookSym, setBookSym] = useState('xyz:NVDA')
  const [l2Book, setL2Book] = useState<any>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (initialDraft && initialDraft.legs?.length) {
      setName(initialDraft.name)
      setThesis(initialDraft.thesis)
      setLegs(
        initialDraft.legs.map((l, idx) => ({
          id: `draft-${Date.now()}-${idx}`,
          symbol: l.symbol,
          side: l.side,
          weight: l.weight,
          leverage: l.leverage || 2,
        }))
      )
    }
  }, [initialDraft])

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const cleanLegs = legs.map(({ symbol, side, weight, leverage }) => ({ symbol, side, weight, leverage }))
        const [resPrev, resBt] = await Promise.all([
          fetch('/api/combos/preview', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ legs: cleanLegs }),
          }),
          fetch('/api/combos/backtest', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ legs: cleanLegs, notional_usd: notional }),
          }),
        ])
        const dataPrev = await resPrev.json()
        const dataBt = await resBt.json()
        if (!cancelled && dataPrev.ok) setPreview(dataPrev)
        if (!cancelled && dataBt.ok) setBacktest(dataBt)
      } catch {
        // ignore
      }
    }, 200)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [legs, notional])

  useEffect(() => {
    let active = true
    const loadBook = async () => {
      try {
        const r = await fetch(`/api/l2book?symbol=${encodeURIComponent(bookSym)}`)
        const d = await r.json()
        if (active) setL2Book(d)
      } catch {
        // ignore
      }
    }
    loadBook()
    const iv = setInterval(loadBook, 6000)
    return () => {
      active = false
      clearInterval(iv)
    }
  }, [bookSym])

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (over && active.id !== over.id) {
      setLegs((items) => {
        const oldIndex = items.findIndex((x) => x.id === active.id)
        const newIndex = items.findIndex((x) => x.id === over.id)
        return arrayMove(items, oldIndex, newIndex)
      })
    }
  }

  const runOptimizer = async (mode: 'beta_neutral' | 'risk_parity') => {
    setOptimizing(true)
    try {
      const res = await fetch('/api/combos/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          legs: legs.map(({ symbol, side, weight, leverage }) => ({ symbol, side, weight, leverage })),
        }),
      })
      const data = await res.json()
      if (data.ok && data.legs) {
        setLegs(
          data.legs.map((l: any, i: number) => ({
            id: `opt-${Date.now()}-${i}`,
            symbol: l.symbol,
            side: l.side,
            weight: l.weight,
            leverage: l.leverage,
          }))
        )
        onToast?.(`Net Beta = ${data.resulting_net_beta}x`)
      }
    } finally {
      setOptimizing(false)
    }
  }

  const addLeg = (sym: string, side: 'LONG' | 'SHORT') => {
    setLegs((prev) => [...prev, { id: `leg-${Date.now()}`, symbol: sym, side, weight: 0.15, leverage: 2 }])
  }

  const fire = async (direction: 'FOLLOW' | 'FADE') => {
    setSubmitting(true)
    try {
      await onExecuteCombo({
        pod_id: 'pod-cio-manual',
        name,
        thesis,
        direction,
        notional_usd: notional,
        take_profit_pct: tpPct,
        stop_loss_pct: slPct,
        legs: legs.map(({ symbol, side, weight, leverage }) => ({ symbol, side, weight, leverage })),
      })
    } finally {
      setSubmitting(false)
    }
  }

  const chartSeries = (preview?.nav_series || []).map((p: any) => ({ t: p.t, v: p.nav }))
  const displayNav = scrubNav ?? preview?.current_nav ?? 100
  const deltaNav = displayNav - 100

  return (
    <div className="rh-container">
      {/* Left Main Column: Synthetic Robinhood Scrubbing Chart + Leg Weights + Stress Tests */}
      <div>
        <div className="muted" style={{ fontSize: '0.85rem', fontWeight: 600 }}>{name}</div>
        <div className="hero-balance">
          <NumberFlow value={displayNav} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
        </div>
        <div className={`hero-delta ${deltaNav >= 0 ? 'up' : 'down'}`}>
          <span>{fmtPct(deltaNav)}</span>
          <span className="muted">· Beta {preview?.net_beta ?? 0}x · {t(lang, 'carryLabel')} {fmtPct(preview?.net_funding_annual_pct ?? 0, 1)}</span>
        </div>

        <HeroScrubChart
          series={chartSeries}
          isUp={deltaNav >= 0}
          onScrub={(pt) => setScrubNav(pt ? pt.v : null)}
          height={200}
        />

        <div className="sec-header" style={{ marginTop: 24 }}>
          <h2 className="sec-title">{t(lang, 'builderHeader')}</h2>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="pill-btn" disabled={optimizing} onClick={() => runOptimizer('beta_neutral')}>
              {t(lang, 'solveBetaZero')}
            </button>
            <button type="button" className="pill-btn" disabled={optimizing} onClick={() => runOptimizer('risk_parity')}>
              {t(lang, 'solveRiskParity')}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
          {presets.map((p) => {
            const loc = localizePreset(p.slug, p.name, p.thesis, lang)
            return (
              <button
                key={p.slug}
                type="button"
                className="pill-btn"
                onClick={() => {
                  setName(loc.name)
                  setThesis(loc.thesis)
                  setLegs(
                    p.legs.map((l: any, i: number) => ({
                      id: `p-${i}-${Date.now()}`,
                      symbol: l.symbol,
                      side: l.side,
                      weight: l.weight,
                      leverage: l.leverage || 2,
                    }))
                  )
                }}
              >
                {loc.name}
              </button>
            )
          })}
        </div>

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={legs.map((l) => l.id)} strategy={verticalListSortingStrategy}>
            {legs.map((leg) => (
              <SortableLegRow
                key={leg.id}
                leg={leg}
                onUpdate={(id, patch) => setLegs((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)))}
                onRemove={(id) => legs.length > 1 && setLegs((prev) => prev.filter((l) => l.id !== id))}
                onInspectBook={(sym) => !sym.startsWith('POLY:') && setBookSym(sym)}
              />
            ))}
          </SortableContext>
        </DndContext>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '10px 0 28px' }}>
          <button type="button" className="pill-btn" onClick={() => addLeg('xyz:NVDA', 'LONG')}>+ xyz:NVDA</button>
          <button type="button" className="pill-btn" onClick={() => addLeg('xyz:XYZ100', 'SHORT')}>+ Short xyz:XYZ100</button>
          <button type="button" className="pill-btn" onClick={() => addLeg('xyz:GOLD', 'LONG')}>+ xyz:GOLD</button>
          <button type="button" className="pill-btn" onClick={() => addLeg('POLY:AUTO_TAIL', 'LONG')}>+ Polymarket</button>
        </div>

        {/* Backtest & Stress Tests */}
        {backtest?.metrics && (
          <div>
            <h3 className="sec-title" style={{ marginBottom: 12 }}>{t(lang, 'stressHeader')}</h3>
            <div className="stat-strip" style={{ marginTop: 0 }}>
              <div className="stat-tile">
                <div className="stat-label">{t(lang, 'sharpeLabel')}</div>
                <div className="stat-num mono">{backtest.metrics.sharpe_ratio} / {backtest.metrics.sortino_ratio}</div>
              </div>
              <div className="stat-tile">
                <div className="stat-label">{t(lang, 'maxDdLabel')}</div>
                <div className="stat-num mono up">−{backtest.metrics.max_drawdown_pct}%</div>
              </div>
              <div className="stat-tile">
                <div className="stat-label">{t(lang, 'varLabel')}</div>
                <div className="stat-num mono">${backtest.metrics.daily_var_95_usd.toLocaleString()}</div>
              </div>
              <div className="stat-tile">
                <div className="stat-label">{t(lang, 'carryLabel')}</div>
                <div className="stat-num mono">{fmtPct(backtest.metrics.net_funding_annual_pct, 1)}</div>
              </div>
            </div>

            <div className="rh-list">
              {(backtest.stress_tests || []).map((sc: any) => (
                <div key={sc.id} className="rh-row" style={{ gridTemplateColumns: '1.5fr 1fr 1fr' }}>
                  <div className="rh-row-title">{localizeStress(sc.id, sc.name, sc.name_zh, lang)}</div>
                  <div className="muted mono" style={{ textAlign: 'right' }}>
                    NDX {fmtPct(sc.naked_benchmark_pct)}
                  </div>
                  <div className="rh-row-right">
                    <span className={`price-chip mono ${sc.combo_pnl_pct >= 0 ? 'up' : 'down'}`}>
                      {fmtPct(sc.combo_pnl_pct)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right Sticky Execution Ticket + L2 Depth */}
      <aside className="sticky-rail">
        <div className="order-ticket">
          <div style={{ fontWeight: 750, fontSize: '1.04rem', marginBottom: 12 }}>{t(lang, 'deployComboBtn')}</div>

          <div style={{ marginBottom: 10 }}>
            <div className="muted" style={{ fontSize: '0.76rem', marginBottom: 4 }}>{t(lang, 'comboNameLabel')}</div>
            <input className="rh-input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>

          <div style={{ marginBottom: 12 }}>
            <div className="muted" style={{ fontSize: '0.76rem', marginBottom: 4 }}>{t(lang, 'thesisLabel')}</div>
            <input className="rh-input" value={thesis} onChange={(e) => setThesis(e.target.value)} />
          </div>

          <div className="ticket-kv">
            <span className="muted">{t(lang, 'amountLabel')}</span>
            <input
              type="number"
              step={5000}
              className="rh-input mono"
              style={{ width: 124, padding: '6px 10px', textAlign: 'right', fontWeight: 700 }}
              value={notional}
              onChange={(e) => setNotional(Number(e.target.value))}
            />
          </div>

          <div className="ticket-kv">
            <span className="muted">{t(lang, 'tpLabel')}</span>
            <input
              type="number"
              step={0.5}
              className="rh-input mono"
              style={{ width: 92, padding: '6px 10px', textAlign: 'right' }}
              value={tpPct}
              onChange={(e) => setTpPct(Number(e.target.value))}
            />
          </div>

          <div className="ticket-kv">
            <span className="muted">{t(lang, 'slLabel')}</span>
            <input
              type="number"
              step={0.5}
              className="rh-input mono"
              style={{ width: 92, padding: '6px 10px', textAlign: 'right' }}
              value={slPct}
              onChange={(e) => setSlPct(Number(e.target.value))}
            />
          </div>

          <button type="button" className="full-cta" disabled={submitting} onClick={() => fire('FOLLOW')}>
            {t(lang, 'deployComboBtn')}
          </button>

          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button type="button" className="pill-btn pill-red" style={{ flex: 1 }} disabled={submitting} onClick={() => fire('FADE')}>
              {t(lang, 'invertComboBtn')}
            </button>
            <button
              type="button"
              className="pill-btn"
              style={{ flex: 1 }}
              disabled={submitting}
              onClick={() => onArmTwap(legs[0]?.symbol || 'xyz:NVDA', legs[0]?.side || 'LONG', Math.round(notional * 0.5))}
            >
              {t(lang, 'twapBtn')}
            </button>
          </div>
        </div>

        {/* Live L2 Book Card */}
        <div className="order-ticket">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <strong style={{ fontSize: '0.9rem' }}>{t(lang, 'orderbookHeader')}</strong>
            <select className="rh-input mono" style={{ width: 128, padding: '5px 8px' }} value={bookSym} onChange={(e) => setBookSym(e.target.value)}>
              {['xyz:NVDA', 'xyz:TSLA', 'xyz:XYZ100', 'xyz:GOLD', 'xyz:PLTR', 'xyz:COIN', 'BTC', 'ETH', 'SOL', 'HYPE'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          {l2Book && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, fontSize: '0.77rem' }} className="mono">
              <div>
                <div className="muted" style={{ marginBottom: 4 }}>{t(lang, 'bidsLabel')}</div>
                {(l2Book.bids || []).slice(0, 5).map((b: any, i: number) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                    <span className="up">{Number(b.px).toLocaleString()}</span>
                    <span className="muted">${(Number(b.usd) / 1000).toFixed(1)}K</span>
                  </div>
                ))}
              </div>
              <div>
                <div className="muted" style={{ marginBottom: 4 }}>{t(lang, 'asksLabel')}</div>
                {(l2Book.asks || []).slice(0, 5).map((a: any, i: number) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                    <span className="down">{Number(a.px).toLocaleString()}</span>
                    <span className="muted">${(Number(a.usd) / 1000).toFixed(1)}K</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}
