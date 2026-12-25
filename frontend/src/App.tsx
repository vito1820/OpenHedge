import React, { useCallback, useEffect, useState } from 'react'
import NumberFlow from '@number-flow/react'
import { Toaster, toast } from 'sonner'
import { ComboStudio } from './components/ComboStudio'
import { FreeMeshView } from './components/FreeMeshView'
import { IntentDecoderLab } from './components/IntentDecoderLab'
import { MagicComboHero } from './components/MagicComboHero'
import { AgentOnboardingModal, CommandPaletteModal, LLMConfigModal } from './components/Modals'
import { fmtSignedPct, fmtSignedUsd, PodLeaderboardTable } from './components/PodLeaderboardTable'
import { downloadComboStrategyCardPng } from './components/ShareCardExporter'
import type { ComboLeg, IntentDossier, IntentPlaybook, Lang } from './types'

export const App: React.FC = () => {
  const [lang, setLang] = useState<Lang>('en')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [tab, setTab] = useState<'arena' | 'intent' | 'studio' | 'mesh'>('arena')
  const [state, setState] = useState<any>(null)
  const [markets, setMarkets] = useState<any>(null)
  const [mesh, setMesh] = useState<any>(null)
  const [cycling, setCycling] = useState(false)
  const [activeMandate, setActiveMandate] = useState('all_weather_pod_shop')

  const [selectedRivalId, setSelectedRivalId] = useState('shadow-ai-macro')
  const [externalDossier, setExternalDossier] = useState<IntentDossier | null>(null)
  const [studioDraft, setStudioDraft] = useState<{ name: string; thesis: string; legs: ComboLeg[] } | null>(null)

  const [cmdOpen, setCmdOpen] = useState(false)
  const [llmOpen, setLlmOpen] = useState(false)
  const [agentOpen, setAgentOpen] = useState(false)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCmdOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const loadAll = useCallback(async () => {
    try {
      const [sRes, mRes] = await Promise.all([fetch('/api/state'), fetch('/api/markets')])
      const [sData, mData] = await Promise.all([sRes.json(), mRes.json()])
      setState(sData)
      setMarkets(mData)
    } catch {
      // ignore
    }
  }, [])

  const loadMesh = useCallback(async () => {
    try {
      const r = await fetch('/api/mesh')
      const d = await r.json()
      setMesh(d)
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    loadAll()
    loadMesh()
    const iv = setInterval(loadAll, 8000)
    return () => clearInterval(iv)
  }, [loadAll, loadMesh])

  const notify = (msg: string, kind: 'success' | 'error' = 'success') => {
    if (kind === 'error') toast.error(msg)
    else toast.success(msg)
  }

  const runPodCycle = async () => {
    setCycling(true)
    try {
      const res = await fetch('/api/arena/cycle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reallocate: true }),
      })
      const data = await res.json()
      await loadAll()
      if (data.ok) {
        toast.success(
          `Epoch settled: ${data.combos_deployed} books rebalanced · $${Number(data.internal_dark_pool_crossed_usd || 0).toLocaleString()} crossed @ 0.0 bps`
        )
      }
    } finally {
      setCycling(false)
    }
  }

  const applyMandate = async (mandateId: string) => {
    setActiveMandate(mandateId)
    const res = await fetch('/api/mandates/apply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mandate_id: mandateId }),
    })
    const data = await res.json()
    if (data.ok) {
      await loadAll()
      toast.success(`Mandate updated: ${lang === 'zh' ? data.mandate.name_zh : data.mandate.name}`)
    }
  }

  const executeCombo = async (payload: any) => {
    const res = await fetch('/api/combos/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = await res.json()
    if (data.ok) {
      await loadAll()
      toast.success(`Executed ${data.name} ($${Number(data.notional_usd).toLocaleString()})`)
      setTab('arena')
    } else {
      toast.error(data.error || 'Execution rejected')
    }
  }

  const closeCombo = async (instanceId: string) => {
    const res = await fetch('/api/combos/close', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ instance_id: instanceId }),
    })
    const data = await res.json()
    if (data.ok) {
      await loadAll()
      toast.success(`Unwound book · Realized ${fmtSignedUsd(data.realized_pnl, 2)}`)
    }
  }

  const armTwap = async (symbol: string, side: string, notionalUsd: number) => {
    const res = await fetch('/api/oms/arm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pod_id: 'pod-cio-manual',
        trigger_type: 'TWAP_SLICE',
        symbol,
        side,
        notional_usd: notionalUsd,
        slices: 5,
        interval_sec: 15,
        note: '5-Slice OMS TWAP',
      }),
    })
    const data = await res.json()
    if (data.ok) {
      await loadAll()
      toast.success(`Armed 5-slice TWAP on ${data.symbol} ($${notionalUsd.toLocaleString()})`)
    }
  }

  const followPod = async (leaderPodId: string, mode: 'COPY' | 'FADE') => {
    const res = await fetch('/api/pods/follow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ follower_pod_id: 'pod-cio-manual', leader_pod_id: leaderPodId, mode, scale_ratio: 0.25 }),
    })
    const data = await res.json()
    if (data.ok) {
      await loadAll()
      toast.success(`CIO Desk ${mode === 'COPY' ? 'mirroring' : 'inverting'} ${leaderPodId} at 25% weight`)
    }
  }

  const decodePodIntent = async (podId: string) => {
    const res = await fetch('/api/intent/infer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pod_id: podId }),
    })
    const data = await res.json()
    if (data.ok) {
      setExternalDossier(data)
      setTab('intent')
    }
  }

  const deployPlaybook = async (pb: IntentPlaybook) => {
    await executeCombo({
      pod_id: 'pod-cio-manual',
      name: pb.name,
      thesis: pb.thesis,
      direction: 'FOLLOW',
      notional_usd: 35000,
      take_profit_pct: pb.take_profit_pct,
      stop_loss_pct: pb.stop_loss_pct,
      legs: pb.legs,
    })
  }

  const fund = state?.fund
  const pods = state?.pods || []
  const rivals = state?.shadow_rivals || []
  const openCombos = (state?.combo_instances || []).filter((c: any) => c.status === 'OPEN')
  const presets = state?.preset_combos || []
  const mandates = state?.mandates || []

  const tapeQuotes = [
    ...(markets?.xyz_equity_perps || []).slice(0, 6),
    ...(markets?.crypto_perps || []).slice(0, 3),
  ]

  const longUsd = fund?.long_exposure_usd ?? 0
  const shortUsd = fund?.short_exposure_usd ?? 0
  const grossUsd = Math.max(1, longUsd + shortUsd)
  const longSharePct = Math.round((longUsd / grossUsd) * 100)

  return (
    <div>
      <Toaster position="bottom-right" theme={theme} />

      {/* Top Architectural Masthead — Flush hairline, underline tabs, zero rounded pill clutter */}
      <header className="masthead">
        <div className="frame masthead-inner">
          <div style={{ display: 'flex', alignItems: 'stretch', gap: 36 }}>
            <div className="brand-lockup">
              <span className="insignia" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="brand-name">OpenHedge</span>
              <span className="brand-divider">/</span>
              <span className="brand-tag">
                {lang === 'zh' ? '一人多策略自营基金台' : 'Multi-Pod Execution & Structuring'}
              </span>
            </div>

            <nav className="primary-nav">
              <button className={`nav-link ${tab === 'arena' ? 'active' : ''}`} onClick={() => setTab('arena')}>
                {lang === 'zh' ? '母基金账本' : 'Treasury & Pods'}
              </button>
              <button
                className={`nav-link ${tab === 'intent' ? 'active' : ''}`}
                onClick={() => {
                  setExternalDossier(null)
                  setTab('intent')
                }}
              >
                {lang === 'zh' ? '基准追踪与意图' : 'Rival Intelligence'}
              </button>
              <button className={`nav-link ${tab === 'studio' ? 'active' : ''}`} onClick={() => setTab('studio')}>
                {lang === 'zh' ? '多腿结构台' : 'Structurer'}
              </button>
              <button className={`nav-link ${tab === 'mesh' ? 'active' : ''}`} onClick={() => setTab('mesh')}>
                {lang === 'zh' ? '13 路市场矩阵' : 'Market Matrix (13)'}
              </button>
            </nav>
          </div>

          <div className="masthead-tools">
            <span className="live-indicator mono">
              <span className="live-dot" />
              24/7 L2
            </span>
            <button className="ctl ctl-xs mono" onClick={() => setCmdOpen(true)}>
              ⌘K
            </button>
            <button className="ctl ctl-xs" onClick={() => setAgentOpen(true)}>
              {lang === 'zh' ? '接入 Agent' : 'Agents'}
            </button>
            <button className="ctl ctl-xs" onClick={() => setLlmOpen(true)}>
              {state?.llm_config?.configured ? 'LLM ●' : 'LLM'}
            </button>
            <button className="ctl ctl-xs" onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}>
              {lang === 'zh' ? 'EN' : '中文'}
            </button>
            <button className="ctl ctl-xs" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
              {theme === 'light' ? 'Dark' : 'Light'}
            </button>
          </div>
        </div>
      </header>

      {/* Flush Monospace Market & Macro Tape */}
      <div className="market-tape mono">
        <div className="frame market-tape-inner">
          {tapeQuotes.map((q: any) => (
            <React.Fragment key={q.symbol}>
              <span
                className="tape-item"
                onClick={() => {
                  setStudioDraft({
                    name: `${q.symbol.replace('xyz:', '')} Beta-Neutral Pair`,
                    thesis: `Isolate 24/7 ${q.symbol} move (${q.funding_annual_pct}% APR) hedged against xyz:XYZ100`,
                    legs: [
                      { symbol: q.symbol, side: 'LONG', weight: 0.5, leverage: 2 },
                      { symbol: 'xyz:XYZ100', side: 'SHORT', weight: 0.5, leverage: 2 },
                    ],
                  })
                  setTab('studio')
                }}
              >
                <strong>{q.symbol}</strong>
                <span>{Number(q.price).toLocaleString()}</span>
                <span className={q.change_24h_pct >= 0 ? 'pos' : 'neg'}>{fmtSignedPct(q.change_24h_pct)}</span>
              </span>
              <span className="tape-sep">·</span>
            </React.Fragment>
          ))}
          {mesh?.macro_regime?.vix && (
            <>
              <span>
                <strong className="muted">VIX</strong> {mesh.macro_regime.vix.value}
              </span>
              <span className="tape-sep">·</span>
              <span>
                <strong className="muted">US10Y</strong> {mesh.macro_regime.us10y_yield?.value}%
              </span>
              <span className="tape-sep">·</span>
              <span>
                <strong className="muted">USD/JPY</strong> {mesh.global_fx?.USDJPY}
              </span>
            </>
          )}
        </div>
      </div>

      <main className="frame">
        {/* TAB 1: TREASURY & PODS */}
        {tab === 'arena' && (
          <div>
            {/* Asymmetric Editorial Hero Summary (BWM Observatory style — zero 4-box SaaS cards!) */}
            <section className="hero-ledger">
              <div className="hero-nav-col">
                <div className="eyebrow">
                  {lang === 'zh' ? `母基金总净值 · EPOCH ${fund?.epoch ?? 1}` : `MASTER TREASURY NAV · EPOCH ${fund?.epoch ?? 1}`}
                </div>
                <div className="hero-figure serif-num">
                  $<NumberFlow value={fund?.fund_nav_usd ?? 1000000} format={{ maximumFractionDigits: 0 }} />
                </div>
                <div className="mono" style={{ fontSize: '0.82rem' }}>
                  <span className={(fund?.total_pnl_usd ?? 0) >= 0 ? 'pos' : 'neg'}>
                    {fmtSignedUsd(fund?.total_pnl_usd ?? 0, 2)} ({fmtSignedPct(fund?.return_pct ?? 0)})
                  </span>
                  <span className="muted"> · {pods.length} pods active</span>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 18 }}>
                <div className="hero-metrics-grid">
                  <div className="metric-cell">
                    <div className="eyebrow">{lang === 'zh' ? '组合净 Beta' : 'PORTFOLIO NET BETA'}</div>
                    <div className="metric-val mono">
                      <NumberFlow value={fund?.portfolio_net_beta ?? 0} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />x
                    </div>
                    <div className="rail">
                      <i style={{ width: `${longSharePct}%`, background: 'var(--pos)' }} />
                    </div>
                    <div className="mono muted" style={{ fontSize: '0.72rem' }}>
                      L ${(longUsd / 1000).toFixed(0)}K / S ${(shortUsd / 1000).toFixed(0)}K
                    </div>
                  </div>

                  <div className="metric-cell">
                    <div className="eyebrow">{lang === 'zh' ? '内部交叉对冲额' : 'INTERNAL CROSSING'}</div>
                    <div className="metric-val mono">
                      $<NumberFlow value={fund?.total_internal_crossed_usd ?? 0} format={{ maximumFractionDigits: 0 }} />
                    </div>
                    <div className="mono pos" style={{ fontSize: '0.74rem' }}>
                      Saved ${(fund?.total_dark_pool_savings_usd ?? 0).toFixed(2)} @ 0.0 bps
                    </div>
                  </div>

                  <div className="metric-cell">
                    <div className="eyebrow">{lang === 'zh' ? '总敞口规模' : 'GROSS EXPOSURE'}</div>
                    <div className="metric-val mono">
                      ${((fund?.gross_exposure_usd ?? 0) / 1000).toFixed(1)}K
                    </div>
                    <div className="mono muted" style={{ fontSize: '0.73rem' }}>
                      {((fund?.gross_exposure_usd ?? 0) / Math.max(1, fund?.fund_nav_usd ?? 1000000)).toFixed(2)}x gross leverage
                    </div>
                  </div>

                  <div className="metric-cell">
                    <div className="eyebrow">{lang === 'zh' ? '在途合成结构 / OMS' : 'ACTIVE STRUCTURES'}</div>
                    <div className="metric-val mono">
                      {openCombos.length} <span className="muted" style={{ fontSize: '0.9rem', fontWeight: 400 }}>books</span>
                    </div>
                    <div className="mono muted" style={{ fontSize: '0.73rem' }}>
                      {(state?.armed_oms_triggers || []).length} conditional triggers
                    </div>
                  </div>
                </div>

                {/* Mandate Switcher & Epoch Rebalance Trigger on one clean hairline row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="eyebrow">{lang === 'zh' ? '非高频流派:' : 'MANDATE:'}</span>
                    <div className="seg-bar">
                      {mandates.map((m: any) => (
                        <button
                          key={m.mandate_id}
                          type="button"
                          className={activeMandate === m.mandate_id ? 'active' : ''}
                          onClick={() => applyMandate(m.mandate_id)}
                          title={`${m.horizon} — ${m.philosophy}`}
                        >
                          {lang === 'zh' ? m.name_zh : m.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button className="ctl ctl-solid" disabled={cycling} onClick={runPodCycle}>
                    {cycling
                      ? lang === 'zh'
                        ? '周期结算中...'
                        : 'Settling Epoch...'
                      : lang === 'zh'
                        ? '运行新一轮 Pod 撮合与分仓'
                        : 'Run Epoch & Internal Crossing'}
                  </button>
                </div>
              </div>
            </section>

            {/* Clean Command-Line Desk RFQ / Natural-Language Structuring Strip */}
            <MagicComboHero
              lang={lang}
              onDeploy={executeCombo}
              onOpenStudio={(draft) => {
                setStudioDraft(draft)
                setTab('studio')
              }}
              onToast={(msg) => notify(msg, 'success')}
            />

            {/* Main Asymmetric Two-Column Ledger */}
            <div className="workspace-split">
              {/* Left 65%: Pod Allocations Table + Open Multi-Leg Structures */}
              <div className="col-divider-right">
                <div className="section-block">
                  <div className="section-head">
                    <h2 className="section-title">
                      {lang === 'zh' ? '策略席位资金分配与基准利差 (Pod Allocations)' : 'Pod Capital Allocations & Benchmark Attribution'}
                    </h2>
                    <span className="section-note">
                      {lang === 'zh' ? '点击行展开底层多空腿持仓' : 'Click row to inspect underlying legs'}
                    </span>
                  </div>
                  <PodLeaderboardTable
                    pods={pods}
                    totalNav={fund?.fund_nav_usd ?? 1000000}
                    lang={lang}
                    onFollowPod={followPod}
                    onDecodePod={decodePodIntent}
                  />
                </div>

                <div className="section-block">
                  <div className="section-head">
                    <h3 className="section-title">
                      {lang === 'zh' ? '在途多腿合成账本 (Open Multi-Leg Books)' : 'Open Multi-Leg Synthetic Books'}
                    </h3>
                    <button className="ctl ctl-xs" onClick={() => setTab('studio')}>
                      {lang === 'zh' ? '新建结构 →' : 'New Structure →'}
                    </button>
                  </div>

                  <table className="ledger-table">
                    <thead>
                      <tr>
                        <th>{lang === 'zh' ? '合成结构 / 席位' : 'Book / Pod'}</th>
                        <th>{lang === 'zh' ? '多空腿配比' : 'Leg Weights'}</th>
                        <th className="num">NAV</th>
                        <th className="num">OMS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {openCombos.slice(0, 8).map((c: any) => (
                        <tr key={c.instance_id}>
                          <td style={{ minWidth: 180 }}>
                            <div style={{ fontWeight: 620 }}>{c.name}</div>
                            <div className="mono muted" style={{ fontSize: '0.72rem' }}>
                              {c.pod_id} · ${(c.notional_usd / 1000).toFixed(1)}K
                            </div>
                          </td>
                          <td>
                            <div className="leg-matrix mono">
                              {(c.legs || []).map((l: any, idx: number) => (
                                <span key={idx} className={`leg-token ${l.side === 'LONG' ? 'long' : 'short'}`}>
                                  <strong className={l.side === 'LONG' ? 'pos' : 'neg'}>
                                    {l.side === 'LONG' ? '+' : '−'}
                                    {Math.round(l.weight * 100)}%
                                  </strong>
                                  <span>{l.symbol}</span>
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="num mono" style={{ whiteSpace: 'nowrap' }}>
                            <div style={{ fontWeight: 600 }}>{Number(c.current_nav).toFixed(2)}</div>
                            <div className={c.return_pct >= 0 ? 'pos' : 'neg'} style={{ fontSize: '0.73rem' }}>
                              {fmtSignedPct(c.return_pct)}
                            </div>
                          </td>
                          <td className="num" style={{ whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'inline-flex', gap: 5 }}>
                              <button
                                className="ctl ctl-xs"
                                onClick={() => {
                                  downloadComboStrategyCardPng({
                                    title: c.name,
                                    thesis: c.thesis || 'Multi-leg synthetic structure',
                                    legs: c.legs || [],
                                  })
                                  notify('Exported PNG term sheet')
                                }}
                              >
                                PNG
                              </button>
                              <button className="ctl ctl-xs" onClick={() => closeCombo(c.instance_id)}>
                                {lang === 'zh' ? '平仓' : 'Close'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Right 35%: OMS Crossing Blotter + Institutional Shadow Duels */}
              <div>
                <div className="section-block">
                  <div className="section-head" style={{ marginBottom: 10 }}>
                    <h3 className="section-title">
                      {lang === 'zh' ? '内部交叉与执行流水 (OMS Blotter)' : 'Internal Crossing & OMS Blotter'}
                    </h3>
                    <span className="section-note mono">0.0 bps mid-cross</span>
                  </div>

                  {(state?.internal_crosses || []).slice(0, 4).map((cx: any) => (
                    <div key={cx.cross_id} className="blotter-cross mono">
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                        <span>
                          CROSS {cx.symbol} · ${Number(cx.crossed_usd).toLocaleString()}
                        </span>
                        <span className="pos">
                          +${(Number(cx.saved_slippage_usd) + Number(cx.saved_fees_usd)).toFixed(2)} saved
                        </span>
                      </div>
                      <div className="muted" style={{ fontSize: '0.72rem', marginTop: 2 }}>
                        {cx.buyer_pod_id} ⇄ {cx.seller_pod_id} @ {cx.mid_price}
                      </div>
                    </div>
                  ))}

                  <div style={{ maxHeight: 330, overflowY: 'auto' }}>
                    {(state?.arena_events || []).slice(0, 10).map((ev: any) => (
                      <div key={ev.event_id} className="blotter-row">
                        <div className="mono muted" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem' }}>
                          <span>{ev.event_kind}</span>
                          <span>
                            {new Date(ev.created_ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </span>
                        </div>
                        <div style={{ fontWeight: 560, marginTop: 1 }}>{ev.title}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="section-block">
                  <div className="section-head">
                    <h3 className="section-title">
                      {lang === 'zh' ? '外部机构影子基准 (Shadow Rivals)' : 'Institutional Shadow Benchmarks'}
                    </h3>
                    <span className="section-note">30d / Crowding</span>
                  </div>
                  <table className="ledger-table">
                    <tbody>
                      {rivals.map((r: any) => (
                        <tr
                          key={r.rival_id}
                          style={{ cursor: 'pointer' }}
                          onClick={() => {
                            setSelectedRivalId(r.rival_id)
                            setExternalDossier(null)
                            setTab('intent')
                          }}
                        >
                          <td>
                            <div style={{ fontWeight: 600 }}>{r.name}</div>
                            <div className="muted" style={{ fontSize: '0.72rem' }}>
                              {r.source_badge} · Crowd {r.crowding_score}/100
                            </div>
                          </td>
                          <td className="num mono">
                            <div className={r.return_30d_pct >= 0 ? 'pos' : 'neg'} style={{ fontWeight: 600 }}>
                              {fmtSignedPct(r.return_30d_pct)}
                            </div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--signal)' }}>Decode →</div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: RIVAL INTELLIGENCE */}
        {tab === 'intent' && (
          <IntentDecoderLab
            lang={lang}
            rivals={rivals}
            selectedRivalId={selectedRivalId}
            onSelectRival={(id) => {
              setExternalDossier(null)
              setSelectedRivalId(id)
            }}
            externalDossier={externalDossier}
            onDeployPlaybook={deployPlaybook}
            onOpenInStudio={(pb) => {
              setStudioDraft({ name: pb.name, thesis: pb.thesis, legs: pb.legs })
              setTab('studio')
            }}
            onToast={notify}
          />
        )}

        {/* TAB 3: MULTI-LEG STRUCTURER */}
        {tab === 'studio' && (
          <ComboStudio
            lang={lang}
            presets={presets}
            initialDraft={studioDraft}
            onExecuteCombo={executeCombo}
            onArmTwap={armTwap}
            onToast={notify}
          />
        )}

        {/* TAB 4: 13-FEED MARKET MATRIX */}
        {tab === 'mesh' && (
          <FreeMeshView
            lang={lang}
            mesh={mesh}
            markets={markets}
            onLoadCarryCombo={(name, thesis, legs) => {
              setStudioDraft({ name, thesis, legs })
              setTab('studio')
            }}
          />
        )}
      </main>

      <CommandPaletteModal
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        rivals={rivals}
        presets={presets}
        onSelectTab={setTab}
        onDecodeRival={(rid) => {
          setSelectedRivalId(rid)
          setExternalDossier(null)
          setTab('intent')
        }}
        onLoadPreset={(p) => {
          setStudioDraft({ name: p.name, thesis: p.thesis, legs: p.legs })
          setTab('studio')
        }}
        onRunCycle={runPodCycle}
      />

      <LLMConfigModal
        open={llmOpen}
        onClose={() => setLlmOpen(false)}
        current={state?.llm_config}
        onSaved={(st) => {
          loadAll()
          toast.success(`Model endpoint updated: ${st.model}`)
        }}
      />

      <AgentOnboardingModal
        open={agentOpen}
        onClose={() => setAgentOpen(false)}
        onRegistered={(msg) => {
          loadAll()
          toast.success(msg || 'External pod registered.')
        }}
      />
    </div>
  )
}
