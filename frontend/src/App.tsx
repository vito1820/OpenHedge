import React, { useCallback, useEffect, useState } from 'react'
import NumberFlow from '@number-flow/react'
import { Toaster, toast } from 'sonner'
import { ComboStudio } from './components/ComboStudio'
import { FreeMeshView } from './components/FreeMeshView'
import { IntentDecoderLab } from './components/IntentDecoderLab'
import { AgentOnboardingModal, CommandPaletteModal, DataProvidersModal, LLMConfigModal } from './components/Modals'
import { fmtPct, OrderTicketRail } from './components/OrderTicketRail'
import { HeroScrubChart, MiniSparkline, type TimePoint } from './components/RobinhoodCharts'
import { downloadComboStrategyCardPng } from './components/ShareCardExporter'
import { localizeMandate, localizePod, localizeRival, t } from './i18n'
import type { ComboLeg, DataProviderItem, IntentDossier, IntentPlaybook, Lang, PodItem, SmartSignalItem } from './types'

function fmtSignedMoney(v: number, digits = 2): string {
  const abs = Math.abs(v).toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits })
  return v > 0 ? `+$${abs}` : v < 0 ? `−$${abs}` : `$0.00`
}

export const App: React.FC = () => {
  const [lang, setLang] = useState<Lang>('zh-TW')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [tab, setTab] = useState<'arena' | 'intent' | 'studio' | 'mesh'>('arena')
  const [state, setState] = useState<any>(null)
  const [markets, setMarkets] = useState<any>(null)
  const [mesh, setMesh] = useState<any>(null)
  const [smartSignals, setSmartSignals] = useState<SmartSignalItem[]>([])
  const [dataProviders, setDataProviders] = useState<DataProviderItem[]>([])
  const [homeSmartCat, setHomeSmartCat] = useState<'all' | 'congress' | 'insider' | '13f' | 'whale'>('all')
  const [injectedTicketRecipe, setInjectedTicketRecipe] = useState<{
    name: string
    name_zh_tw?: string
    name_zh?: string
    thesis: string
    legs: ComboLeg[]
  } | null>(null)
  const [cycling, setCycling] = useState(false)
  const [activeMandate, setActiveMandate] = useState('all_weather_pod_shop')

  // Robinhood Hero Scrubbing Chart state
  const [chartRange, setChartRange] = useState<'1D' | '1W' | '1M' | '3M' | '1Y'>('1M')
  const [chartSymbol, setChartSymbol] = useState<string>('')
  const [chartSeries, setChartSeries] = useState<TimePoint[]>([])
  const [scrubPoint, setScrubPoint] = useState<TimePoint | null>(null)
  const [expandedPodId, setExpandedPodId] = useState<string | null>(null)

  const [selectedRivalId, setSelectedRivalId] = useState('shadow-ai-macro')
  const [externalDossier, setExternalDossier] = useState<IntentDossier | null>(null)
  const [studioDraft, setStudioDraft] = useState<{ name: string; thesis: string; legs: ComboLeg[] } | null>(null)

  const [cmdOpen, setCmdOpen] = useState(false)
  const [llmOpen, setLlmOpen] = useState(false)
  const [agentOpen, setAgentOpen] = useState(false)
  const [providersOpen, setProvidersOpen] = useState(false)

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

  const loadChart = useCallback(async () => {
    try {
      const q = `/api/chart?range=${chartRange}${chartSymbol ? `&symbol=${encodeURIComponent(chartSymbol)}` : ''}`
      const res = await fetch(q)
      const data = await res.json()
      if (data.ok && Array.isArray(data.series)) setChartSeries(data.series)
    } catch {
      // ignore
    }
  }, [chartRange, chartSymbol])

  const loadSmartTape = useCallback(async () => {
    try {
      const res = await fetch('/api/smart-tape')
      const data = await res.json()
      if (data.ok) {
        setSmartSignals(data.signals || [])
        setDataProviders(data.providers?.providers || [])
      }
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    loadAll()
    loadSmartTape()
    fetch('/api/mesh')
      .then((r) => r.json())
      .then(setMesh)
      .catch(() => {})
    const iv = setInterval(loadAll, 8000)
    return () => clearInterval(iv)
  }, [loadAll, loadSmartTape])

  useEffect(() => {
    loadChart()
  }, [loadChart, state?.fund?.fund_nav_usd])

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
      await loadChart()
      if (data.ok) {
        toast.success(
          lang === 'en'
            ? `Rebalanced ${data.combos_deployed} pods · Crossed $${Number(data.internal_dark_pool_crossed_usd || 0).toLocaleString()} @ 0 bps`
            : `已完成 ${data.combos_deployed} 個席位調倉 · 內部零滑點對沖 $${Number(data.internal_dark_pool_crossed_usd || 0).toLocaleString()}`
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
      toast.success(localizeMandate(mandateId, data.mandate.name, lang))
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
      await loadChart()
      toast.success(
        lang === 'en'
          ? `Order filled: ${data.name} ($${Number(data.notional_usd).toLocaleString()})`
          : lang === 'zh-TW'
            ? `訂單已成交：${data.name} ($${Number(data.notional_usd).toLocaleString()})`
            : `订单已成交：${data.name} ($${Number(data.notional_usd).toLocaleString()})`
      )
      setTab('arena')
    } else {
      toast.error(data.error || 'Order failed')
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
      toast.success(`${fmtSignedMoney(data.realized_pnl)}`)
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
      }),
    })
    const data = await res.json()
    if (data.ok) {
      await loadAll()
      toast.success(`TWAP: ${data.symbol} ($${notionalUsd.toLocaleString()})`)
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
      toast.success(
        lang === 'en'
          ? `Now ${mode === 'COPY' ? 'copying' : 'fading'} ${leaderPodId} (25%)`
          : lang === 'zh-TW'
            ? `已開啟${mode === 'COPY' ? '自動跟單' : '反向狙擊'} (25% 比例)`
            : `已开启${mode === 'COPY' ? '自动跟单' : '反向狙击'} (25% 比例)`
      )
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

  const fund = state?.fund
  const pods: PodItem[] = state?.pods || []
  const rivals = state?.shadow_rivals || []
  const openCombos = (state?.combo_instances || []).filter((c: any) => c.status === 'OPEN')
  const presets = state?.preset_combos || []
  const mandates = state?.mandates || []

  const watchlist = [
    ...(markets?.xyz_equity_perps || []).slice(0, 5),
    ...(markets?.crypto_perps || []).slice(0, 3),
  ]

  const manualPod = pods.find((p) => p.pod_id === 'pod-cio-manual')
  const buyingPower = (manualPod?.cash_balance ?? 80000) + (fund?.unallocated_cash ?? 0)

  // Compute live scrubbing values for Robinhood Hero Chart
  const liveTopVal = chartSymbol
    ? chartSeries[chartSeries.length - 1]?.v ?? 0
    : fund?.fund_nav_usd ?? 1000000
  const baseVal = chartSeries[0]?.v ?? liveTopVal
  const activeVal = scrubPoint ? scrubPoint.v : liveTopVal
  const deltaVal = chartSymbol ? activeVal - baseVal : scrubPoint ? activeVal - baseVal : fund?.total_pnl_usd ?? activeVal - baseVal
  const deltaPct = baseVal > 0 ? (deltaVal / baseVal) * 100 : 0
  const isChartUp = deltaVal >= 0

  return (
    <div>
      <Toaster position="bottom-right" theme={theme} />

      {/* Minimal Robinhood Top Navigation (Pure Wordmark, Zero Logo Mark) */}
      <header className="rh-nav">
        <div className="rh-nav-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 40 }}>
            <div
              className="wordmark"
              onClick={() => {
                setChartSymbol('')
                setTab('arena')
              }}
            >
              OpenHedge
            </div>

            <nav className="rh-links">
              <button className={`rh-link ${tab === 'arena' ? 'active' : ''}`} onClick={() => setTab('arena')}>
                {t(lang, 'navPortfolio')}
              </button>
              <button
                className={`rh-link ${tab === 'intent' ? 'active' : ''}`}
                onClick={() => {
                  setExternalDossier(null)
                  setTab('intent')
                }}
              >
                {t(lang, 'navRivals')}
              </button>
              <button className={`rh-link ${tab === 'studio' ? 'active' : ''}`} onClick={() => setTab('studio')}>
                {t(lang, 'navBuilder')}
              </button>
              <button className={`rh-link ${tab === 'mesh' ? 'active' : ''}`} onClick={() => setTab('mesh')}>
                {t(lang, 'navMarkets')}
              </button>
            </nav>
          </div>

          <div className="rh-actions">
            <button className="pill-btn mono" onClick={() => setCmdOpen(true)}>
              ⌘K
            </button>
            <button className="pill-btn" onClick={() => setProvidersOpen(true)}>
              {t(lang, 'btnDataFeeds')}
            </button>
            <button className="pill-btn" onClick={() => setAgentOpen(true)}>
              {t(lang, 'btnAgents')}
            </button>
            <button className="pill-btn" onClick={() => setLlmOpen(true)}>
              {t(lang, 'btnModel')}
            </button>

            <div className="rev-seg">
              <button type="button" className={lang === 'zh-TW' ? 'active' : ''} onClick={() => setLang('zh-TW')}>
                繁體
              </button>
              <button type="button" className={lang === 'zh-CN' ? 'active' : ''} onClick={() => setLang('zh-CN')}>
                简体
              </button>
              <button type="button" className={lang === 'en' ? 'active' : ''} onClick={() => setLang('en')}>
                EN
              </button>
            </div>

            <button className="pill-btn" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
              {theme === 'light' ? t(lang, 'themeDark') : t(lang, 'themeLight')}
            </button>
          </div>
        </div>
      </header>

      {/* TAB 1: PORTFOLIO (Iconic Robinhood 2-Column Layout) */}
      {tab === 'arena' && (
        <div className="rh-container">
          <div>
            {chartSymbol && (
              <button
                type="button"
                className="pill-btn"
                style={{ marginBottom: 10 }}
                onClick={() => setChartSymbol('')}
              >
                {t(lang, 'backToFund')}
              </button>
            )}

            {chartSymbol && <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--ink-2)' }}>{chartSymbol}</div>}

            {/* Giant Sans-Serif Robinhood Portfolio Balance */}
            <div className="hero-balance">
              $<NumberFlow value={activeVal} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
            </div>

            <div className="hero-delta">
              <span className={isChartUp ? 'up' : 'down'}>
                {fmtSignedMoney(deltaVal)} ({fmtPct(deltaPct)})
              </span>
              <span className="muted">
                {scrubPoint
                  ? new Date(scrubPoint.t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                  : chartRange === '1D'
                    ? t(lang, 'todayGain')
                    : t(lang, 'periodGain')}
              </span>
            </div>

            {/* Interactive Scrubbing Robinhood SVG Line Chart */}
            <HeroScrubChart series={chartSeries} isUp={isChartUp} onScrub={setScrubPoint} />

            {/* Timeframe Range Pills + Revolut Mandate Switcher */}
            <div className="range-bar" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 4 }}>
                {(['1D', '1W', '1M', '3M', '1Y'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`range-btn ${chartRange === r ? 'active' : ''}`}
                    onClick={() => setChartRange(r)}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <div className="rev-seg">
                  {mandates.map((m: any) => (
                    <button
                      key={m.mandate_id}
                      type="button"
                      className={activeMandate === m.mandate_id ? 'active' : ''}
                      onClick={() => applyMandate(m.mandate_id)}
                    >
                      {localizeMandate(m.mandate_id, m.name, lang)}
                    </button>
                  ))}
                </div>
                <button type="button" className="pill-btn pill-cta" disabled={cycling} onClick={runPodCycle}>
                  {cycling ? t(lang, 'btnRunning') : t(lang, 'btnRunEpoch')}
                </button>
              </div>
            </div>

            {/* Revolut Soft Matte Metrics Strip */}
            <div className="stat-strip">
              <div className="stat-tile">
                <div className="stat-label">{t(lang, 'buyingPower')}</div>
                <div className="stat-num mono">${(buyingPower / 1000).toFixed(1)}K</div>
                <div className="stat-sub">{pods.length} {t(lang, 'podsCountSuffix')}</div>
              </div>
              <div className="stat-tile">
                <div className="stat-label">{t(lang, 'netBeta')}</div>
                <div className="stat-num mono">{Number(fund?.portfolio_net_beta ?? 0).toFixed(2)}x</div>
                <div className="stat-sub mono">
                  L ${((fund?.long_exposure_usd ?? 0) / 1000).toFixed(0)}K / S ${((fund?.short_exposure_usd ?? 0) / 1000).toFixed(0)}K
                </div>
              </div>
              <div className="stat-tile">
                <div className="stat-label">{t(lang, 'darkPoolCross')}</div>
                <div className="stat-num mono up">${Number(fund?.total_internal_crossed_usd ?? 0).toLocaleString()}</div>
                <div className="stat-sub">
                  {t(lang, 'savedPrefix')} ${(fund?.total_dark_pool_savings_usd ?? 0).toFixed(2)}
                </div>
              </div>
              <div className="stat-tile">
                <div className="stat-label">{t(lang, 'activeBooks')}</div>
                <div className="stat-num mono">{openCombos.length}</div>
                <div className="stat-sub">{t(lang, 'omsArmedSub')}</div>
              </div>
            </div>

            {/* Competing AI Pods — Robinhood Breathable Asset Rows with Sparklines */}
            <div className="sec-header">
              <h2 className="sec-title">{t(lang, 'podsTitle')}</h2>
            </div>

            <div className="rh-list">
              {pods.map((p) => {
                const loc = localizePod(p.pod_id, p.name, p.strategy_style, p.description, lang)
                const rivalLoc = localizeRival(p.target_rival_id, p.target_rival_name, '', '', lang)
                const isOpen = expandedPodId === p.pod_id
                return (
                  <div key={p.pod_id}>
                    <div className="rh-row" onClick={() => setExpandedPodId(isOpen ? null : p.pod_id)}>
                      <div>
                        <div className="rh-row-title">{loc.name}</div>
                        <div className="rh-row-sub">
                          {loc.style} · {t(lang, 'vsRivalPrefix')} {rivalLoc.name}{' '}
                          <span className={p.alpha_vs_rival_pct >= 0 ? 'up' : 'down'}>
                            ({fmtPct(p.alpha_vs_rival_pct)})
                          </span>
                        </div>
                      </div>

                      <MiniSparkline seed={p.pod_id} changePct={p.return_pct || p.alpha_vs_rival_pct} />

                      <div className="rh-row-right">
                        <div className="mono">
                          <div style={{ fontWeight: 700 }}>${p.equity_usd.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                          {p.internal_saved_usd > 0 && (
                            <div className="up" style={{ fontSize: '0.73rem' }}>
                              {t(lang, 'savedPrefix')} ${p.internal_saved_usd.toFixed(2)}
                            </div>
                          )}
                        </div>
                        <span className={`price-chip mono ${p.return_pct >= 0 ? 'up' : 'down'}`}>
                          {fmtPct(p.return_pct)}
                        </span>
                      </div>
                    </div>

                    {isOpen && (
                      <div style={{ background: 'var(--panel)', borderRadius: 14, padding: '14px 16px', margin: '6px 0 12px' }}>
                        <div className="muted" style={{ fontSize: '0.82rem', marginBottom: 10 }}>{loc.desc}</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                          {p.positions.map((pos, idx) => (
                            <span
                              key={idx}
                              className="mono"
                              style={{
                                background: 'var(--card)',
                                padding: '5px 10px',
                                borderRadius: 8,
                                fontSize: '0.78rem',
                              }}
                            >
                              <strong className={pos.side === 'LONG' ? 'up' : 'down'}>
                                {pos.side === 'LONG' ? '+' : '−'}{pos.symbol}
                              </strong>{' '}
                              ${pos.notional_usd.toLocaleString(undefined, { maximumFractionDigits: 0 })} ({fmtSignedMoney(pos.unrealized_pnl)})
                            </span>
                          ))}
                        </div>
                        <div style={{ display: 'flex', gap: 8 }}>
                          {p.pod_id !== 'pod-cio-manual' && (
                            <>
                              <button className="pill-btn pill-cta" onClick={() => followPod(p.pod_id, 'COPY')}>
                                {t(lang, 'followBtn')}
                              </button>
                              <button className="pill-btn pill-red" onClick={() => followPod(p.pod_id, 'FADE')}>
                                {t(lang, 'fadeBtn')}
                              </button>
                            </>
                          )}
                          {p.positions.length > 0 && (
                            <button className="pill-btn" onClick={() => decodePodIntent(p.pod_id)}>
                              {t(lang, 'inspectBtn')}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Smart Money Implied Edge Stream right on Home Screen (Congress · Form 4 Insiders · 13F Funds) */}
            {smartSignals.length > 0 && (
              <>
                <div className="sec-header" style={{ flexWrap: 'wrap', gap: 10 }}>
                  <h2 className="sec-title">{t(lang, 'smartFeedTitle')}</h2>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div className="rev-seg">
                      {(
                        [
                          ['all', t(lang, 'catAll')],
                          ['congress', t(lang, 'catCongress')],
                          ['insider', t(lang, 'catInsider')],
                          ['13f', t(lang, 'cat13f')],
                        ] as const
                      ).map(([k, label]) => (
                        <button key={k} type="button" className={homeSmartCat === k ? 'active' : ''} onClick={() => setHomeSmartCat(k)}>
                          {label}
                        </button>
                      ))}
                    </div>
                    <button type="button" className="pill-btn" onClick={() => setTab('intent')}>
                      {t(lang, 'viewAllSmartBtn')}
                    </button>
                  </div>
                </div>

                <div className="rh-list">
                  {(homeSmartCat === 'all' ? smartSignals : smartSignals.filter((s) => s.category === homeSmartCat))
                    .slice(0, 4)
                    .map((sig) => {
                      const isBuy = sig.action === 'BUY'
                      return (
                        <div key={sig.id} className="rh-row" style={{ gridTemplateColumns: '1fr auto', alignItems: 'flex-start' }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <span className="rh-row-title">{sig.actor}</span>
                              <span
                                className="mono"
                                style={{
                                  padding: '2px 7px',
                                  borderRadius: 6,
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  background: isBuy ? 'var(--green-bg)' : 'var(--red-bg)',
                                  color: isBuy ? 'var(--green)' : 'var(--red)',
                                }}
                              >
                                {sig.action} {sig.ticker}
                              </span>
                              <span className="mono muted" style={{ fontSize: '0.76rem' }}>{sig.amount_display}</span>
                            </div>
                            <div className="rh-row-sub" style={{ marginBottom: 5 }}>
                              {sig.role[lang]} · {sig.action_label[lang]}
                            </div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--ink)', lineHeight: 1.45 }}>
                              <strong className="up" style={{ marginRight: 5 }}>[{t(lang, 'impliedBadge')}]</strong>
                              {sig.implied_value[lang]}
                            </div>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                            <button
                              type="button"
                              className="pill-btn pill-green"
                              style={{ padding: '6px 12px', fontSize: '0.76rem' }}
                              onClick={() => {
                                setInjectedTicketRecipe({ ...sig.hedged_recipe })
                                window.scrollTo({ top: 0, behavior: 'smooth' })
                                notify(
                                  lang === 'en'
                                    ? `Loaded hedged copy of ${sig.actor} (${sig.ticker}) into Order Ticket`
                                    : lang === 'zh-TW'
                                      ? `已將「${sig.actor} (${sig.ticker}) 零 Beta 對沖方案」載入右側下單卡`
                                      : `已将“${sig.actor} (${sig.ticker}) 零 Beta 对冲方案”载入右侧下单卡`
                                )
                              }}
                            >
                              {t(lang, 'hedgedCopyBtn')}
                            </button>
                            <span className="muted mono" style={{ fontSize: '0.71rem' }}>{sig.source}</span>
                          </div>
                        </div>
                      )
                    })}
                </div>
              </>
            )}

            {/* Open Multi-Leg Positions */}
            <div className="sec-header">
              <h2 className="sec-title">{t(lang, 'openBooksTitle')}</h2>
            </div>

            <div className="rh-list">
              {openCombos.slice(0, 7).map((c: any) => (
                <div key={c.instance_id} className="rh-row" style={{ gridTemplateColumns: '1.5fr auto' }}>
                  <div>
                    <div className="rh-row-title">{c.name}</div>
                    <div className="rh-row-sub mono">
                      {(c.legs || [])
                        .map((l: any) => `${l.side === 'LONG' ? '+' : '−'}${Math.round(l.weight * 100)}% ${l.symbol}`)
                        .join('  ·  ')}
                    </div>
                  </div>
                  <div className="rh-row-right">
                    <button
                      type="button"
                      className="pill-btn"
                      onClick={() => {
                        downloadComboStrategyCardPng({ title: c.name, thesis: c.thesis || '', legs: c.legs || [] })
                        notify(lang === 'en' ? 'Downloaded PNG Card' : '已下載高清戰報圖')
                      }}
                    >
                      {t(lang, 'posterBtn')}
                    </button>
                    <button type="button" className="pill-btn" onClick={() => closeCombo(c.instance_id)}>
                      {t(lang, 'closeBtn')}
                    </button>
                    <span className={`price-chip mono ${c.return_pct >= 0 ? 'up' : 'down'}`}>
                      {fmtPct(c.return_pct)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Internal Dark-Pool Crossing Activity */}
            {(state?.internal_crosses || []).length > 0 && (
              <>
                <div className="sec-header">
                  <h2 className="sec-title">{t(lang, 'activityTitle')}</h2>
                </div>
                <div className="rh-list">
                  {(state?.internal_crosses || []).slice(0, 5).map((cx: any) => (
                    <div key={cx.cross_id} className="rh-row" style={{ gridTemplateColumns: '1fr auto' }}>
                      <div>
                        <div className="rh-row-title">
                          {cx.symbol} · ${Number(cx.crossed_usd).toLocaleString()} @ 0.0 bps
                        </div>
                        <div className="rh-row-sub mono">
                          {cx.buyer_pod_id} ⇄ {cx.seller_pod_id}
                        </div>
                      </div>
                      <span className="price-chip mono up">
                        {t(lang, 'savedPrefix')} ${(Number(cx.saved_slippage_usd) + Number(cx.saved_fees_usd)).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Right Sticky Robinhood Order Ticket & Watchlist */}
          <OrderTicketRail
            lang={lang}
            buyingPower={buyingPower}
            watchlist={watchlist}
            injectedRecipe={injectedTicketRecipe}
            onSelectSymbolChart={(sym) => {
              setChartSymbol(sym)
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            onExecuteCombo={executeCombo}
            onOpenBuilder={(draft) => {
              setStudioDraft(draft)
              setTab('studio')
            }}
            onToast={(msg) => notify(msg, 'success')}
          />
        </div>
      )}

      {/* TAB 2: SMART MONEY RIVALS & INTENT */}
      {tab === 'intent' && (
        <IntentDecoderLab
          lang={lang}
          rivals={rivals}
          signals={smartSignals}
          connectedProvidersCount={dataProviders.filter((p) => p.connected).length}
          selectedRivalId={selectedRivalId}
          onSelectRival={(id) => {
            setExternalDossier(null)
            setSelectedRivalId(id)
          }}
          onOpenDataProviders={() => setProvidersOpen(true)}
          externalDossier={externalDossier}
          onDeployPlaybook={(pb: IntentPlaybook) =>
            executeCombo({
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
          onDeploySignalRecipe={(sig: SmartSignalItem) =>
            executeCombo({
              pod_id: 'pod-cio-manual',
              name:
                lang === 'en'
                  ? sig.hedged_recipe.name
                  : lang === 'zh-TW'
                    ? sig.hedged_recipe.name_zh_tw || sig.hedged_recipe.name
                    : sig.hedged_recipe.name_zh || sig.hedged_recipe.name,
              thesis: sig.hedged_recipe.thesis,
              direction: 'FOLLOW',
              notional_usd: 35000,
              take_profit_pct: 11.0,
              stop_loss_pct: 4.0,
              legs: sig.hedged_recipe.legs,
            })
          }
          onOpenInStudio={(pb) => {
            setStudioDraft({ name: pb.name, thesis: pb.thesis, legs: pb.legs })
            setTab('studio')
          }}
          onToast={notify}
        />
      )}

      {/* TAB 3: MULTI-LEG COMBO BUILDER */}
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

      {/* TAB 4: 13-FEED GLOBAL MARKETS */}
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

      <CommandPaletteModal
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        lang={lang}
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
        lang={lang}
        current={state?.llm_config}
        onSaved={(st) => {
          loadAll()
          toast.success(st.model)
        }}
      />

      <AgentOnboardingModal
        open={agentOpen}
        onClose={() => setAgentOpen(false)}
        lang={lang}
        onRegistered={(msg) => {
          loadAll()
          toast.success(msg || 'OK')
        }}
      />

      <DataProvidersModal
        open={providersOpen}
        onClose={() => setProvidersOpen(false)}
        lang={lang}
        providers={dataProviders}
        onSaved={() => {
          loadSmartTape()
          notify(
            lang === 'en'
              ? 'Smart-Money Data Connectors updated'
              : lang === 'zh-TW'
                ? '已更新聰明錢與另類數據源設定'
                : '已更新聪明钱与另类数据源设置'
          )
        }}
      />
    </div>
  )
}
