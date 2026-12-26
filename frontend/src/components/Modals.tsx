import React, { useState } from 'react'
import { Command } from 'cmdk'
import { localizeRival, t } from '../i18n'
import type { DataProviderItem, Lang, ShadowRival } from '../types'
import { fmtPct } from './OrderTicketRail'

export const CommandPaletteModal: React.FC<{
  open: boolean
  onClose: () => void
  lang: Lang
  rivals: ShadowRival[]
  presets: any[]
  onSelectTab: (tab: 'arena' | 'intent' | 'studio' | 'mesh') => void
  onDecodeRival: (rivalId: string) => void
  onLoadPreset: (preset: any) => void
  onRunCycle: () => void
}> = ({ open, onClose, lang, rivals, presets, onSelectTab, onDecodeRival, onLoadPreset, onRunCycle }) => {
  if (!open) return null

  return (
    <div className="modal-mask" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <Command label="OpenHedge Search">
          <Command.Input
            placeholder={lang === 'en' ? 'Search pods, shadow funds, combos, or markets...' : '搜尋策略席位、機構影子基金、多腿組合或行情...'}
            autoFocus
          />
          <Command.List>
            <Command.Empty style={{ padding: 18, textAlign: 'center', color: 'var(--muted)' }}>
              {lang === 'en' ? 'No results.' : '無符合項目'}
            </Command.Empty>

            <Command.Group heading={lang === 'en' ? 'Navigation' : '快速導覽'}>
              <Command.Item onSelect={() => { onRunCycle(); onClose() }}>
                <span>{t(lang, 'btnRunEpoch')}</span>
                <span className="mono muted">↵</span>
              </Command.Item>
              <Command.Item onSelect={() => { onSelectTab('arena'); onClose() }}>
                <span>{t(lang, 'navPortfolio')}</span>
              </Command.Item>
              <Command.Item onSelect={() => { onSelectTab('intent'); onClose() }}>
                <span>{t(lang, 'navRivals')}</span>
              </Command.Item>
              <Command.Item onSelect={() => { onSelectTab('studio'); onClose() }}>
                <span>{t(lang, 'navBuilder')}</span>
              </Command.Item>
              <Command.Item onSelect={() => { onSelectTab('mesh'); onClose() }}>
                <span>{t(lang, 'navMarkets')}</span>
              </Command.Item>
            </Command.Group>

            <Command.Group heading={t(lang, 'rivalsHeader')}>
              {rivals.map((r) => {
                const loc = localizeRival(r.rival_id, r.name, r.archetype, r.source_badge, lang)
                return (
                  <Command.Item key={r.rival_id} onSelect={() => { onDecodeRival(r.rival_id); onClose() }}>
                    <span>{loc.name}</span>
                    <span className="mono">{fmtPct(r.return_30d_pct)}</span>
                  </Command.Item>
                )
              })}
            </Command.Group>

            <Command.Group heading={t(lang, 'builderHeader')}>
              {presets.map((p) => (
                <Command.Item key={p.slug} onSelect={() => { onLoadPreset(p); onClose() }}>
                  <span>{p.name}</span>
                </Command.Item>
              ))}
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  )
}

