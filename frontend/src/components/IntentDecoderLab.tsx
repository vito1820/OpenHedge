import React, { useCallback, useEffect, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import type { ComboLeg, IntentDossier, IntentPlaybook, Lang, ShadowRival } from '../types'
import { fmtSignedPct } from './PodLeaderboardTable'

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
  const [customName, setCustomName] = useState('External Portfolio / 13F')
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
        onToast(`Decoded positioning for ${data.subject_name}`, 'success')
      } else {
        onToast(data.error || 'Failed to parse holdings', 'error')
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

  return (
    <div className="workspace-split-equal">
      {/* Left Column: Tracked Institutional Shadow Ledger + CSV/JSON Ingestion */}
      <div className="col-divider-right">
        <div className="section-block">
          <div className="section-head">
            <h2 className="section-title">
              {lang === 'zh' ? '机构 / 巨鲸基准账本 (Shadow Benchmarks)' : 'Institutional & On-Chain Shadow Ledger'}
            </h2>
            <span className="section-note">{lang === 'zh' ? '点击任意席位解码战略意图' : 'Select a book to decode intent'}</span>
          </div>

          <table className="ledger-table">
            <thead>
              <tr>
                <th>{lang === 'zh' ? '基准席位' : 'Benchmark Book'}</th>
                <th>{lang === 'zh' ? '披露来源' : 'Disclosure'}</th>
                <th className="num">{lang === 'zh' ? '拥挤度' : 'Crowding'}</th>
                <th className="num">30d</th>
              </tr>
            </thead>
            <tbody>
              {rivals.map((r) => {
                const active = selectedRivalId === r.rival_id && !externalDossier
                return (
                  <tr
                    key={r.rival_id}
                    style={{
                      cursor: 'pointer',
                      background: active ? 'var(--surface-2)' : undefined,
                    }}
                    onClick={() => {
                      onSelectRival(r.rival_id)
                      decodeRival(r.rival_id)
                    }}
                  >
                    <td>
                      <div style={{ fontWeight: active ? 700 : 600, color: active ? 'var(--signal)' : 'var(--ink)' }}>
                        {r.name}
                      </div>
                      <div className="muted" style={{ fontSize: '0.73rem' }}>
                        {r.archetype}
                      </div>
                    </td>
                    <td className="mono muted" style={{ fontSize: '0.73rem' }}>
                      {r.source_badge}
                    </td>
                    <td className="num mono" style={{ width: 92 }}>
                      <div>{r.crowding_score}/100</div>
                      <div className="rail">
                        <i
                          style={{
                            width: `${r.crowding_score}%`,
                            background: r.crowding_score >= 80 ? 'var(--neg)' : 'var(--signal)',
                          }}
                        />
                      </div>
                    </td>
                    <td className={`num mono ${r.return_30d_pct >= 0 ? 'pos' : 'neg'}`} style={{ fontWeight: 600 }}>
                      {fmtSignedPct(r.return_30d_pct)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="section-block">
          <div className="section-head" style={{ marginBottom: 12 }}>
            <h3 className="section-title">
              {lang === 'zh' ? '导入自定义持仓 / 成交表 (CSV · JSON · 文本)' : 'Ingest Custom Holdings / Fills (CSV · JSON · Text)'}
            </h3>
            <span className="section-note">{lang === 'zh' ? '支持结合本地 API Key 推理' : 'Supports BYO LLM key'}</span>
          </div>

          <div {...getRootProps()} className={`clean-dropzone ${isDragActive ? 'active' : ''}`} style={{ marginBottom: 10 }}>
            <input {...getInputProps()} />
            <div style={{ fontWeight: 600 }}>
              {lang === 'zh'
                ? '将 13F / 钱包导出 CSV 或 JSON 文件拖入此处，或点击选择文件'
                : 'Drop a 13F, wallet, or broker CSV / JSON export here, or click to select'}
            </div>
            <div className="muted" style={{ fontSize: '0.74rem', marginTop: 3 }}>
              Columns: <span className="mono">symbol, side, weight</span> (or free text below)
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, marginBottom: 8 }}>
            <input className="field" value={customName} onChange={(e) => setCustomName(e.target.value)} />
            <button type="button" className="ctl ctl-solid" disabled={loading} onClick={() => decodeCustomText(customText, customName)}>
              {lang === 'zh' ? '解码自定义组合' : 'Decode Book'}
            </button>
          </div>
          <textarea className="field mono" rows={2} value={customText} onChange={(e) => setCustomText(e.target.value)} />
        </div>
      </div>

      {/* Right Column: Decoded Strategic Intent & Counter-Positioning Matrix */}
      <div>
        {dossier ? (
          <div>
            <div className="section-head" style={{ marginBottom: 14 }}>
              <div>
                <div className="eyebrow">{dossier.engine_mode}</div>
                <h2 className="section-title" style={{ fontSize: '1.15rem', marginTop: 3 }}>
                  {dossier.subject_name}
                </h2>
              </div>
              <div className="mono muted" style={{ fontSize: '0.75rem', textAlign: 'right' }}>
                Beta {dossier.metrics.net_beta}x · Carry {fmtSignedPct(dossier.metrics.net_funding_annual_pct, 1)} APR
              </div>
            </div>

            <div className="leg-matrix mono" style={{ marginBottom: 16 }}>
              {dossier.analyzed_legs.map((l, idx) => (
                <span key={idx} className={`leg-token ${l.side === 'LONG' ? 'long' : 'short'}`}>
                  <strong className={l.side === 'LONG' ? 'pos' : 'neg'}>
                    {l.side === 'LONG' ? '+' : '−'}
                    {Math.round(l.weight * 100)}%
                  </strong>
                  <span>{l.symbol}</span>
                </span>
              ))}
            </div>

            <div style={{ borderTop: '1px solid var(--line)', borderBottom: '1px solid var(--line)', padding: '14px 0', marginBottom: 20 }}>
              <div style={{ marginBottom: 12 }}>
                <div className="eyebrow" style={{ color: 'var(--signal)', marginBottom: 4 }}>
                  {lang === 'zh' ? '推断战略意图 · INFERRED THESIS' : 'INFERRED STRATEGIC INTENT'} ({dossier.posture})
                </div>
                <div style={{ fontSize: '0.86rem', lineHeight: 1.55 }}>{dossier.inferred_intent}</div>
              </div>
              <div>
                <div className="eyebrow" style={{ color: 'var(--neg)', marginBottom: 4 }}>
                  {lang === 'zh' ? '结构性敞口软肋 · STRUCTURAL VULNERABILITY' : 'STRUCTURAL VULNERABILITY & CROWDING'}
                </div>
                <div style={{ fontSize: '0.86rem', lineHeight: 1.55 }}>{dossier.vulnerability}</div>
              </div>
            </div>

            <div className="eyebrow" style={{ marginBottom: 10 }}>
              {lang === 'zh' ? '可执行响应方案 (跟单 / 反向猎杀 / 演化新结构)' : 'EXECUTABLE COUNTER-POSITIONING RESPONSES'}
            </div>

            {(['EVOLVE', 'FOLLOW', 'FADE'] as const).map((key) => {
              const pb = dossier.playbooks[key]
              const isRec = dossier.recommended_action === key
              return (
                <div
                  key={key}
                  style={{
                    border: isRec ? '1px solid var(--signal)' : '1px solid var(--line)',
                    background: isRec ? 'var(--surface)' : 'transparent',
                    padding: '13px 15px',
                    marginBottom: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
                    <div style={{ fontWeight: 660, fontSize: '0.89rem' }}>
                      <span className="mono muted" style={{ marginRight: 8 }}>
                        [{key}]
                      </span>
                      {pb.label}
                    </div>
                    {isRec && (
                      <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--signal)', fontWeight: 650 }}>
                        RECOMMENDED
                      </span>
                    )}
                  </div>
                  <div className="muted" style={{ fontSize: '0.78rem', marginBottom: 10 }}>
                    {pb.subtitle}
                  </div>
                  <div className="leg-matrix mono" style={{ marginBottom: 12 }}>
                    {pb.legs.map((l: ComboLeg, idx: number) => (
                      <span key={idx} className={`leg-token ${l.side === 'LONG' ? 'long' : 'short'}`}>
                        <strong className={l.side === 'LONG' ? 'pos' : 'neg'}>
                          {l.side === 'LONG' ? '+' : '−'}
                          {Math.round(l.weight * 100)}%
                        </strong>
                        <span>{l.symbol}</span>
                      </span>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className={`ctl ctl-xs ${key === 'EVOLVE' ? 'ctl-solid' : key === 'FADE' ? 'ctl-neg' : ''}`}
                      onClick={() => onDeployPlaybook(pb)}
                    >
                      {lang === 'zh' ? '直接执行 ($35,000)' : 'Execute ($35,000)'}
                    </button>
                    <button type="button" className="ctl ctl-xs" onClick={() => onOpenInStudio(pb)}>
                      {lang === 'zh' ? '载入结构台微调' : 'Edit Weights'}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="muted mono" style={{ paddingTop: 24 }}>
            Decoding benchmark book...
          </div>
        )}
      </div>
    </div>
  )
}
