import React, { useCallback, useEffect, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { localizeIntentText, localizeRival, t } from '../i18n'
import type { ComboLeg, IntentDossier, IntentPlaybook, Lang, ShadowRival } from '../types'
import { fmtPct } from './OrderTicketRail'
import { MiniSparkline } from './RobinhoodCharts'

export const IntentDecoderLab: React.FC<{
  lang: Lang
  rivals: ShadowRival[]
  selectedRivalId: string
  onSelectRival: (id: string) => void
  externalDossier?: IntentDossier | null
  onDeployPlaybook: (pb: IntentPlaybook) => Promise<void>
  onOpenInStudio: (pb: IntentPlaybook) => void
  onToast: (msg: string, kind?: 'success' | 'error') => void
}> = ({ lang, rivals, selectedRivalId, onSelectRival, externalDossier, onDeployPlaybook, onOpenInStudio, onToast }) => {
  const [dossier, setDossier] = useState<IntentDossier | null>(null)
  const [loading, setLoading] = useState(false)
  const [customName, setCustomName] = useState(lang === 'en' ? 'Custom Whale / 13F' : lang === 'zh-TW' ? '自訂巨鯨 / 13F 組合' : '自定义巨鲸 / 13F 组合')
  const [customText, setCustomText] = useState('LONG xyz:NVDA 45%, LONG AVGO 30%, SHORT xyz:INTC 25%')

  useEffect(() => {
    if (externalDossier) setDossier(externalDossier)
  }, [externalDossier])

  const decodeRival = useCallback(async (rivalId: string) => {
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

  useEffect(() => {
    if (!externalDossier && selectedRivalId) decodeRival(selectedRivalId)
  }, [selectedRivalId, decodeRival, externalDossier])

  const decodeCustomText = async (raw: string, label: string) => {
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

  const activeRivalLoc = rivals.find((r) => r.rival_id === selectedRivalId)
  const displaySubjectName =
    (!externalDossier && activeRivalLoc
      ? localizeRival(activeRivalLoc.rival_id, activeRivalLoc.name, activeRivalLoc.archetype, activeRivalLoc.source_badge, lang).name
      : dossier?.subject_name) || ''

  const locIntent = dossier ? localizeIntentText(dossier, displaySubjectName, lang) : null

  return (
    <div className="rh-container">
      {/* Left Stream: Breathable Robinhood Rival List + Dropzone */}
      <div>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 750, letterSpacing: '-0.035em', margin: '0 0 6px' }}>
          {t(lang, 'rivalsHeader')}
        </h1>
        <p className="muted" style={{ margin: '0 0 22px', fontSize: '0.9rem' }}>
          {t(lang, 'rivalsSub')}
        </p>

        <div className="rh-list" style={{ marginBottom: 28 }}>
          {rivals.map((r) => {
            const loc = localizeRival(r.rival_id, r.name, r.archetype, r.source_badge, lang)
            const selected = selectedRivalId === r.rival_id && !externalDossier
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
                    <button type="button" className="pill-btn" onClick={() => onOpenInStudio(pb)}>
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
