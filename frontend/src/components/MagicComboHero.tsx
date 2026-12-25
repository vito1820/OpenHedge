import React, { useState } from 'react'
import type { ComboLeg, Lang } from '../types'
import { fmtSignedPct } from './PodLeaderboardTable'
import { downloadComboStrategyCardPng } from './ShareCardExporter'

const DESK_TEMPLATES = {
  zh: [
    '做多 AI 算力与 NVDA，剥离纳指大盘暴跌 Beta',
    '逢低配置 BTC，叠加黄金与预测市场防周末闪崩保护',
    '零方向敞口：收割 24/7 永续正负资金费率利差',
    '日元套息平仓与美债收益率飙升宏观尾部对冲',
  ],
  en: [
    'Long AI silicon & NVDA, strip out Nasdaq market beta',
    'Accumulate BTC with 24/7 Gold & Polymarket tail protection',
    'Market-neutral: harvest 24/7 perpetual funding rate carry',
    'Hedge against Yen carry unwind & Treasury rate shock',
  ],
}

export const MagicComboHero: React.FC<{
  lang: Lang
  onDeploy: (payload: any) => Promise<void>
  onOpenStudio: (draft: { name: string; thesis: string; legs: ComboLeg[] }) => void
  onToast: (msg: string) => void
}> = ({ lang, onDeploy, onOpenStudio, onToast }) => {
  const [prompt, setPrompt] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<any>(null)

  const compileIdea = async (ideaText: string) => {
    const q = ideaText.trim() || DESK_TEMPLATES[lang][0]
    setPrompt(q)
    setLoading(true)
    try {
      const res = await fetch('/api/combos/magic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: q, notional_usd: 50000 }),
      })
      const data = await res.json()
      if (data.ok) setResult(data)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="rfq-strip">
      <form
        className="rfq-row"
        onSubmit={(e) => {
          e.preventDefault()
          compileIdea(prompt)
        }}
      >
        <span className="eyebrow mono" style={{ color: 'var(--ink)' }}>
          {lang === 'zh' ? '结构化询价 / RFQ' : 'STRUCTURER RFQ'}
        </span>
        <input
          className="field"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={
            lang === 'zh'
              ? '输入交易观点或持仓担忧（例如：看好 NVDA 与 COIN，但需剥离纳指回调与宏观尾部风险）...'
              : 'Express view or risk constraint (e.g. Long NVDA & COIN, neutralize Nasdaq beta & macro tail risk)...'
          }
        />
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="submit" className="ctl ctl-solid" disabled={loading}>
            {loading ? (lang === 'zh' ? '求解中...' : 'Solving...') : lang === 'zh' ? '求解对冲结构' : 'Structure Book'}
          </button>
          {result && (
            <button type="button" className="ctl" onClick={() => setResult(null)}>
              {lang === 'zh' ? '收起' : 'Clear'}
            </button>
          )}
        </div>
      </form>

      <div className="rfq-presets">
        <span>{lang === 'zh' ? '常用机构模板:' : 'Templates:'}</span>
        {DESK_TEMPLATES[lang].map((idea, idx) => (
          <button key={idx} type="button" className="rfq-preset-link" onClick={() => compileIdea(idea)}>
            {idea}
          </button>
        ))}
      </div>

      {result && (
        <div className="term-sheet">
          <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: 24, alignItems: 'start' }}>
            <div>
              <div className="eyebrow">{lang === 'zh' ? '已求解多腿合成方案' : 'INDICATIVE MULTI-LEG TERM SHEET'}</div>
              <div style={{ fontSize: '1.05rem', fontWeight: 660, margin: '4px 0' }}>
                {lang === 'zh' ? result.name_zh : result.name}
              </div>
              <p className="muted" style={{ margin: '0 0 12px', fontSize: '0.8rem' }}>
                {result.thesis}
              </p>

              <div className="leg-matrix mono" style={{ marginBottom: 14 }}>
                {(result.legs || []).map((l: ComboLeg, i: number) => (
                  <span key={i} className={`leg-token ${l.side === 'LONG' ? 'long' : 'short'}`}>
                    <strong className={l.side === 'LONG' ? 'pos' : 'neg'}>
                      {l.side === 'LONG' ? '+' : '−'}
                      {Math.round(l.weight * 100)}%
                    </strong>
                    <span>{l.symbol}</span>
                    <span className="muted">{l.leverage || 2}x</span>
                  </span>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="ctl ctl-signal"
                  onClick={() =>
                    onDeploy({
                      pod_id: 'pod-cio-manual',
                      name: lang === 'zh' ? result.name_zh : result.name,
                      thesis: result.thesis,
                      direction: 'FOLLOW',
                      notional_usd: 50000,
                      take_profit_pct: 11.0,
                      stop_loss_pct: 4.0,
                      legs: result.legs,
                    })
                  }
                >
                  {lang === 'zh' ? '执行建仓 ($50,000)' : 'Execute Structure ($50,000)'}
                </button>
                <button
                  type="button"
                  className="ctl"
                  onClick={() => onOpenStudio({ name: result.name, thesis: result.thesis, legs: result.legs })}
                >
                  {lang === 'zh' ? '转入工作台微调' : 'Open in Structurer'}
                </button>
                <button
                  type="button"
                  className="ctl"
                  onClick={() => {
                    downloadComboStrategyCardPng({
                      title: result.name,
                      thesis: result.thesis,
                      legs: result.legs,
                      sharpe: result.metrics?.sharpe_ratio,
                      netBeta: result.metrics?.net_beta,
                      fundingApr: result.metrics?.net_funding_annual_pct,
                      nakedCrashPct: result.retail_vs_openhedge?.naked_worst_crash_pct,
                      hedgedCrashPct: result.retail_vs_openhedge?.openhedge_worst_crash_pct,
                    })
                    onToast(lang === 'zh' ? '已导出高清条款图 (PNG)' : 'Exported Term Sheet PNG')
                  }}
                >
                  {lang === 'zh' ? '导出条款单 PNG' : 'Export PNG'}
                </button>
              </div>
            </div>

            <table className="ledger-table mono" style={{ background: 'var(--paper)', border: '1px solid var(--line)' }}>
              <thead>
                <tr>
                  <th>{lang === 'zh' ? '风险指标' : 'Risk Metric'}</th>
                  <th className="num">{lang === 'zh' ? `裸多 ${result.retail_vs_openhedge.naked_symbol}` : `Unhedged ${result.retail_vs_openhedge.naked_symbol}`}</th>
                  <th className="num">{lang === 'zh' ? '对冲后结构' : 'Hedged Book'}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Portfolio Net Beta</td>
                  <td className="num muted">2.00x</td>
                  <td className="num" style={{ fontWeight: 600 }}>{Number(result.metrics?.net_beta ?? 0).toFixed(2)}x</td>
                </tr>
                <tr>
                  <td>Worst Macro Stress Scenario</td>
                  <td className="num neg">{fmtSignedPct(result.retail_vs_openhedge.naked_worst_crash_pct)}</td>
                  <td className="num pos" style={{ fontWeight: 600 }}>{fmtSignedPct(result.retail_vs_openhedge.openhedge_worst_crash_pct)}</td>
                </tr>
                <tr>
                  <td>60d Historical Sharpe / Carry</td>
                  <td className="num muted">—</td>
                  <td className="num">
                    {result.metrics?.sharpe_ratio ?? '1.4'} / {fmtSignedPct(result.metrics?.net_funding_annual_pct ?? 0, 1)} APR
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}
