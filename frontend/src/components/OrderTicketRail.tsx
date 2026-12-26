import React, { useEffect, useState } from 'react'
import { t } from '../i18n'
import type { ComboLeg, Lang } from '../types'
import { MiniSparkline } from './RobinhoodCharts'
import { downloadComboStrategyCardPng } from './ShareCardExporter'

const QUICK_IDEAS: Record<Lang, string[]> = {
  'zh-TW': [
    '看好 AI 算力與英偉達，但怕納指崩盤',
    '逢低買入 BTC，加黃金防週末閃崩',
    '零方向敞口：收割 24/7 永續資金費率',
  ],
  'zh-CN': [
    '看好 AI 算力与英伟达，但怕纳指崩盘',
    '逢低买入 BTC，加黄金防周末闪崩',
    '零方向敞口：收割 24/7 永续资金费率',
  ],
  en: [
    'Bullish AI & NVDA, hedge Nasdaq crash',
    'Buy BTC dip with Gold & Poly shield',
    'Market-neutral 24/7 perp funding yield',
  ],
}

export function fmtPct(v: number, digits = 2): string {
  const abs = Math.abs(v).toFixed(digits)
  return v > 0 ? `+${abs}%` : v < 0 ? `−${abs}%` : `0.00%`
}

export const OrderTicketRail: React.FC<{
  lang: Lang
  buyingPower: number
  watchlist: any[]
  injectedRecipe?: {
    name: string
    name_zh_tw?: string
    name_zh?: string
    thesis: string
    legs: ComboLeg[]
  } | null
  onSelectSymbolChart: (symbol: string) => void
  onExecuteCombo: (payload: any) => Promise<void>
  onOpenBuilder: (draft: { name: string; thesis: string; legs: ComboLeg[] }) => void
  onToast: (msg: string) => void
}> = ({ lang, buyingPower, watchlist, injectedRecipe, onSelectSymbolChart, onExecuteCombo, onOpenBuilder, onToast }) => {
  const [mode, setMode] = useState<'smart' | 'custom'>('smart')
  const [prompt, setPrompt] = useState('')
  const [amount, setAmount] = useState(50000)
  const [solving, setSolving] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [solved, setSolved] = useState<any>(null)

  const [customLegs, setCustomLegs] = useState<ComboLeg[]>([
    { symbol: 'xyz:NVDA', side: 'LONG', weight: 0.4, leverage: 2 },
    { symbol: 'xyz:XYZ100', side: 'SHORT', weight: 0.4, leverage: 2 },
    { symbol: 'xyz:GOLD', side: 'LONG', weight: 0.2, leverage: 2 },
  ])

  const runSmartSolve = async (idea: string) => {
    const q = idea.trim() || QUICK_IDEAS[lang][0]
    setPrompt(q)
    setSolving(true)
    try {
      const res = await fetch('/api/combos/magic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: q, notional_usd: amount }),
      })
      const data = await res.json()
      if (data.ok) setSolved(data)
    } finally {
      setSolving(false)
    }
  }

  useEffect(() => {
    runSmartSolve(QUICK_IDEAS[lang][0])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang])

  useEffect(() => {
    if (injectedRecipe && injectedRecipe.legs?.length) {
      setMode('smart')
      setSolved({
        name: injectedRecipe.name,
        name_zh_tw: injectedRecipe.name_zh_tw || injectedRecipe.name,
        name_zh: injectedRecipe.name_zh || injectedRecipe.name,
        thesis: injectedRecipe.thesis,
        legs: injectedRecipe.legs,
        metrics: { net_beta: 0.02, sharpe_ratio: 2.15, net_funding_annual_pct: 4.2 },
        retail_vs_openhedge: { naked_worst_crash_pct: -24.8, openhedge_worst_crash_pct: -1.4 },
      })
    }
  }, [injectedRecipe])

  const placeSmartOrder = async () => {
    if (!solved) return
    setSubmitting(true)
    try {
      const title = lang === 'en' ? solved.name : solved.name_zh || solved.name
      await onExecuteCombo({
        pod_id: 'pod-cio-manual',
        name: title,
        thesis: solved.thesis,
        direction: 'FOLLOW',
        notional_usd: amount,
        take_profit_pct: 11.0,
        stop_loss_pct: 4.0,
        legs: solved.legs,
      })
    } finally {
      setSubmitting(false)
    }
  }

  const placeCustomOrder = async () => {
    setSubmitting(true)
    try {
      await onExecuteCombo({
        pod_id: 'pod-cio-manual',
        name: lang === 'en' ? 'Custom Hedged Basket' : lang === 'zh-TW' ? '自選多空對沖籃子' : '自选多空对冲篮子',
        thesis: 'Robinhood ticket multi-leg execution',
        direction: 'FOLLOW',
        notional_usd: amount,
        take_profit_pct: 10.0,
        stop_loss_pct: 4.5,
        legs: customLegs,
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <aside className="sticky-rail">
      {/* Robinhood Order Ticket Card */}
      <div className="order-ticket">
        <div className="ticket-tabs">
          <button type="button" className={`ticket-tab ${mode === 'smart' ? 'active' : ''}`} onClick={() => setMode('smart')}>
            {t(lang, 'ticketTabSmart')}
          </button>
          <button type="button" className={`ticket-tab ${mode === 'custom' ? 'active' : ''}`} onClick={() => setMode('custom')}>
            {t(lang, 'ticketTabCustom')}
          </button>
        </div>

        {mode === 'smart' ? (
          <div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                runSmartSolve(prompt)
              }}
            >
              <textarea
                className="rh-input"
                rows={2}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={t(lang, 'smartPlaceholder')}
                style={{ resize: 'none', marginBottom: 8 }}
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                {QUICK_IDEAS[lang].map((chip, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="pill-btn"
                    style={{ fontSize: '0.74rem', padding: '5px 10px' }}
                    onClick={() => runSmartSolve(chip)}
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <button type="submit" className="pill-btn" style={{ width: '100%', padding: '9px 14px', marginBottom: 12 }} disabled={solving}>
                {solving ? t(lang, 'smartSolving') : t(lang, 'smartSolveBtn')}
              </button>
            </form>

            {solved && (
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.93rem', marginBottom: 8 }}>
                  {lang === 'en'
                    ? solved.name
                    : lang === 'zh-TW'
                      ? solved.name_zh_tw || solved.name_zh || solved.name
                      : solved.name_zh || solved.name}
                </div>

                <div style={{ background: 'var(--panel)', borderRadius: 12, padding: '10px 12px', marginBottom: 12 }}>
                  {(solved.legs || []).map((l: ComboLeg, i: number) => (
                    <div
                      key={i}
                      className="mono"
                      style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', padding: '3px 0' }}
                    >
                      <span>
                        <strong className={l.side === 'LONG' ? 'up' : 'down'}>{l.side === 'LONG' ? '+' : '−'}{Math.round(l.weight * 100)}%</strong>{' '}
                        {l.symbol}
                      </span>
                      <span className="muted">{l.leverage || 2}x</span>
                    </div>
                  ))}
                </div>

                <div className="ticket-kv">
                  <span className="muted">{t(lang, 'crashCompareLabel')}</span>
                  <span className="mono" style={{ fontSize: '0.8rem' }}>
                    <span className="down">{fmtPct(solved.retail_vs_openhedge?.naked_worst_crash_pct ?? -25, 1)}</span>
                    {' → '}
                    <strong className="up">{fmtPct(solved.retail_vs_openhedge?.openhedge_worst_crash_pct ?? -1.5, 1)}</strong>
                  </span>
                </div>

                <div className="ticket-kv">
                  <span className="muted">{t(lang, 'netBeta')}</span>
                  <strong className="mono">{Number(solved.metrics?.net_beta ?? 0).toFixed(2)}x</strong>
                </div>
              </div>
            )}

            <div className="ticket-kv">
              <span className="muted">{t(lang, 'amountLabel')}</span>
              <input
                type="number"
                step={5000}
                min={5000}
                className="rh-input mono"
                style={{ width: 124, padding: '6px 10px', textAlign: 'right', fontWeight: 700 }}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--muted)', marginTop: 10 }}>
              <span>{t(lang, 'buyingPower')}</span>
              <span className="mono">${buyingPower.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
            </div>

            <button type="button" className="full-cta" disabled={submitting || !solved} onClick={placeSmartOrder}>
              {t(lang, 'placeOrderBtn')}
            </button>

            {solved && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, fontSize: '0.78rem' }}>
                <button
                  type="button"
                  style={{ border: 0, background: 'none', color: 'var(--ink-2)', cursor: 'pointer', padding: 0, fontWeight: 600 }}
                  onClick={() =>
                    onOpenBuilder({
                      name:
                        lang === 'en'
                          ? solved.name
                          : lang === 'zh-TW'
                            ? solved.name_zh_tw || solved.name_zh || solved.name
                            : solved.name_zh || solved.name,
                      thesis: solved.thesis,
                      legs: solved.legs,
                    })
                  }
                >
                  {t(lang, 'editInBuilderBtn')}
                </button>
                <button
                  type="button"
                  style={{ border: 0, background: 'none', color: 'var(--green)', cursor: 'pointer', padding: 0, fontWeight: 600 }}
                  onClick={() => {
                    downloadComboStrategyCardPng({
                      title:
                        lang === 'en'
                          ? solved.name
                          : lang === 'zh-TW'
                            ? solved.name_zh_tw || solved.name_zh || solved.name
                            : solved.name_zh || solved.name,
                      thesis: solved.thesis,
                      legs: solved.legs,
                      sharpe: solved.metrics?.sharpe_ratio,
                      netBeta: solved.metrics?.net_beta,
                      fundingApr: solved.metrics?.net_funding_annual_pct,
                      nakedCrashPct: solved.retail_vs_openhedge?.naked_worst_crash_pct,
                      hedgedCrashPct: solved.retail_vs_openhedge?.openhedge_worst_crash_pct,
                    })
                    onToast(lang === 'en' ? 'Downloaded PNG Card' : lang === 'zh-TW' ? '已下載高清戰報圖' : '已下载高清战报图')
                  }}
                >
                  {t(lang, 'posterBtn')} ↓
                </button>
              </div>
            )}
          </div>
        ) : (
          <div>
            {customLegs.map((l, idx) => (
              <div
                key={idx}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '64px 1fr 62px',
                  gap: 6,
                  marginBottom: 8,
                  alignItems: 'center',
                }}
              >
                <button
                  type="button"
                  className={`pill-btn ${l.side === 'LONG' ? 'pill-green' : 'pill-red'}`}
                  style={{ padding: '6px 8px', fontSize: '0.75rem' }}
                  onClick={() =>
                    setCustomLegs((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, side: item.side === 'LONG' ? 'SHORT' : 'LONG' } : item))
                    )
                  }
                >
                  {l.side}
                </button>
                <input
                  className="rh-input mono"
                  style={{ padding: '7px 10px', fontSize: '0.82rem' }}
                  value={l.symbol}
                  onChange={(e) =>
                    setCustomLegs((prev) => prev.map((item, i) => (i === idx ? { ...item, symbol: e.target.value } : item)))
                  }
                />
                <input
                  type="number"
                  className="rh-input mono"
                  style={{ padding: '7px 8px', fontSize: '0.8rem', textAlign: 'right' }}
                  value={Math.round(l.weight * 100)}
                  onChange={(e) =>
                    setCustomLegs((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, weight: Math.max(0.05, Number(e.target.value) / 100) } : item))
                    )
                  }
                />
              </div>
            ))}

            <div className="ticket-kv">
              <span className="muted">{t(lang, 'amountLabel')}</span>
              <input
                type="number"
                step={5000}
                className="rh-input mono"
                style={{ width: 124, padding: '6px 10px', textAlign: 'right', fontWeight: 700 }}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
              />
            </div>

            <button type="button" className="full-cta" disabled={submitting} onClick={placeCustomOrder}>
              {t(lang, 'deployComboBtn')}
            </button>
          </div>
        )}
      </div>

      {/* Robinhood Right-Rail Watchlist */}
      <div className="watchlist-box">
        <div style={{ padding: '0 20px 10px', fontWeight: 700, fontSize: '0.95rem', borderBottom: '1px solid var(--border)' }}>
          {t(lang, 'watchlistTitle')}
        </div>
        {watchlist.slice(0, 7).map((q: any) => (
          <div key={q.symbol} className="wl-item" onClick={() => onSelectSymbolChart(q.symbol)}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>{q.symbol.replace('xyz:', '')}</div>
              <div className="muted" style={{ fontSize: '0.72rem' }}>
                {q.symbol.startsWith('xyz:') ? '24/7 Perp' : 'Crypto'} · {fmtPct(q.funding_annual_pct, 0)}
              </div>
            </div>
            <MiniSparkline seed={q.symbol} changePct={q.change_24h_pct} width={60} height={24} />
            <div style={{ textAlign: 'right' }}>
              <div className="mono" style={{ fontWeight: 650, fontSize: '0.84rem' }}>
                ${Number(q.price).toLocaleString()}
              </div>
              <div
                className={`mono ${q.change_24h_pct >= 0 ? 'up' : 'down'}`}
                style={{ fontSize: '0.75rem', fontWeight: 700 }}
              >
                {fmtPct(q.change_24h_pct)}
              </div>
            </div>
          </div>
        ))}
      </div>
    </aside>
  )
}
