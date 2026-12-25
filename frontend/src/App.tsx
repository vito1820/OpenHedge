import React, { useCallback, useEffect, useState } from 'react'
import NumberFlow from '@number-flow/react'
import { Toaster, toast } from 'sonner'
import {
  Activity,
  ArrowLeftRight,
  Bot,
  BrainCircuit,
  Command as CommandIcon,
  Globe,
  KeyRound,
  Layers,
  Moon,
  Play,
  Shield,
  Sun,
  Trophy,
  XCircle,
} from 'lucide-react'
import { ComboStudio } from './components/ComboStudio'
import { FreeMeshView } from './components/FreeMeshView'
import { IntentDecoderLab } from './components/IntentDecoderLab'
import { MagicComboHero } from './components/MagicComboHero'
import { AgentOnboardingModal, CommandPaletteModal, LLMConfigModal } from './components/Modals'
import { PodLeaderboardTable } from './components/PodLeaderboardTable'
import { downloadComboStrategyCardPng } from './components/ShareCardExporter'
import { t } from './i18n'
import type { ComboLeg, IntentDossier, IntentPlaybook, Lang } from './types'

export const App: React.FC = () => {
  const [lang, setLang] = useState<Lang>('zh')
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
      // ignore transient network error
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
          `Epoch Cycle Complete: ${data.combos_deployed} Combos deployed · Internal Dark-Pool Crossed $${Number(
            data.internal_dark_pool_crossed_usd || 0
          ).toLocaleString()}`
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
      toast.success(`Switched Solo Fund Mandate: ${lang === 'zh' ? data.mandate.name_zh : data.mandate.name}`)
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
      toast.success(`Deployed ${data.name} ($${Number(data.notional_usd).toLocaleString()}) across ${data.legs.length} legs`)
      setTab('arena')
    } else {
      toast.error(data.error || 'Combo execution failed')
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
      toast.success(`Unwound Combo · Realized PnL: $${data.realized_pnl}`)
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
        note: '5-Slice Low-Impact OMS TWAP',
      }),
    })
    const data = await res.json()
    if (data.ok) {
      await loadAll()
      toast.success(`Armed 5-slice Sleeping-Agent TWAP on ${data.symbol} ($${notionalUsd.toLocaleString()})`)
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
      toast.success(`Solo CIO Desk now auto-${mode === 'COPY' ? 'copying' : 'fading'} ${leaderPodId} (25% scale)`)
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
      toast.success(`Decoded live positions of ${data.subject_name}`)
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

  const ribbonItems = [
    ...(markets?.xyz_equity_perps || []).slice(0, 6),
    ...(markets?.crypto_perps || []).slice(0, 4),
  ]

  return (
    <div>
      <Toaster position="bottom-right" richColors theme={theme} />

      {/* Sticky Top Cockpit Bar */}
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-cluster">
            <div className="brand-mark">OH</div>
            <div>
              <div className="brand-title">OpenHedge</div>
              <div className="brand-sub">
                <span className="live-dot" />
                {t(lang, 'brandSub')}
              </div>
            </div>
          </div>

          <nav className="nav-tabs">
            <button className={`nav-tab ${tab === 'arena' ? 'active' : ''}`} onClick={() => setTab('arena')}>
              <Trophy size={15} /> {t(lang, 'tabArena')}
            </button>
            <button
              className={`nav-tab ${tab === 'intent' ? 'active' : ''}`}
              onClick={() => {
                setExternalDossier(null)
                setTab('intent')
              }}
            >
              <BrainCircuit size={15} /> {t(lang, 'tabIntent')}
            </button>
            <button className={`nav-tab ${tab === 'studio' ? 'active' : ''}`} onClick={() => setTab('studio')}>
              <Layers size={15} /> {t(lang, 'tabStudio')}
            </button>
            <button className={`nav-tab ${tab === 'mesh' ? 'active' : ''}`} onClick={() => setTab('mesh')}>
              <Globe size={15} /> {t(lang, 'tabMesh')}
            </button>
          </nav>

          <div className="top-actions">
            <button className="btn btn-sm" onClick={() => setCmdOpen(true)} title="Command Palette (⌘K)">
              <CommandIcon size={13} /> <span className="kbd-badge">⌘K</span>
            </button>
            <button className="btn btn-sm" onClick={() => setLlmOpen(true)}>
              <KeyRound size={13} color={state?.llm_config?.configured ? 'var(--emerald)' : 'currentColor'} />
              {t(lang, 'apiKeyBtn')}
            </button>
            <button className="btn btn-sm" onClick={() => setAgentOpen(true)}>
              <Bot size={14} color="var(--accent)" />
              {t(lang, 'joinPodBtn')}
            </button>
            <button className="btn btn-sm" onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}>
              {lang === 'zh' ? 'EN' : '中文'}
            </button>
            <button className="btn btn-sm" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
              {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
            </button>
          </div>
        </div>
      </header>

      <main className="shell">
        {/* Live 24/7 Perps & Cross-Market Ticker Ribbon */}
        {ribbonItems.length > 0 && (
          <div className="ticker-ribbon">
            {ribbonItems.map((q: any) => (
              <div
                key={q.symbol}
                className="ticker-chip mono"
                onClick={() => {
                  setStudioDraft({
                    name: `${q.symbol.replace('xyz:', '')} Beta-Neutral Pair`,
                    thesis: `Isolate 24/7 ${q.symbol} move (${q.funding_annual_pct}% funding APR) hedged against xyz:XYZ100`,
                    legs: [
                      { symbol: q.symbol, side: 'LONG', weight: 0.5, leverage: 2 },
                      { symbol: 'xyz:XYZ100', side: 'SHORT', weight: 0.5, leverage: 2 },
                    ],
                  })
                  setTab('studio')
                }}
              >
                <strong>{q.symbol}</strong>
                <span>${Number(q.price).toLocaleString()}</span>
                <span className={q.change_24h_pct >= 0 ? 'text-up' : 'text-down'}>
                  {q.change_24h_pct >= 0 ? '+' : ''}
                  {q.change_24h_pct}%
                </span>
                <span style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>{q.funding_annual_pct}% APR</span>
              </div>
            ))}
          </div>
        )}

        {/* TAB 1: MASTER FUND & POD ARENA */}
        {tab === 'arena' && (
          <div>
            {/* 100x Instant Gratification Hero: 1-Sentence Idea -> Crash-Shielded Institutional Combo */}
            <MagicComboHero
              lang={lang}
              onDeploy={executeCombo}
              onOpenStudio={(draft) => {
                setStudioDraft(draft)
                setTab('studio')
              }}
              onToast={(msg) => notify(msg, 'success')}
            />

            {/* Non-HFT Solo Hedge Fund Mandate Bar + Run Cycle CTA */}
            <div
              className="bento-card"
              style={{
                padding: '13px 18px',
                marginBottom: 14,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-muted)', marginRight: 4 }}>
                  {lang === 'zh' ? '一人基金非高频流派 (Mandate):' : 'Solo Fund Mandate (Non-HFT):'}
                </span>
                {mandates.map((m: any) => (
                  <button
                    key={m.mandate_id}
                    type="button"
                    className={`btn btn-sm ${activeMandate === m.mandate_id ? 'btn-primary' : ''}`}
                    onClick={() => applyMandate(m.mandate_id)}
                    title={`${m.horizon} · ${m.philosophy}`}
                  >
                    {lang === 'zh' ? m.name_zh : m.name}
                  </button>
                ))}
              </div>

              <button className="btn btn-primary" disabled={cycling} onClick={runPodCycle}>
                <Play size={14} />
                {cycling ? t(lang, 'running') : t(lang, 'runCycle')}
              </button>
            </div>

            {/* 4 NumberFlow Rolling KPI Bento Cards */}
            <div className="bento-kpi-row">
              <div className="bento-card">
                <div className="kpi-label">
                  <span>{t(lang, 'masterNav')}</span>
                  <span className="badge badge-blue mono">Epoch #{fund?.epoch ?? 1}</span>
                </div>
                <div className="kpi-value mono">
                  $<NumberFlow value={fund?.fund_nav_usd ?? 1000000} format={{ maximumFractionDigits: 0 }} />
                </div>
                <div className="kpi-foot mono">
                  <span className={(fund?.total_pnl_usd ?? 0) >= 0 ? 'text-up' : 'text-down'}>
                    {(fund?.total_pnl_usd ?? 0) >= 0 ? '+' : ''}${Number(fund?.total_pnl_usd ?? 0).toLocaleString()} (
                    {(fund?.return_pct ?? 0) >= 0 ? '+' : ''}
                    {(fund?.return_pct ?? 0).toFixed(2)}%)
                  </span>
                  <span>· {pods.length} Active Pods</span>
                </div>
              </div>

              <div className="bento-card">
                <div className="kpi-label">
                  <span>{t(lang, 'netBeta')}</span>
                  <Shield size={14} color="var(--emerald)" />
                </div>
                <div className="kpi-value mono">
                  <NumberFlow value={fund?.portfolio_net_beta ?? 0} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />x
                </div>
                <div className="kpi-foot mono">
                  L ${((fund?.long_exposure_usd ?? 0) / 1000).toFixed(0)}K / S ${((fund?.short_exposure_usd ?? 0) / 1000).toFixed(0)}K
                </div>
              </div>

              <div className="bento-card">
                <div className="kpi-label">
                  <span>{t(lang, 'darkPoolSaved')}</span>
                  <ArrowLeftRight size={14} color="var(--accent)" />
                </div>
                <div className="kpi-value mono" style={{ color: 'var(--accent)' }}>
                  $<NumberFlow value={fund?.total_internal_crossed_usd ?? 0} format={{ maximumFractionDigits: 0 }} />
                </div>
                <div className="kpi-foot mono">
                  Saved <strong style={{ color: 'var(--emerald)' }}>${(fund?.total_dark_pool_savings_usd ?? 0).toFixed(2)}</strong> spread + fees
                </div>
              </div>

              <div className="bento-card">
                <div className="kpi-label">
                  <span>{t(lang, 'activeCombosKpi')}</span>
                  <Activity size={14} color="var(--indigo)" />
                </div>
                <div className="kpi-value mono">
                  <NumberFlow value={openCombos.length} /> <span style={{ fontSize: '0.95rem', color: 'var(--ink-muted)' }}>Combos</span>
                </div>
                <div className="kpi-foot mono">
                  {(state?.armed_oms_triggers || []).length} Sleeping-Agent OMS Triggers Armed
                </div>
              </div>
            </div>

            {/* 2-Column Arena Main Grid: Pod Leaderboard + Open Combos on Left; Dark-Pool Crossing & Game Feed on Right */}
            <div className="grid-main-2col">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="bento-card">
                  <div className="card-header">
                    <div>
                      <h2 className="card-title">{t(lang, 'podLeaderboard')}</h2>
                      <div className="card-subtitle">{t(lang, 'podLeaderboardSub')}</div>
                    </div>
                  </div>
                  <PodLeaderboardTable pods={pods} lang={lang} onFollowPod={followPod} onDecodePod={decodePodIntent} />
                </div>

                {/* Open Universal Combos */}
                <div className="bento-card">
                  <div className="card-header">
                    <div>
                      <h3 className="card-title">{t(lang, 'openCombosTitle')}</h3>
                      <div className="card-subtitle">Multi-leg positions monitored 24/7 by background Bracket OMS</div>
                    </div>
                    <button className="btn btn-sm btn-primary" onClick={() => setTab('studio')}>
                      + New Combo
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {openCombos.slice(0, 8).map((c: any) => (
                      <div
                        key={c.instance_id}
                        style={{
                          padding: '12px 14px',
                          borderRadius: 11,
                          background: 'var(--bg-subtle)',
                          border: '1px solid var(--border-hairline)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <div>
                            <strong style={{ fontSize: '0.9rem' }}>{c.name}</strong>{' '}
                            <span className="badge badge-neutral mono">{c.pod_id}</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }} className="mono">
                            <span style={{ fontSize: '0.84rem', fontWeight: 700 }}>
                              NAV {Number(c.current_nav).toFixed(2)} (
                              <span className={c.return_pct >= 0 ? 'text-up' : 'text-down'}>
                                {c.return_pct >= 0 ? '+' : ''}
                                {c.return_pct}%
                              </span>
                              )
                            </span>
                            <button
                              className="btn btn-sm"
                              onClick={() => {
                                downloadComboStrategyCardPng({
                                  title: c.name,
                                  thesis: c.thesis || 'Multi-leg cross-venue hedged synthetic position',
                                  legs: c.legs || [],
                                })
                                notify('Downloaded High-DPI Strategy Card PNG!')
                              }}
                              title="Download Shareable PNG Card"
                            >
                              PNG
                            </button>
                            <button className="btn btn-sm" onClick={() => closeCombo(c.instance_id)} title="Unwind all Combo legs">
                              <XCircle size={13} /> Unwind
                            </button>
                          </div>
                        </div>

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 6 }}>
                          {(c.legs || []).map((l: any, idx: number) => (
                            <span key={idx} className={`badge mono ${l.side === 'LONG' ? 'badge-up' : 'badge-down'}`}>
                              {l.side} {Math.round(l.weight * 100)}% {l.symbol} ({l.leverage}x)
                            </span>
                          ))}
                          <span className="badge badge-amber mono">
                            TP +{c.take_profit_pct}% / SL -{c.stop_loss_pct}%
                          </span>
                        </div>

                        {c.thesis && <div style={{ fontSize: '0.77rem', color: 'var(--ink-secondary)' }}>{c.thesis}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: Internal Dark-Pool Crosses + Shadow Rival Benchmark Bar */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="bento-card">
                  <div className="card-header">
                    <div>
                      <h3 className="card-title">{t(lang, 'darkPoolTitle')}</h3>
                      <div className="card-subtitle">{t(lang, 'darkPoolSub')}</div>
                    </div>
                  </div>

                  {(state?.internal_crosses || []).length > 0 && (
                    <div style={{ marginBottom: 14, display: 'flex', flexDirection: 'column', gap: 7 }}>
                      {(state?.internal_crosses || []).slice(0, 5).map((cx: any) => (
                        <div
                          key={cx.cross_id}
                          className="mono"
                          style={{
                            padding: '9px 11px',
                            borderRadius: 9,
                            background: 'color-mix(in srgb, var(--accent-soft) 45%, var(--bg-card))',
                            border: '1px solid var(--border-hairline)',
                            fontSize: '0.77rem',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                            <span>
                              ⚡ CROSSED ${Number(cx.crossed_usd).toLocaleString()} {cx.symbol}
                            </span>
                            <span style={{ color: 'var(--emerald)' }}>
                              Saved ${(Number(cx.saved_slippage_usd) + Number(cx.saved_fees_usd)).toFixed(2)}
                            </span>
                          </div>
                          <div style={{ color: 'var(--ink-secondary)', marginTop: 2 }}>
                            {cx.buyer_pod_id} (BUY) ⇄ {cx.seller_pod_id} (SELL) @ Mid ${cx.mid_price} (0.0 bps)
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 460, overflowY: 'auto' }}>
                    {(state?.arena_events || []).slice(0, 14).map((ev: any) => (
                      <div
                        key={ev.event_id}
                        style={{
                          padding: '9px 11px',
                          borderRadius: 9,
                          background: 'var(--bg-subtle)',
                          border: '1px solid var(--border-hairline)',
                          fontSize: '0.79rem',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                          <span
                            className={`badge ${
                              ev.event_kind === 'INTERNAL_CROSS'
                                ? 'badge-blue'
                                : ev.event_kind === 'EPOCH_REALLOC'
                                  ? 'badge-indigo'
                                  : ev.event_kind === 'MARGIN_CUT'
                                    ? 'badge-down'
                                    : 'badge-neutral'
                            }`}
                          >
                            {ev.event_kind}
                          </span>
                          <span className="mono" style={{ fontSize: '0.71rem', color: 'var(--ink-muted)' }}>
                            {new Date(ev.created_ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </span>
                        </div>
                        <div style={{ fontWeight: 600 }}>{ev.title}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)', marginTop: 2 }}>{ev.detail}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Quick Shadow Rival Benchmarks Card */}
                <div className="bento-card">
                  <div className="card-header" style={{ marginBottom: 10 }}>
                    <div>
                      <h3 className="card-title">Tracked Institutional & Whale Rivals</h3>
                      <div className="card-subtitle">Click any Rival to decode intent & Clone / Fade / Evolve</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {rivals.map((r: any) => (
                      <div
                        key={r.rival_id}
                        onClick={() => {
                          setSelectedRivalId(r.rival_id)
                          setExternalDossier(null)
                          setTab('intent')
                        }}
                        style={{
                          padding: '9px 12px',
                          borderRadius: 9,
                          background: 'var(--bg-subtle)',
                          border: '1px solid var(--border-hairline)',
                          cursor: 'pointer',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.84rem' }}>{r.name}</div>
                          <div style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                            {r.source_badge} · Crowding {r.crowding_score}/100
                          </div>
                        </div>
                        <div className="mono" style={{ textAlign: 'right' }}>
                          <div className={r.return_30d_pct >= 0 ? 'text-up' : 'text-down'}>
                            {r.return_30d_pct >= 0 ? '+' : ''}
                            {r.return_30d_pct}% (30d)
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--accent)' }}>Decode →</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: RIVAL TRACKER & BEHAVIORAL INTENT LAB */}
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
              toast.success(`Loaded "${pb.name}" into Combo Studio`)
            }}
            onToast={notify}
          />
        )}

        {/* TAB 3: UNIVERSAL COMBO STUDIO */}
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

        {/* TAB 4: 13-SOURCE FREE DATA MESH */}
        {tab === 'mesh' && (
          <FreeMeshView
            lang={lang}
            mesh={mesh}
            markets={markets}
            onLoadCarryCombo={(name, thesis, legs) => {
              setStudioDraft({ name, thesis, legs })
              setTab('studio')
              toast.success(`Loaded ${name} into Combo Studio`)
            }}
          />
        )}
      </main>

      {/* Modals: cmdk Command Palette, Local/Cloud LLM API Key, Agent SKILL.md Onboarding */}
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
          toast.success(`Updated Runtime Brain: ${st.provider} (${st.model})`)
        }}
      />

      <AgentOnboardingModal
        open={agentOpen}
        onClose={() => setAgentOpen(false)}
        onRegistered={(msg) => {
          loadAll()
          toast.success(msg || 'New External Agent Pod registered & funded!')
        }}
      />
    </div>
  )
}
