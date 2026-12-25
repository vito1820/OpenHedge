import React, { useState } from 'react'
import { Download, Rocket, ShieldCheck, SlidersHorizontal, Sparkles } from 'lucide-react'
import type { ComboLeg, Lang } from '../types'
import { downloadComboStrategyCardPng } from './ShareCardExporter'

const QUICK_IDEAS = {
  zh: [
    '看好 AI 算力和英伟达，但怕美股大盘突然暴跌把我带崩',
    '想抄底比特币 BTC，又怕周末再来一根大阴线插针爆仓',
    '不赌涨跌方向，帮我配一套躺赚 24/7 永续资金费率的收租组合',
    '怕日元加息或美债暴雷，帮我配一套防宏观黑天鹅危机保护伞',
  ],
  en: [
    'Bullish AI silicon & NVDA, but protect me if Nasdaq crashes',
    'Buy the Bitcoin dip with weekend flash-crash & tail protection',
    'Zero directional bet: harvest 24/7 delta-neutral perp funding yield',
    'Protect against Yen carry unwind, rate spike & macro black swans',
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
    const q = ideaText.trim() || QUICK_IDEAS[lang][0]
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
    <div
      className="bento-card"
      style={{
        marginBottom: 16,
        background: 'linear-gradient(135deg, color-mix(in srgb, var(--accent-soft) 40%, var(--bg-card)) 0%, var(--bg-card) 65%)',
        borderColor: 'color-mix(in srgb, var(--accent) 32%, var(--border-hairline))',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={18} color="var(--accent)" />
          <strong style={{ fontSize: '0.96rem' }}>
            {lang === 'zh'
              ? '一句话万物对冲编译器 —— 说出你的市场直觉或担忧，1 秒生成华尔街级防崩组合'
              : '1-Sentence Everything-Hedge Compiler — Turn any hunch or macro worry into a crash-shielded Combo'}
          </strong>
        </div>
        <span className="badge badge-blue">Instant β=0 & Tail-Shield Solver</span>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          compileIdea(prompt)
        }}
        style={{ display: 'flex', gap: 8, marginBottom: 10 }}
      >
        <input
          className="input-field"
          style={{ fontSize: '0.9rem', padding: '10px 14px' }}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={
            lang === 'zh'
              ? '输入任意想法或股票/币种，例如：看好 NVDA 和 COIN，但怕大盘回调和宏观黑天鹅...'
              : 'Type any market view or tickers, e.g.: Long NVDA & COIN, hedged against Nasdaq & macro crash...'
          }
        />
        <button type="submit" className="btn btn-primary" disabled={loading} style={{ padding: '0 18px' }}>
          <Sparkles size={15} />
          {loading ? (lang === 'zh' ? '定量求解中...' : 'Solving...') : lang === 'zh' ? '一键生成对冲方案' : 'Compile Hedged Combo'}
        </button>
      </form>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {QUICK_IDEAS[lang].map((idea, idx) => (
          <button key={idx} type="button" className="btn btn-sm" onClick={() => compileIdea(idea)}>
            {idea}
          </button>
        ))}
      </div>

      {result && (
        <div
          style={{
            marginTop: 14,
            padding: 15,
            borderRadius: 12,
            background: 'var(--bg-card)',
            border: '1px solid var(--border-hairline)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 10 }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: '1.02rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                {lang === 'zh' ? result.name_zh : result.name}
                <span className="badge badge-up mono">Net β {result.metrics?.net_beta ?? 0}x</span>
                <span className="badge badge-indigo mono">Sharpe {result.metrics?.sharpe_ratio ?? 1.8}</span>
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 3 }}>{result.thesis}</div>
            </div>

            {/* Dramatic Retail vs OpenHedge Survival Comparison Pill */}
            <div
              className="mono"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '8px 13px',
                borderRadius: 10,
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-hairline)',
                fontSize: '0.78rem',
              }}
            >
              <div>
                <div style={{ color: 'var(--ink-muted)', fontSize: '0.69rem' }}>
                  {lang === 'zh' ? `散户裸买 ${result.retail_vs_openhedge.naked_symbol} 极端暴跌` : `Naked ${result.retail_vs_openhedge.naked_symbol} Crash`}
                </div>
                <strong className="text-down">{result.retail_vs_openhedge.naked_worst_crash_pct}%</strong>
              </div>
              <span style={{ color: 'var(--ink-muted)' }}>→</span>
              <div>
                <div style={{ color: 'var(--ink-muted)', fontSize: '0.69rem' }}>
                  {lang === 'zh' ? 'OpenHedge 对冲后极端回撤' : 'Your Shielded Combo'}
                </div>
                <strong className="text-up">
                  {result.retail_vs_openhedge.openhedge_worst_crash_pct >= 0 ? '+' : ''}
                  {result.retail_vs_openhedge.openhedge_worst_crash_pct}%
                </strong>
              </div>
              <span className="badge badge-up">
                <ShieldCheck size={12} /> +{result.retail_vs_openhedge.crash_protection_gain_pct}% Protected
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {(result.legs || []).map((l: ComboLeg, i: number) => (
                <span key={i} className={`badge mono ${l.side === 'LONG' ? 'badge-up' : 'badge-down'}`} style={{ padding: '4px 10px' }}>
                  {l.side} {Math.round(l.weight * 100)}% {l.symbol} ({l.leverage || 2}x)
                </span>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-sm btn-primary"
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
                <Rocket size={13} /> {lang === 'zh' ? '立即下单 ($50K)' : 'Deploy ($50K)'}
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onOpenStudio({ name: result.name, thesis: result.thesis, legs: result.legs })}
              >
                <SlidersHorizontal size={13} /> {lang === 'zh' ? '进工作台微调' : 'Customize'}
              </button>
              <button
                type="button"
                className="btn btn-sm"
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
                  onToast(lang === 'zh' ? '已生成高清策略战报卡片 PNG！' : 'Downloaded High-DPI Strategy Poster PNG!')
                }}
              >
                <Download size={13} /> {lang === 'zh' ? '导出战报海报' : 'Share PNG Card'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
