import React, { useCallback, useEffect, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { localizeIntentText, localizeRival, t } from '../i18n'
import type { ComboLeg, IntentDossier, IntentPlaybook, Lang, ShadowRival, SmartSignalItem } from '../types'
import { fmtPct } from './OrderTicketRail'
import { MiniSparkline } from './RobinhoodCharts'

export const IntentDecoderLab: React.FC<{
  lang: Lang
  rivals: ShadowRival[]
  signals: SmartSignalItem[]
  connectedProvidersCount: number
  selectedRivalId: string
  onSelectRival: (id: string) => void
  onOpenDataProviders: () => void
  externalDossier?: IntentDossier | null
  onDeployPlaybook: (pb: IntentPlaybook) => Promise<void>
  onDeploySignalRecipe: (sig: SmartSignalItem) => Promise<void>
  onOpenInStudio: (pb: { name: string; thesis: string; legs: ComboLeg[] }) => void
  onToast: (msg: string, kind?: 'success' | 'error') => void
}> = ({
  lang,
  rivals,
  signals,
  connectedProvidersCount,
  selectedRivalId,
  onSelectRival,
  onOpenDataProviders,
  externalDossier,
  onDeployPlaybook,
  onDeploySignalRecipe,
  onOpenInStudio,
  onToast,
}) => {
  const [cat, setCat] = useState<'all' | 'congress' | 'insider' | '13f' | 'whale'>('all')
  const [dossier, setDossier] = useState<IntentDossier | null>(null)
  const [activeSignalId, setActiveSignalId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [customName, setCustomName] = useState(
    lang === 'en' ? 'Custom Whale / 13F' : lang === 'zh-TW' ? '自訂巨鯨 / 13F 組合' : '自定义巨鲸 / 13F 组合'
  )
  const [customText, setCustomText] = useState('LONG xyz:NVDA 45%, LONG AVGO 30%, SHORT xyz:INTC 25%')

  useEffect(() => {
    if (externalDossier) setDossier(externalDossier)
  }, [externalDossier])

  const decodeRival = useCallback(async (rivalId: string) => {
    setActiveSignalId(null)
    setLoading(true)
    try {
      const res = await fetch('/api/intent/infer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rival_id: rivalId }),
      })
      const data = await res.json()
      if (data.ok) setDossier(data)
    } finally {
      setLoading(false)
    }
  }, [])

  const decodeSignal = async (sig: SmartSignalItem) => {
    setActiveSignalId(sig.id)
    setLoading(true)
    try {
      const res = await fetch('/api/intent/infer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject_name: `${sig.actor} (${sig.ticker})`,
          archetype: sig.role[lang],
          legs: [{ symbol: sig.perp_symbol, side: sig.action === 'BUY' ? 'LONG' : 'SHORT', weight: 1.0 }],
        }),
      })
      const data = await res.json()
      if (data.ok) setDossier(data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!externalDossier && selectedRivalId) decodeRival(selectedRivalId)
  }, [selectedRivalId, decodeRival, externalDossier])

  const decodeCustomText = async (raw: string, label: string) => {
    setActiveSignalId(null)
    setLoading(true)
    try {
      const res = await fetch('/api/intent/infer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject_name: label, raw_text: raw }),
      })
      const data = await res.json()
      if (data.ok) {
        setDossier(data)
        onToast(
          lang === 'en'
            ? `Decoded ${data.subject_name}`
            : lang === 'zh-TW'
              ? `已推斷 ${data.subject_name} 交易意圖`
              : `已推断 ${data.subject_name} 交易意图`,
          'success'
        )
      } else {
        onToast(data.error || 'Parse error', 'error')
      }
    } finally {
      setLoading(false)
    }
  }

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const content = String(reader.result || '')
      const cleanLabel = file.name.replace(/\.(csv|json|txt|tsv)$/i, '')
      setCustomName(cleanLabel)
      setCustomText(content.slice(0, 4000))
      decodeCustomText(content, cleanLabel)
    }
    reader.readAsText(file)
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    accept: { 'text/csv': ['.csv'], 'application/json': ['.json'], 'text/plain': ['.txt', '.tsv'] },
  })

  const filteredSignals = cat === 'all' ? signals : signals.filter((s) => s.category === cat)

  const activeRivalLoc = rivals.find((r) => r.rival_id === selectedRivalId)
  const displaySubjectName =
    (!externalDossier && !activeSignalId && activeRivalLoc
      ? localizeRival(activeRivalLoc.rival_id, activeRivalLoc.name, activeRivalLoc.archetype, activeRivalLoc.source_badge, lang).name
      : dossier?.subject_name) || ''

  const locIntent = dossier ? localizeIntentText(dossier, displaySubjectName, lang) : null

  return (
    <div className="rh-container">
      {/* Left Stream: Smart-Money Disclosed Moves (Congress / Form 4 / 13F / Whales) + Shadow Books */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14, flexWrap: 'wrap', marginBottom: 14 }}>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 750, letterSpacing: '-0.035em', margin: '0 0 6px' }}>
              {t(lang, 'rivalsHeader')}
            </h1>
            <p className="muted" style={{ margin: 0, fontSize: '0.88rem', maxWidth: 620 }}>
              {t(lang, 'rivalsSub')}
            </p>
          </div>
          <button type="button" className="pill-btn" onClick={onOpenDataProviders}>
            {t(lang, 'dataFeedsBtn')}
            {connectedProvidersCount > 0 && <span className="up mono"> · +{connectedProvidersCount}</span>}
          </button>
        </div>

        {/* Revolut Category Filter Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 18 }}>
          <div className="rev-seg">
            {(
              [
                ['all', t(lang, 'catAll')],
                ['congress', t(lang, 'catCongress')],
                ['insider', t(lang, 'catInsider')],
                ['13f', t(lang, 'cat13f')],
                ['whale', t(lang, 'catWhale')],
              ] as const
            ).map(([k, label]) => (
              <button key={k} type="button" className={cat === k ? 'active' : ''} onClick={() => setCat(k)}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Section 1: Disclosed Smart-Money Signals + Implied Edge */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 34 }}>
          {filteredSignals.map((sig) => {
            const isSelected = activeSignalId === sig.id
            const isBuy = sig.action === 'BUY'
            return (
              <div
                key={sig.id}
                onClick={() => decodeSignal(sig)}
                style={{
                  background: isSelected ? 'var(--panel)' : 'var(--bg)',
                  border: isSelected ? '1.5px solid var(--green)' : '1px solid var(--border)',
                  borderRadius: 16,
                  padding: '15px 18px',
                  cursor: 'pointer',
                  transition: 'border-color 0.14s, background 0.14s',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 8 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '0.98rem' }}>{sig.actor}</strong>
                      <span
                        className="mono"
                        style={{
                          padding: '2px 8px',
                          borderRadius: 6,
                          fontSize: '0.73rem',
                          fontWeight: 700,
                          background: isBuy ? 'var(--green-bg)' : 'var(--red-bg)',
                          color: isBuy ? 'var(--green)' : 'var(--red)',
                        }}
                      >
                        {sig.action} {sig.ticker}
                      </span>
                      <span className="muted" style={{ fontSize: '0.78rem' }}>{sig.action_label[lang]}</span>
                    </div>
                    <div className="muted" style={{ fontSize: '0.77rem', marginTop: 3 }}>
                      {sig.role[lang]} ·{' '}
                      <a
                        href={sig.url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        style={{ textDecoration: 'underline' }}
                      >
                        {sig.source} ↗
                      </a>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div className="mono" style={{ fontWeight: 700, fontSize: '0.86rem' }}>{sig.amount_display}</div>
                    <div className="muted mono" style={{ fontSize: '0.73rem', marginTop: 2 }}>{sig.filing_date}</div>
                  </div>
                </div>

                {/* The Core User Value: Implied Strategic Signal + Blind Spot Hedge */}
                <div
                  style={{
                    background: 'var(--panel)',
                    borderRadius: 11,
                    padding: '9px 12px',
                    fontSize: '0.81rem',
                    lineHeight: 1.48,
                    marginBottom: 10,
                  }}
                >
                  <strong className="up" style={{ marginRight: 6 }}>
                    [{t(lang, 'impliedBadge')}]
                  </strong>
                  <span>{sig.implied_value[lang]}</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div className="mono muted" style={{ fontSize: '0.75rem' }}>
                    {(sig.hedged_recipe?.legs || [])
                      .map((l) => `${l.side === 'LONG' ? '+' : '−'}${Math.round(l.weight * 100)}% ${l.symbol}`)
                      .join(' · ')}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }} onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="pill-btn"
                      style={{ padding: '5px 11px', fontSize: '0.76rem' }}
                      onClick={() =>
                        onOpenInStudio({
                          name:
                            lang === 'en'
                              ? sig.hedged_recipe.name
                              : lang === 'zh-TW'
                                ? sig.hedged_recipe.name_zh_tw || sig.hedged_recipe.name
                                : sig.hedged_recipe.name_zh || sig.hedged_recipe.name,
                          thesis: sig.hedged_recipe.thesis,
                          legs: sig.hedged_recipe.legs,
                        })
                      }
                    >
                      {t(lang, 'customizeBtn')}
                    </button>
                    <button
                      type="button"
                      className="pill-btn pill-green"
                      style={{ padding: '5px 12px', fontSize: '0.76rem' }}
                      onClick={() => onDeploySignalRecipe(sig)}
                    >
                      {t(lang, 'hedgedCopyBtn')}
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Section 2: 6 Institutional & Whale Shadow Benchmarks (with Disclosed Holdings Breakdown) */}
        <h2 className="sec-title" style={{ marginBottom: 10 }}>{t(lang, 'shadowBenchTitle')}</h2>
        <div className="rh-list" style={{ marginBottom: 28 }}>
          {rivals.map((r) => {
            const loc = localizeRival(r.rival_id, r.name, r.archetype, r.source_badge, lang)
            const selected = selectedRivalId === r.rival_id && !externalDossier && !activeSignalId
            return (
              <div
                key={r.rival_id}
                className="rh-row"
                style={selected ? { background: 'var(--panel)' } : undefined}
                onClick={() => {
                  onSelectRival(r.rival_id)
                  decodeRival(r.rival_id)
                }}
              >
                <div>
                  <div className="rh-row-title" style={selected ? { color: 'var(--green)' } : undefined}>
                    {loc.name}
                  </div>
                  <div className="rh-row-sub">
                    {loc.archetype} · {t(lang, 'crowdingLabel')} {r.crowding_score}/100
                  </div>
                  <div className="mono muted" style={{ fontSize: '0.74rem', marginTop: 4 }}>
                    {(r.legs || [])
                      .map((l) => `${l.side === 'LONG' ? '+' : '−'}${Math.round(l.weight * 100)}% ${l.symbol.replace('xyz:', '')}`)
                      .join(' · ')}
                  </div>
                </div>
                <MiniSparkline seed={r.rival_id} changePct={r.return_30d_pct} />
                <div className="rh-row-right">
                  <div>
                    <div className="muted" style={{ fontSize: '0.73rem' }}>{loc.badge}</div>
                    <div className="muted" style={{ fontSize: '0.73rem' }}>{t(lang, 'return30d')}</div>
                  </div>
                  <span className={`price-chip mono ${r.return_30d_pct >= 0 ? 'up' : 'down'}`}>
                    {fmtPct(r.return_30d_pct)}
                  </span>
                </div>
              </div>
            )
          })}
        </div>

        {/* Custom Upload Dropzone */}
        <div {...getRootProps()} className={`dropzone-clean ${isDragActive ? 'active' : ''}`} style={{ marginBottom: 12 }}>
          <input {...getInputProps()} />
          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{t(lang, 'dropTitle')}</div>
          <div className="muted" style={{ fontSize: '0.8rem', marginTop: 4 }}>{t(lang, 'dropSub')}</div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10, marginBottom: 10 }}>
          <input className="rh-input" value={customName} onChange={(e) => setCustomName(e.target.value)} />
          <button type="button" className="pill-btn pill-cta" disabled={loading} onClick={() => decodeCustomText(customText, customName)}>
            {t(lang, 'decodeBtn')}
          </button>
        </div>
        <textarea className="rh-input mono" rows={2} value={customText} onChange={(e) => setCustomText(e.target.value)} />
      </div>

      {/* Right Sticky Rail: Decoded Intent & 3 One-Tap Action Cards */}
      <aside className="sticky-rail">
        {dossier && (
          <div className="order-ticket">
            <div style={{ fontSize: '1.12rem', fontWeight: 750, marginBottom: 4 }}>{displaySubjectName}</div>
            <div className="muted mono" style={{ fontSize: '0.77rem', marginBottom: 14 }}>
              Beta {dossier.metrics.net_beta}x · {t(lang, 'crowdingLabel')} {dossier.crowding_score}/100
            </div>

            <div style={{ background: 'var(--panel)', borderRadius: 14, padding: '12px 14px', marginBottom: 12 }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--green)', marginBottom: 4 }}>
                {t(lang, 'intentThesisTitle')}
              </div>
              <div style={{ fontSize: '0.83rem', lineHeight: 1.5 }}>{locIntent?.intent}</div>
            </div>

            <div style={{ background: 'var(--panel)', borderRadius: 14, padding: '12px 14px', marginBottom: 16 }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--red)', marginBottom: 4 }}>
                {t(lang, 'intentVulnTitle')}
              </div>
              <div style={{ fontSize: '0.83rem', lineHeight: 1.5 }}>{locIntent?.vuln}</div>
            </div>

            {(['EVOLVE', 'FOLLOW', 'FADE'] as const).map((key) => {
              const pb = dossier.playbooks[key]
              const isRec = dossier.recommended_action === key
              const titleLabel =
                key === 'EVOLVE' ? t(lang, 'actionEvolve') : key === 'FOLLOW' ? t(lang, 'actionFollow') : t(lang, 'actionFade')
              return (
                <div
                  key={key}
                  style={{
                    border: isRec ? '1.5px solid var(--green)' : '1px solid var(--border)',
                    borderRadius: 14,
                    padding: '12px 14px',
                    marginBottom: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <strong style={{ fontSize: '0.88rem' }}>{titleLabel}</strong>
                    {isRec && (
                      <span className="pill-btn" style={{ background: 'var(--green-bg)', color: 'var(--green)', padding: '2px 9px', fontSize: '0.72rem' }}>
                        {t(lang, 'recommendedBadge')}
                      </span>
                    )}
                  </div>

                  <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-2)', marginBottom: 10 }}>
                    {pb.legs.map((l: ComboLeg) => `${l.side === 'LONG' ? '+' : '−'}${Math.round(l.weight * 100)}% ${l.symbol}`).join(' · ')}
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className={`pill-btn ${key === 'EVOLVE' ? 'pill-green' : key === 'FADE' ? 'pill-red' : 'pill-cta'}`}
                      style={{ flex: 1 }}
                      onClick={() => onDeployPlaybook(pb)}
                    >
                      {t(lang, 'executePlaybookBtn')}
                    </button>
                    <button
                      type="button"
                      className="pill-btn"
                      onClick={() => onOpenInStudio({ name: pb.name, thesis: pb.thesis, legs: pb.legs })}
                    >
                      {t(lang, 'customizeBtn')}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </aside>
    </div>
  )
}