export const LLMConfigModal: React.FC<{
  open: boolean
  onClose: () => void
  lang: Lang
  current: any
  onSaved: (status: any) => void
}> = ({ open, onClose, lang, current, onSaved }) => {
  const [provider, setProvider] = useState<string>(current?.provider || 'openai_compat')
  const [baseUrl, setBaseUrl] = useState<string>(current?.base_url || 'https://api.openai.com/v1')
  const [model, setModel] = useState<string>(current?.model || 'gpt-4.1-mini')
  const [apiKey, setApiKey] = useState<string>('')
  const [saving, setSaving] = useState(false)

  if (!open) return null

  const applyPreset = (p: string) => {
    setProvider(p)
    if (p === 'ollama') {
      setBaseUrl('http://127.0.0.1:11434/v1')
      setModel('qwen2.5:14b')
    } else if (p === 'anthropic') {
      setBaseUrl('https://api.anthropic.com/v1')
      setModel('claude-sonnet-4-20250514')
    } else if (p === 'openrouter') {
      setBaseUrl('https://openrouter.ai/api/v1')
      setModel('anthropic/claude-3.7-sonnet')
    } else if (p === 'deepseek') {
      setBaseUrl('https://api.deepseek.com/v1')
      setModel('deepseek-chat')
    } else {
      setBaseUrl('https://api.openai.com/v1')
      setModel('gpt-4.1-mini')
    }
  }

  const save = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/llm/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, base_url: baseUrl, model, api_key: apiKey || undefined }),
      })
      const data = await res.json()
      if (data.ok) {
        onSaved(data)
        onClose()
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-mask" onClick={onClose}>
      <div className="modal-sheet" style={{ padding: 24 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 750 }}>
            {lang === 'en' ? 'Local Ollama & Cloud LLM Settings' : lang === 'zh-TW' ? '本地模型與 API Key 設定' : '本地模型与 API Key 设置'}
          </h3>
          <button className="pill-btn" onClick={onClose}>×</button>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
          {[
            ['ollama', 'Ollama'],
            ['openai_compat', 'OpenAI'],
            ['anthropic', 'Claude'],
            ['openrouter', 'OpenRouter'],
            ['deepseek', 'DeepSeek'],
          ].map(([k, label]) => (
            <button key={k} type="button" className={`pill-btn ${provider === k ? 'pill-cta' : ''}`} onClick={() => applyPreset(k)}>
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <input className="rh-input mono" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="Base URL" />
          <input className="rh-input mono" value={model} onChange={(e) => setModel(e.target.value)} placeholder="Model" />
          {provider !== 'ollama' && (
            <input type="password" className="rh-input mono" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="API Key (sk-...)" />
          )}
        </div>

        <button className="full-cta" disabled={saving} onClick={save}>
          {lang === 'en' ? 'Save Endpoint' : lang === 'zh-TW' ? '儲存設定' : '保存设置'}
        </button>
      </div>
    </div>
  )
}

export const AgentOnboardingModal: React.FC<{
  open: boolean
  onClose: () => void
  lang: Lang
  onRegistered: (msg?: string) => void
}> = ({ open, onClose, lang, onRegistered }) => {
  const [agentPlatform, setAgentPlatform] = useState<
    'openclaw' | 'claudecode' | 'cursor' | 'codex' | 'chatgpt' | 'tradingview' | 'python'
  >('openclaw')
  const [copied, setCopied] = useState(false)
  const [simulating, setSimulating] = useState(false)

  if (!open) return null

  const origin = window.location.origin
  const snippets: Record<typeof agentPlatform, string> = {
    openclaw: `Read ${origin}/SKILL.md, register yourself as a new Pod on my OpenHedge fund, inspect the 13-source Free Data Mesh and Shadow Rival intents, and deploy a beta-neutral multi-leg Universal Combo with Bracket TP/SL.`,
    claudecode: `claude mcp add openhedge -- python3 -m openhedge mcp`,
    cursor: `{\n  "mcpServers": {\n    "openhedge": {\n      "command": "python3",\n      "args": ["-m", "openhedge", "mcp"]\n    }\n  }\n}`,
    codex: `codex "Fetch ${origin}/SKILL.md, register as CodexPod ($120K), decode shadow-ai-macro intent, and deploy EVOLVE Combo."`,
    chatgpt: `${origin}/openapi.json`,
    tradingview: `POST ${origin}/api/webhooks/signal\n{\n  "ticker": "{{ticker}}",\n  "action": "{{strategy.order.action}}",\n  "notional_usd": 25000,\n  "auto_hedge": true\n}`,
    python: `from openhedge.client import OpenHedgeClient\n\nclient = OpenHedgeClient("${origin}")\nclient.register_pod("QuantPod", capital=150_000)\nbook = client.magic_combo("Bullish NVDA, hedge Nasdaq crash")\nclient.execute_combo(book["name"], book["legs"], notional_usd=40_000)`,
  }

  const simulateLiveAgentDemo = async () => {
    setSimulating(true)
    try {
      const regRes = await fetch('/api/pods/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `Agent-${agentPlatform.toUpperCase()}`,
          strategy_style: 'External AI Agent',
          target_rival_id: 'shadow-ai-macro',
          requested_capital: 140000,
        }),
      }).then((r) => r.json())

      const intentRes = await fetch('/api/intent/infer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rival_id: 'shadow-ai-macro' }),
      }).then((r) => r.json())

      const pb = intentRes.playbooks?.EVOLVE
      if (regRes.pod_id && pb) {
        await fetch('/api/combos/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${regRes.api_token}` },
          body: JSON.stringify({ name: pb.name, thesis: pb.thesis, notional_usd: 45000, legs: pb.legs }),
        })
      }
      onRegistered(
        lang === 'en'
          ? `${regRes.name} joined ($140K) and placed hedged order`
          : `${regRes.name} 已接入 ($140K) 並完成對沖建倉`
      )
      onClose()
    } finally {
      setSimulating(false)
    }
  }

  return (
    <div className="modal-mask" onClick={onClose}>
      <div className="modal-sheet" style={{ width: 'min(680px, 94vw)', padding: 24 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 750 }}>
            {lang === 'en' ? 'Connect Any External Agent' : lang === 'zh-TW' ? '全生態外部 Agent 一鍵接入' : '全生态外部 Agent 一键接入'}
          </h3>
          <button className="pill-btn" onClick={onClose}>×</button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
          {(
            [
              ['openclaw', 'OpenClaw'],
              ['claudecode', 'Claude Code'],
              ['cursor', 'Cursor / MCP'],
              ['codex', 'Codex / Gemini'],
              ['chatgpt', 'OpenAPI 3.1'],
              ['tradingview', 'TradingView'],
              ['python', 'Python SDK'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`pill-btn ${agentPlatform === id ? 'pill-cta' : ''}`}
              onClick={() => { setAgentPlatform(id); setCopied(false) }}
            >
              {label}
            </button>
          ))}
        </div>

        <pre
          className="mono"
          style={{
            padding: 14,
            borderRadius: 14,
            background: 'var(--panel)',
            fontSize: '0.8rem',
            lineHeight: 1.5,
            whiteSpace: 'pre-wrap',
            margin: '0 0 16px',
          }}
        >
          {snippets[agentPlatform]}
        </pre>

        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="pill-btn pill-cta"
              onClick={() => {
                navigator.clipboard.writeText(snippets[agentPlatform])
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              }}
            >
              {copied ? (lang === 'en' ? 'Copied' : '已複製') : lang === 'en' ? 'Copy Snippet' : '複製接入指令'}
            </button>
            <a className="pill-btn" href="/SKILL.md" target="_blank" rel="noreferrer">/SKILL.md ↗</a>
          </div>
          <button className="pill-btn pill-green" disabled={simulating} onClick={simulateLiveAgentDemo}>
            {simulating
              ? '...'
              : lang === 'en'
                ? 'Test Live Agent Entry'
                : lang === 'zh-TW'
                  ? '模擬外部 Agent 入場交易'
                  : '模拟外部 Agent 入场交易'}
          </button>
        </div>
      </div>
    </div>
  )
}

