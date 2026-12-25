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
import { Activity, Flame, GripVertical, Layers, Plus, Rocket, Scale, ShieldCheck, Timer, Trash2 } from 'lucide-react'
import { t } from '../i18n'
import type { ComboLeg, Lang } from '../types'
import { SyntheticChart } from './SyntheticChart'

interface SortableLegItemProps {
  leg: ComboLeg & { id: string }
  onUpdate: (id: string, patch: Partial<ComboLeg>) => void
  onRemove: (id: string) => void
  onInspectBook: (sym: string) => void
}

const SortableLegRow: React.FC<SortableLegItemProps> = ({ leg, onUpdate, onRemove, onInspectBook }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: leg.id })
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div ref={setNodeRef} style={style} className={`sortable-leg ${isDragging ? 'dragging' : ''}`}>
      <div className="drag-handle" {...attributes} {...listeners} title="Drag to reorder leg">
        <GripVertical size={16} />
      </div>
      <button
        type="button"
        className={`btn btn-sm ${leg.side === 'LONG' ? 'btn-emerald' : 'btn-rose'}`}
        onClick={() => onUpdate(leg.id, { side: leg.side === 'LONG' ? 'SHORT' : 'LONG' })}
      >
        {leg.side}
      </button>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <input
          className="input-field mono"
          value={leg.symbol}
          onChange={(e) => onUpdate(leg.id, { symbol: e.target.value })}
          onFocus={() => onInspectBook(leg.symbol)}
          placeholder="xyz:NVDA / BTC / POLY:..."
        />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <input
          type="range"
          min={4}
          max={80}
          value={Math.round(leg.weight * 100)}
          onChange={(e) => onUpdate(leg.id, { weight: Number(e.target.value) / 100 })}
          style={{ width: 68 }}
        />
        <span className="mono" style={{ fontSize: '0.78rem', width: 36 }}>
          {Math.round(leg.weight * 100)}%
        </span>
      </div>
      <select
        className="input-field mono"
        style={{ padding: '6px 6px', fontSize: '0.78rem' }}
        value={leg.leverage}
        onChange={(e) => onUpdate(leg.id, { leverage: Number(e.target.value) })}
      >
        {[1, 1.5, 2, 3, 5, 10].map((lv) => (
          <option key={lv} value={lv}>
            {lv}x
          </option>
        ))}
      </select>
      <button type="button" className="btn btn-sm" style={{ padding: 5 }} onClick={() => onRemove(leg.id)} title="Remove leg">
        <Trash2 size={13} />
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
  const [name, setName] = useState('Pure AI Silicon Alpha (Zero Nasdaq Beta)')
  const [thesis, setThesis] = useState(
    'Long 24/7 NVDA & PLTR perps while stripping out legacy chip & Nasdaq-100 market beta via xyz:INTC and xyz:XYZ100.'
  )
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
      if (initialDraft.legs[0]?.symbol && !initialDraft.legs[0].symbol.startsWith('POLY:')) {
        setBookSym(initialDraft.legs[0].symbol)
      }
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
        // ignore transient error
      }
    }, 220)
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
        onToast?.(
          mode === 'beta_neutral'
            ? `Solved Beta-Neutral weights (Net β = ${data.resulting_net_beta}x)`
            : `Solved Inverse-Volatility Risk Parity weights (Net β = ${data.resulting_net_beta}x)`,
          'success'
        )
      }
    } finally {
      setOptimizing(false)
    }
  }

  const updateLeg = (id: string, patch: Partial<ComboLeg>) => {
    setLegs((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)))
  }

  const removeLeg = (id: string) => {
    if (legs.length <= 1) return
    setLegs((prev) => prev.filter((l) => l.id !== id))
  }

  const addLeg = (sym = 'xyz:GOLD', side: 'LONG' | 'SHORT' = 'LONG') => {
    setLegs((prev) => [...prev, { id: `leg-${Date.now()}`, symbol: sym, side, weight: 0.15, leverage: 2 }])
  }

  const loadPreset = (p: any) => {
    setName(p.name)
    setThesis(p.thesis)
    setTpPct(p.take_profit_pct || 10)
    setSlPct(p.stop_loss_pct || 4.5)
    setLegs(
      p.legs.map((l: any, i: number) => ({
        id: `p-${i}-${Date.now()}`,
        symbol: l.symbol,
        side: l.side,
        weight: l.weight,
        leverage: l.leverage || 2,
      }))
    )
    const firstPerp = p.legs.find((x: any) => !String(x.symbol).startsWith('POLY:'))
    if (firstPerp) setBookSym(firstPerp.symbol)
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

  const maxBookUsd = Math.max(
    1,
    ...(l2Book?.asks || []).map((a: any) => a.usd || 1),
    ...(l2Book?.bids || []).map((b: any) => b.usd || 1)
  )

  return (
    <div className="grid-studio">
      {/* Left: dnd-kit Multi-Leg Builder + Institutional Weight Solvers */}
      <div className="bento-card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <Layers size={18} color="var(--accent)" />
              {t(lang, 'studioTitle')}
            </h2>
            <div className="card-subtitle">{t(lang, 'studioSub')}</div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-sm" disabled={optimizing} onClick={() => runOptimizer('beta_neutral')}>
              <ShieldCheck size={13} color="var(--emerald)" />
              {lang === 'zh' ? '一键零 Beta 配平' : 'Solve β = 0'}
            </button>
            <button type="button" className="btn btn-sm" disabled={optimizing} onClick={() => runOptimizer('risk_parity')}>
              <Scale size={13} color="var(--accent)" />
              {lang === 'zh' ? '波动率风险平价' : 'Inv-Vol Parity'}
            </button>
          </div>
        </div>

        {/* Preset Quick Chips */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
          {presets.map((p) => (
            <button key={p.slug} type="button" className="btn btn-sm" onClick={() => loadPreset(p)}>
              {p.name}
            </button>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 10, marginBottom: 12 }}>
          <div>
            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--ink-muted)' }}>Combo Name</label>
            <input className="input-field" value={name} onChange={(e) => setName(e.target.value)} style={{ marginTop: 4 }} />
          </div>
          <div>
            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
              Total Notional: $<NumberFlow value={notional} />
            </label>
            <input
              type="range"
              min={5000}
              max={150000}
              step={5000}
              value={notional}
              onChange={(e) => setNotional(Number(e.target.value))}
              style={{ width: '100%', marginTop: 11 }}
            />
          </div>
        </div>

        <div style={{ marginBottom: 12 }}>
          <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--ink-muted)' }}>Execution Thesis</label>
          <input className="input-field" value={thesis} onChange={(e) => setThesis(e.target.value)} style={{ marginTop: 4 }} />
        </div>

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={legs.map((l) => l.id)} strategy={verticalListSortingStrategy}>
            {legs.map((leg) => (
              <SortableLegRow
                key={leg.id}
                leg={leg}
                onUpdate={updateLeg}
                onRemove={removeLeg}
                onInspectBook={(sym) => {
                  if (!sym.startsWith('POLY:')) setBookSym(sym)
                }}
              />
            ))}
          </SortableContext>
        </DndContext>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, margin: '10px 0 16px' }}>
          <button type="button" className="btn btn-sm" onClick={() => addLeg('xyz:NVDA', 'LONG')}>
            <Plus size={12} /> xyz:NVDA (24/7 Perp)
          </button>
          <button type="button" className="btn btn-sm" onClick={() => addLeg('xyz:XYZ100', 'SHORT')}>
            <Plus size={12} /> Short Nasdaq-100 Perp
          </button>
          <button type="button" className="btn btn-sm" onClick={() => addLeg('xyz:GOLD', 'LONG')}>
            <Plus size={12} /> 24/7 Gold Perp
          </button>
          <button type="button" className="btn btn-sm" onClick={() => addLeg('POLY:AUTO_TAIL', 'LONG')}>
            <Plus size={12} /> Polymarket Tail Shield
          </button>
        </div>

        {/* OMS Bracket Controls */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 10,
            padding: '12px 14px',
            background: 'var(--bg-subtle)',
            borderRadius: 10,
            border: '1px solid var(--border-hairline)',
            marginBottom: 16,
          }}
        >
          <div>
            <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
              Automated Bracket Take-Profit (+%)
            </span>
            <input
              type="number"
              step="0.5"
              className="input-field mono"
              value={tpPct}
              onChange={(e) => setTpPct(Number(e.target.value))}
              style={{ marginTop: 4 }}
            />
          </div>
          <div>
            <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
              Automated Bracket Stop-Loss (-%)
            </span>
            <input
              type="number"
              step="0.5"
              className="input-field mono"
              value={slPct}
              onChange={(e) => setSlPct(Number(e.target.value))}
              style={{ marginTop: 4 }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" disabled={submitting} onClick={() => fire('FOLLOW')} style={{ flex: 1 }}>
            <Rocket size={15} />
            {lang === 'zh' ? '原子化一键部署 Combo' : 'Deploy Universal Combo'}
          </button>
          <button type="button" className="btn btn-rose" disabled={submitting} onClick={() => fire('FADE')}>
            <Flame size={15} />
            {lang === 'zh' ? '反向做对手盘 (Fade)' : 'Invert & Fade'}
          </button>
          <button
            type="button"
            className="btn"
            disabled={submitting}
            onClick={() => onArmTwap(legs[0]?.symbol || 'xyz:NVDA', legs[0]?.side || 'LONG', Math.round(notional * 0.5))}
            title="Arm 5-slice Sleeping-Agent OMS TWAP order on primary leg"
          >
            <Timer size={14} /> 5-Slice TWAP
          </button>
        </div>

        {/* Institutional Historical Backtest & 4 Macro Stress-Test Scenarios */}
        {backtest?.metrics && (
          <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border-hairline)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div style={{ fontWeight: 700, fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Activity size={15} color="var(--accent)" />
                {lang === 'zh'
                  ? `净费率历史回测 (${backtest.days_evaluated} 交易日) & 极端宏观危机压力测试`
                  : `Fee-Adjusted Walk-Forward Backtest (${backtest.days_evaluated}d) & Macro Crash Stress-Test`}
              </div>
              <span className="badge badge-neutral mono">95% Daily VaR: ${backtest.metrics.daily_var_95_usd.toLocaleString()}</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 12 }} className="mono">
              <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-subtle)' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>SHARPE / SORTINO</div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem', marginTop: 2 }}>
                  {backtest.metrics.sharpe_ratio} / {backtest.metrics.sortino_ratio}
                </div>
              </div>
              <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-subtle)' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>MAX DRAWDOWN</div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem', marginTop: 2, color: 'var(--emerald)' }}>
                  -{backtest.metrics.max_drawdown_pct}% <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>(NDX -{backtest.metrics.benchmark_max_dd_pct}%)</span>
                </div>
              </div>
              <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-subtle)' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>EXCESS vs NDX</div>
                <div className={backtest.metrics.excess_return_pct >= 0 ? 'text-up' : 'text-down'} style={{ fontSize: '0.92rem', marginTop: 2 }}>
                  {backtest.metrics.excess_return_pct >= 0 ? '+' : ''}
                  {backtest.metrics.excess_return_pct}%
                </div>
              </div>
              <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-subtle)' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>ANNUAL VOL / WIN</div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem', marginTop: 2 }}>
                  {backtest.metrics.annual_vol_pct}% · {backtest.metrics.win_days_pct}%
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {(backtest.stress_tests || []).map((sc: any) => (
                <div
                  key={sc.id}
                  style={{
                    padding: '9px 11px',
                    borderRadius: 9,
                    border: '1px solid var(--border-hairline)',
                    background: 'var(--bg-subtle)',
                    fontSize: '0.77rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{lang === 'zh' ? sc.name_zh : sc.name}</div>
                    <div style={{ color: 'var(--ink-muted)', fontSize: '0.72rem' }}>
                      Naked NDX: {sc.naked_benchmark_pct}% · Protection:{' '}
                      <span className={sc.drawdown_saved_pct >= 0 ? 'text-up' : 'text-down'}>
                        {sc.drawdown_saved_pct >= 0 ? '+' : ''}
                        {sc.drawdown_saved_pct}%
                      </span>
                    </div>
                  </div>
                  <div className={`mono ${sc.combo_pnl_pct >= 0 ? 'text-up' : 'text-down'}`} style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {sc.combo_pnl_pct >= 0 ? '+' : ''}
                    {sc.combo_pnl_pct}%
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right: Synthetic NAV Curve + Live L2 Orderbook */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="bento-card">
          <div className="card-header" style={{ marginBottom: 8 }}>
            <div>
              <h3 className="card-title">{t(lang, 'syntheticChartTitle')}</h3>
              <div className="card-subtitle">48-Hour Cross-Market Synthetic Index</div>
            </div>
            <div style={{ textAlign: 'right' }} className="mono">
              <div style={{ fontSize: '1.35rem', fontWeight: 700 }}>
                <NumberFlow value={preview?.current_nav ?? 100} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
              </div>
              <div style={{ fontSize: '0.75rem', color: (preview?.window_return_pct ?? 0) >= 0 ? 'var(--emerald)' : 'var(--rose)' }}>
                {(preview?.window_return_pct ?? 0) >= 0 ? '+' : ''}
                {(preview?.window_return_pct ?? 0).toFixed(2)}% replay
              </div>
            </div>
          </div>

          <SyntheticChart series={preview?.nav_series || []} />

          <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
            <span className="badge badge-neutral mono">Net Beta: {preview?.net_beta ?? 0}x</span>
            <span className={`badge mono ${(preview?.net_funding_annual_pct ?? 0) >= 0 ? 'badge-up' : 'badge-amber'}`}>
              Net Funding Carry: {(preview?.net_funding_annual_pct ?? 0) >= 0 ? '+' : ''}
              {preview?.net_funding_annual_pct ?? 0}% APR
            </span>
            <span className="badge badge-blue mono">Legs: {legs.length}</span>
          </div>
        </div>

        <div className="bento-card">
          <div className="card-header" style={{ marginBottom: 10 }}>
            <div>
              <h3 className="card-title">{t(lang, 'l2BookTitle')}</h3>
              <div className="card-subtitle">Real-time L2 slippage depth walk before execution</div>
            </div>
            <select className="input-field mono" style={{ width: 145, padding: '5px 8px' }} value={bookSym} onChange={(e) => setBookSym(e.target.value)}>
              {['xyz:NVDA', 'xyz:TSLA', 'xyz:XYZ100', 'xyz:GOLD', 'xyz:PLTR', 'xyz:COIN', 'BTC', 'ETH', 'SOL', 'HYPE'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {l2Book && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--ink-muted)', marginBottom: 6 }} className="mono">
                <span>Mid: ${Number(l2Book.mid_price || 0).toLocaleString()}</span>
                <span>Spread: {l2Book.spread_bps} bps</span>
                <span>Imbalance: {(Number(l2Book.imbalance || 0) * 100).toFixed(1)}%</span>
              </div>
              <div className="mono">
                {[...(l2Book.asks || [])].slice(0, 5).reverse().map((a: any, idx: number) => (
                  <div key={`a-${idx}`} className="l2-row">
                    <div className="l2-bar" style={{ width: `${Math.min(100, (a.usd / maxBookUsd) * 100)}%`, background: 'var(--rose)' }} />
                    <span style={{ color: 'var(--rose)' }}>{Number(a.px).toLocaleString()}</span>
                    <span style={{ color: 'var(--ink-secondary)' }}>${Number(a.usd).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                  </div>
                ))}
                <div style={{ textAlign: 'center', padding: '4px 0', fontSize: '0.76rem', fontWeight: 700, color: 'var(--accent)' }}>
                  ── L2 Spread {l2Book.spread_bps} bps ──
                </div>
                {(l2Book.bids || []).slice(0, 5).map((b: any, idx: number) => (
                  <div key={`b-${idx}`} className="l2-row">
                    <div className="l2-bar" style={{ width: `${Math.min(100, (b.usd / maxBookUsd) * 100)}%`, background: 'var(--emerald)' }} />
                    <span style={{ color: 'var(--emerald)' }}>{Number(b.px).toLocaleString()}</span>
                    <span style={{ color: 'var(--ink-secondary)' }}>${Number(b.usd).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
