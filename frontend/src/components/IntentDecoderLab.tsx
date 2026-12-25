import React, { useCallback, useEffect, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { BrainCircuit, Copy, FileSpreadsheet, Flame, ShieldAlert, Sparkles, UploadCloud } from 'lucide-react'
import { t } from '../i18n'
import type { ComboLeg, IntentDossier, IntentPlaybook, Lang, ShadowRival } from '../types'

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
  const [customName, setCustomName] = useState('Whale Wallet / Custom 13F')
  const [customText, setCustomText] = useState('LONG xyz:NVDA 45%, LONG AVGO 30%, SHORT xyz:INTC 25%')

  useEffect(() => {
    if (externalDossier) {
      setDossier(externalDossier)
    }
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
    if (!externalDossier && selectedRivalId) {
      decodeRival(selectedRivalId)
    }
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
        onToast(`Decoded strategic intent for ${data.subject_name}`, 'success')
      } else {
        onToast(data.error || 'Failed to parse holdings', 'error')
      }
    } finally {
      setLoading(false)
    }
  }

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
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
    },
    []
  )

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    accept: {
      'text/csv': ['.csv'],
      'application/json': ['.json'],
      'text/plain': ['.txt', '.tsv'],
    },
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top: 6 Tracked Quant / Hedge Fund / Insider / Vault Shadow Rivals */}
      <div className="bento-card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <BrainCircuit size={19} color="var(--accent)" />
              {t(lang, 'intentHeader')}
            </h2>
            <div className="card-subtitle">{t(lang, 'intentSub')}</div>
          </div>
          <span className="badge badge-indigo">6 Live Institutional & Whale Shadows</span>
        </div>

        <div className="rival-grid">
          {rivals.map((r) => (
            <div
              key={r.rival_id}
              className={`rival-card ${selectedRivalId === r.rival_id ? 'selected' : ''}`}
              onClick={() => {
                onSelectRival(r.rival_id)
                decodeRival(r.rival_id)
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div
                    className="mono"
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 8,
                      background: 'var(--accent-soft)',
                      color: 'var(--accent)',
                      fontWeight: 700,
                      fontSize: '0.75rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {r.avatar}
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{r.name}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>{r.source_badge}</div>
                  </div>
                </div>
                <span className={`mono ${r.return_30d_pct >= 0 ? 'text-up' : 'text-down'}`} style={{ fontSize: '0.84rem' }}>
                  {r.return_30d_pct >= 0 ? '+' : ''}
                  {r.return_30d_pct}% (30d)
                </span>
              </div>

              <div style={{ fontSize: '0.77rem', color: 'var(--ink-secondary)', marginBottom: 8 }}>{r.archetype}</div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {r.legs.map((l) => (
                  <span key={`${r.rival_id}-${l.symbol}`} className={`badge mono ${l.side === 'LONG' ? 'badge-up' : 'badge-down'}`}>
                    {l.side === 'LONG' ? '+' : '-'}
                    {Math.round(l.weight * 100)}% {l.symbol.replace('xyz:', '')}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* React Dropzone: Upload Custom Trader / 13F / Wallet CSV or JSON */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.15fr', gap: 14, alignItems: 'stretch' }}>
          <div {...getRootProps()} className={`dropzone-box ${isDragActive ? 'active' : ''}`}>
            <input {...getInputProps()} />
            <UploadCloud size={24} color="var(--accent)" style={{ marginBottom: 6 }} />
            <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{t(lang, 'dropTitle')}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: 4 }}>{t(lang, 'dropSub')}</div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input-field"
                style={{ width: '42%' }}
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Trader / Fund Name"
              />
              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1 }}
                disabled={loading}
                onClick={() => decodeCustomText(customText, customName)}
              >
                <FileSpreadsheet size={14} /> {t(lang, 'decodeCustomBtn')}
              </button>
            </div>
            <textarea
              className="input-field mono"
              rows={2}
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="LONG xyz:NVDA 45%, LONG AVGO 30%, SHORT xyz:INTC 25%"
            />
          </div>
        </div>
      </div>

      {/* Bottom: Decoded Behavioral Intent Dossier & 3 Actionable Playbooks (FOLLOW / FADE / EVOLVE) */}
      {dossier && (
        <div className="bento-card">
          <div className="card-header">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <h3 className="card-title">{dossier.subject_name}</h3>
                <span className="badge badge-blue">{dossier.posture}</span>
                <span className="badge badge-neutral mono">{dossier.engine_mode}</span>
              </div>
              <div className="card-subtitle">
                Confidence {dossier.confidence_pct}% · Crowding {dossier.crowding_score}/100 · Net Beta {dossier.metrics.net_beta}x · Net Funding Carry{' '}
                {dossier.metrics.net_funding_annual_pct >= 0 ? '+' : ''}
                {dossier.metrics.net_funding_annual_pct}% APR
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 16 }}>
            <div style={{ padding: 14, borderRadius: 11, background: 'var(--bg-subtle)', border: '1px solid var(--border-hairline)' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', marginBottom: 6 }}>
                {t(lang, 'inferredIntentLabel')}
              </div>
              <div style={{ fontSize: '0.87rem', lineHeight: 1.55 }}>{dossier.inferred_intent}</div>
            </div>
            <div style={{ padding: 14, borderRadius: 11, background: 'var(--bg-subtle)', border: '1px solid var(--border-hairline)' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--rose)', textTransform: 'uppercase', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                <ShieldAlert size={13} /> {t(lang, 'vulnerabilityLabel')}
              </div>
              <div style={{ fontSize: '0.87rem', lineHeight: 1.55 }}>{dossier.vulnerability}</div>
            </div>
          </div>

          {/* Three Tactical Playbooks: FOLLOW vs FADE vs EVOLVE */}
          <div className="grid-3col">
            {(['FOLLOW', 'FADE', 'EVOLVE'] as const).map((key) => {
              const pb = dossier.playbooks[key]
              const isRec = dossier.recommended_action === key
              return (
                <div key={key} className={`playbook-card ${isRec ? 'recommended' : ''}`}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <span className={`badge ${key === 'FOLLOW' ? 'badge-up' : key === 'FADE' ? 'badge-down' : 'badge-blue'}`}>
                        {key === 'FOLLOW' ? '01 · FOLLOW' : key === 'FADE' ? '02 · FADE' : '03 · EVOLVE NEW'}
                      </span>
                      {isRec && <span className="badge badge-indigo">CIO Recommended</span>}
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.94rem', marginBottom: 4 }}>{pb.label}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginBottom: 10 }}>{pb.subtitle}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {pb.legs.map((l: ComboLeg, idx: number) => (
                        <span key={idx} className={`badge mono ${l.side === 'LONG' ? 'badge-up' : 'badge-down'}`}>
                          {l.side} {Math.round(l.weight * 100)}% {l.symbol}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 7, marginTop: 6 }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${key === 'EVOLVE' ? 'btn-primary' : key === 'FADE' ? 'btn-rose' : 'btn-emerald'}`}
                      style={{ flex: 1 }}
                      onClick={() => onDeployPlaybook(pb)}
                    >
                      {key === 'FOLLOW' && <Copy size={12} />}
                      {key === 'FADE' && <Flame size={12} />}
                      {key === 'EVOLVE' && <Sparkles size={12} />}
                      {key === 'FOLLOW' ? t(lang, 'deployFollow') : key === 'FADE' ? t(lang, 'deployFade') : t(lang, 'deployEvolve')}
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => onOpenInStudio(pb)}>
                      {t(lang, 'loadIntoStudio')}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