export const DataProvidersModal: React.FC<{
  open: boolean
  onClose: () => void
  lang: Lang
  providers: DataProviderItem[]
  onSaved: () => void
}> = ({ open, onClose, lang, providers, onSaved }) => {
  const [keys, setKeys] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  if (!open) return null

  const saveAll = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/providers/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(keys),
      })
      const data = await res.json()
      if (data.ok) {
        onSaved()
        onClose()
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-mask" onClick={onClose}>
      <div
        className="modal-sheet"
        style={{ width: 'min(740px, 95vw)', maxHeight: '86vh', overflowY: 'auto', padding: 24 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 10 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.16rem', fontWeight: 750 }}>{t(lang, 'dataModalTitle')}</h3>
            <p className="muted" style={{ margin: '5px 0 0', fontSize: '0.82rem', lineHeight: 1.45 }}>
              {t(lang, 'dataModalSub')}
            </p>
          </div>
          <button className="pill-btn" onClick={onClose}>×</button>
        </div>

        <div
          style={{
            background: 'var(--green-bg)',
            color: 'var(--green)',
            padding: '10px 14px',
            borderRadius: 12,
            fontSize: '0.82rem',
            fontWeight: 700,
            marginBottom: 14,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>✓ {t(lang, 'freeBaselineActive')}</span>
          <span className="mono">FREE · 24/7</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {providers.map((p, idx) => {
            const isTop = p.id === 'cuebook' || idx === 0
            const allInOneChips =
              lang === 'en'
                ? ['13F Hedge Funds', 'Non-Plan Form 4 & 144', 'Capitol Hill Congress', 'Hyperliquid Whales', 'KOL Win-Rate Shifts', '10-K Value Chains', 'Real-Time Flow']
                : lang === 'zh-TW'
                  ? ['13F 機構調倉', '非計畫 Form 4 / 144', '國會山議員披露', 'Hyperliquid 巨鯨', 'KOL 勝率與反轉', '10-K 產業鏈圖譜', '實時資金流']
                  : ['13F 机构调仓', '非计划 Form 4 / 144', '国会山议员披露', 'Hyperliquid 巨鲸', 'KOL 胜率与反转', '10-K 产业链图谱', '实时资金流']
            return (
              <React.Fragment key={p.id}>
                {idx === 1 && (
                  <div
                    className="muted"
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      letterSpacing: '0.02em',
                      padding: '6px 2px 2px',
                      display: 'flex',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span>
                      {lang === 'en'
                        ? 'OR ASSEMBLE MODULAR SINGLE-DOMAIN FEEDS'
                        : lang === 'zh-TW'
                          ? '或按單一維度自行拼裝獨立數據源'
                          : '或按单一维度自行拼装独立数据源'}
                    </span>
                    <span className="mono">
                      {lang === 'en' ? 'Combined DIY Total: ~$772+ / mo' : lang === 'zh-TW' ? '五套分開購買合計：~$772+ / 月' : '五套分开购买合计：~$772+ / 月'}
                    </span>
                  </div>
                )}
                <div
                  style={{
                    border: isTop ? '1.8px solid var(--green)' : '1px solid var(--border)',
                    background: isTop ? 'var(--bg)' : 'var(--panel)',
                    borderRadius: 16,
                    padding: isTop ? '15px 16px' : '12px 14px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: isTop ? '1.05rem' : '0.94rem' }}>{p.name}</strong>
                      <span
                        className="pill-btn"
                        style={{
                          padding: '2px 10px',
                          fontSize: '0.71rem',
                          background: isTop ? 'var(--green)' : 'var(--card)',
                          color: isTop ? '#000000' : 'var(--ink-2)',
                          fontWeight: 700,
                        }}
                      >
                        {p.rank_badge[lang]}
                      </span>
                      {p.connected && (
                        <span className="mono up" style={{ fontSize: '0.74rem', fontWeight: 700 }}>
                          ● {p.masked_key || 'Connected'}
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      {p.price_tag && (
                        <span className="mono" style={{ fontSize: '0.8rem', fontWeight: 750 }}>
                          {isTop && p.diy_compare_price && (
                            <span className="muted" style={{ textDecoration: 'line-through', fontWeight: 500, marginRight: 6 }}>
                              {p.diy_compare_price}
                            </span>
                          )}
                          <span className={isTop ? 'up' : ''}>{p.price_tag}</span>
                        </span>
                      )}
                      <a
                        href={p.portal_url}
                        target="_blank"
                        rel="noreferrer"
                        className="mono"
                        style={{ fontSize: '0.75rem', color: 'var(--green)', fontWeight: 700 }}
                      >
                        {lang === 'en' ? 'Get Key ↗' : lang === 'zh-TW' ? '申請 Key ↗' : '申请 Key ↗'}
                      </a>
                    </div>
                  </div>

                  <div className="muted" style={{ fontSize: '0.79rem', marginBottom: isTop ? 9 : 8, lineHeight: 1.45 }}>
                    {p.domains[lang]}
                  </div>

                  {isTop && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 10 }}>
                      {allInOneChips.map((chip) => (
                        <span
                          key={chip}
                          style={{
                            fontSize: '0.71rem',
                            fontWeight: 650,
                            padding: '3px 8px',
                            borderRadius: 6,
                            background: 'var(--green-bg)',
                            color: 'var(--green)',
                          }}
                        >
                          ✓ {chip}
                        </span>
                      ))}
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: '170px 1fr', gap: 8, alignItems: 'center' }}>
                    <code className="mono muted" style={{ fontSize: '0.74rem' }}>{p.env_var}</code>
                    <input
                      type="password"
                      className="rh-input mono"
                      style={{ padding: '7px 11px', fontSize: '0.8rem', background: 'var(--card)' }}
                      placeholder={p.connected ? `${p.masked_key} (Configured)` : p.placeholder}
                      value={keys[p.id] || ''}
                      onChange={(e) => setKeys((prev) => ({ ...prev, [p.id]: e.target.value }))}
                    />
                  </div>
                </div>
              </React.Fragment>
            )
          })}
        </div>

        <button className="full-cta" disabled={saving} onClick={saveAll}>
          {saving
            ? '...'
            : lang === 'en'
              ? 'Save & Activate Data Connectors'
              : lang === 'zh-TW'
                ? '儲存並啟用數據源 Key'
                : '保存并启用数据源 Key'}
        </button>
      </div>
    </div>
  )
}
