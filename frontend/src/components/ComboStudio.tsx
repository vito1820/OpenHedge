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
import type { ComboLeg, Lang } from '../types'
import { fmtSignedPct } from './PodLeaderboardTable'
import { SyntheticChart } from './SyntheticChart'

const SortableLegRow: React.FC<{
  leg: ComboLeg & { id: string }
  onUpdate: (id: string, patch: Partial<ComboLeg>) => void
  onRemove: (id: string) => void
  onInspectBook: (sym: string) => void
}> = ({ leg, onUpdate, onRemove, onInspectBook }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: leg.id })
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div ref={setNodeRef} style={style} className={`struct-leg-row ${isDragging ? 'dragging' : ''}`}>
      <span className="drag-grip mono" {...attributes} {...listeners} title="Drag to reorder">
        ⋮⋮
      </span>
      <button
        type="button"
        className={`ctl ctl-xs mono ${leg.side === 'LONG' ? '' : 'ctl-neg'}`}
        style={leg.side === 'LONG' ? { borderColor: 'var(--pos)', color: 'var(--pos)' } : undefined}
        onClick={() => onUpdate(leg.id, { side: leg.side === 'LONG' ? 'SHORT' : 'LONG' })}
      >
        {leg.side}
      </button>
      <input
        className="field mono"
        style={{ padding: '5px 8px', fontSize: '0.8rem' }}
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
          style={{ width: 76 }}
        />
        <span className="mono" style={{ fontSize: '0.76rem', width: 34, textAlign: 'right' }}>
          {Math.round(leg.weight * 100)}%
        </span>
      </div>
      <select
        className="field mono"
        style={{ padding: '5px 6px', fontSize: '0.77rem' }}
        value={leg.leverage}
        onChange={(e) => onUpdate(leg.id, { leverage: Number(e.target.value) })}
      >
        {[1, 1.5, 2, 3, 5, 10].map((lv) => (
          <option key={lv} value={lv}>
            {lv}x
          </option>
        ))}
      </select>
      <button type="button" className="ctl ctl-xs" onClick={() => onRemove(leg.id)}>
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
        // ignore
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
        onToast?.(`Solved ${mode === 'beta_neutral' ? 'Beta-Neutral' : 'Inverse-Vol Parity'} weights (Net Beta ${data.resulting_net_beta}x)`)
      }
    } finally {
      setOptimizing(false)
    }
  }

  const addLeg = (sym: string, side: 'LONG' | 'SHORT') => {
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
    <div className="workspace-split-equal">
      {/* Left: Multi-Leg Structurer & Walk-Forward Stress Table */}
      <div className="col-divider-right">
        <div className="section-head" style={{ marginBottom: 14 }}>
          <h2 className="section-title">
            {lang === 'zh' ? '多腿合成结构工作台 (Multi-Leg Structurer)' : 'Multi-Leg Synthetic Structurer'}
          </h2>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="ctl ctl-xs" disabled={optimizing} onClick={() => runOptimizer('beta_neutral')}>
              {lang === 'zh' ? '求解零 Beta (β = 0)' : 'Solve Beta = 0'}
            </button>
            <button type="button" className="ctl ctl-xs" disabled={optimizing} onClick={() => runOptimizer('risk_parity')}>
              {lang === 'zh' ? '波动率反比平价' : 'Inverse-Vol Parity'}
            </button>
          </div>
        </div>

        <div className="rfq-presets" style={{ marginBottom: 14, marginTop: 0 }}>
          <span>{lang === 'zh' ? '标准篮子:' : 'Reference Books:'}</span>
          {presets.map((p) => (
            <button key={p.slug} type="button" className="rfq-preset-link" onClick={() => loadPreset(p)}>
              {p.name}
            </button>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 12, marginBottom: 10 }}>
          <div>
            <div className="eyebrow" style={{ marginBottom: 4 }}>BOOK IDENTIFIER</div>
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <div className="eyebrow" style={{ marginBottom: 4 }}>
              GROSS NOTIONAL: $<NumberFlow value={notional} />
            </div>
            <input
              type="range"
              min={5000}
              max={150000}
              step={5000}
              value={notional}
              onChange={(e) => setNotional(Number(e.target.value))}
              style={{ width: '100%', marginTop: 8 }}
            />
          </div>
        </div>

        <div style={{ marginBottom: 14 }}>
          <div className="eyebrow" style={{ marginBottom: 4 }}>THESIS & MANDATE NOTE</div>
          <input className="field" value={thesis} onChange={(e) => setThesis(e.target.value)} />
        </div>

        <div style={{ borderTop: '1px solid var(--line)', marginBottom: 12 }}>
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
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
          <button type="button" className="ctl ctl-xs" onClick={() => addLeg('xyz:NVDA', 'LONG')}>
            Add xyz:NVDA
          </button>
          <button type="button" className="ctl ctl-xs" onClick={() => addLeg('xyz:XYZ100', 'SHORT')}>
            Add Short xyz:XYZ100
          </button>
          <button type="button" className="ctl ctl-xs" onClick={() => addLeg('xyz:GOLD', 'LONG')}>
            Add xyz:GOLD
          </button>
          <button type="button" className="ctl ctl-xs" onClick={() => addLeg('POLY:AUTO_TAIL', 'LONG')}>
            Add Polymarket Tail
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
          <div>
            <div className="eyebrow" style={{ marginBottom: 4 }}>OMS TAKE-PROFIT (+%)</div>
            <input type="number" step="0.5" className="field mono" value={tpPct} onChange={(e) => setTpPct(Number(e.target.value))} />
          </div>
          <div>
            <div className="eyebrow" style={{ marginBottom: 4 }}>OMS STOP-LOSS (−%)</div>
            <input type="number" step="0.5" className="field mono" value={slPct} onChange={(e) => setSlPct(Number(e.target.value))} />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 28 }}>
          <button type="button" className="ctl ctl-solid" disabled={submitting} onClick={() => fire('FOLLOW')}>
            {lang === 'zh' ? '原子化执行建仓' : 'Execute Multi-Leg Book'}
          </button>
          <button type="button" className="ctl ctl-neg" disabled={submitting} onClick={() => fire('FADE')}>
            {lang === 'zh' ? '全腿反向建仓 (Invert)' : 'Execute Inverted'}
          </button>
          <button
            type="button"
            className="ctl"
            disabled={submitting}
            onClick={() => onArmTwap(legs[0]?.symbol || 'xyz:NVDA', legs[0]?.side || 'LONG', Math.round(notional * 0.5))}
          >
            Arm 5-Slice TWAP
          </button>
        </div>

        {/* Walk-Forward Backtest & Stress Ledger */}
        {backtest?.metrics && (
          <div>
            <div className="section-head">
              <h3 className="section-title">
                {lang === 'zh' ? `历史净值检验 (${backtest.days_evaluated}d) & 宏观危机压力测试` : `Walk-Forward Attribution (${backtest.days_evaluated}d) & Stress Matrix`}
              </h3>
              <span className="section-note mono">
                Sharpe {backtest.metrics.sharpe_ratio} · 95% VaR ${backtest.metrics.daily_var_95_usd.toLocaleString()}
              </span>
            </div>
            <table className="ledger-table mono">
              <thead>
                <tr>
                  <th>{lang === 'zh' ? '压力场景' : 'Macro Shock Scenario'}</th>
                  <th className="num">NDX Benchmark</th>
                  <th className="num">Structured Book</th>
                  <th className="num">Drawdown Saved</th>
                </tr>
              </thead>
              <tbody>
                {(backtest.stress_tests || []).map((sc: any) => (
                  <tr key={sc.id}>
                    <td style={{ fontFamily: 'inherit' }}>{lang === 'zh' ? sc.name_zh : sc.name}</td>
                    <td className="num neg">{fmtSignedPct(sc.naked_benchmark_pct)}</td>
                    <td className={`num ${sc.combo_pnl_pct >= 0 ? 'pos' : 'neg'}`} style={{ fontWeight: 600 }}>
                      {fmtSignedPct(sc.combo_pnl_pct)}
                    </td>
                    <td className={`num ${sc.drawdown_saved_pct >= 0 ? 'pos' : 'neg'}`}>{fmtSignedPct(sc.drawdown_saved_pct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Right: Synthetic Index Plot + Side-by-Side L2 Depth Book */}
      <div>
        <div className="section-block">
          <div className="section-head" style={{ marginBottom: 12 }}>
            <div>
              <h3 className="section-title">{lang === 'zh' ? '合成净值走势 (Base = 100.00)' : 'Synthetic Index Replay (Base = 100.00)'}</h3>
              <div className="section-note mono">
                Net Beta {preview?.net_beta ?? 0}x · Carry {fmtSignedPct(preview?.net_funding_annual_pct ?? 0, 2)} APR
              </div>
            </div>
            <div className="serif-num" style={{ fontSize: '1.85rem', fontWeight: 500 }}>
              <NumberFlow value={preview?.current_nav ?? 100} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
            </div>
          </div>
          <SyntheticChart series={preview?.nav_series || []} />
        </div>

        <div className="section-block">
          <div className="section-head" style={{ marginBottom: 10 }}>
            <div>
              <h3 className="section-title">Hyperliquid L2 Orderbook</h3>
              <div className="section-note mono">
                Mid ${Number(l2Book?.mid_price || 0).toLocaleString()} · Spread {l2Book?.spread_bps ?? '—'} bps
              </div>
            </div>
            <select className="field mono" style={{ width: 136, padding: '4px 7px' }} value={bookSym} onChange={(e) => setBookSym(e.target.value)}>
              {['xyz:NVDA', 'xyz:TSLA', 'xyz:XYZ100', 'xyz:GOLD', 'xyz:PLTR', 'xyz:COIN', 'BTC', 'ETH', 'SOL', 'HYPE'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {l2Book && (
            <div className="book-grid mono">
              <div>
                <div className="eyebrow" style={{ marginBottom: 4 }}>BIDS (USD DEPTH)</div>
                {(l2Book.bids || []).slice(0, 7).map((b: any, idx: number) => (
                  <div key={`b-${idx}`} className="book-line">
                    <div className="book-depth" style={{ width: `${Math.min(100, (b.usd / maxBookUsd) * 100)}%`, background: 'var(--pos)' }} />
                    <span className="pos">{Number(b.px).toLocaleString()}</span>
                    <span className="muted">${Number(b.usd).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                  </div>
                ))}
              </div>
              <div>
                <div className="eyebrow" style={{ marginBottom: 4 }}>ASKS (USD DEPTH)</div>
                {(l2Book.asks || []).slice(0, 7).map((a: any, idx: number) => (
                  <div key={`a-${idx}`} className="book-line">
                    <div className="book-depth" style={{ width: `${Math.min(100, (a.usd / maxBookUsd) * 100)}%`, background: 'var(--neg)' }} />
                    <span className="neg">{Number(a.px).toLocaleString()}</span>
                    <span className="muted">${Number(a.usd).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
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
