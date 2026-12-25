import React, { useState } from 'react'
import { Command } from 'cmdk'
import type { ShadowRival } from '../types'
import { fmtSignedPct } from './PodLeaderboardTable'

export const CommandPaletteModal: React.FC<{
  open: boolean
  onClose: () => void
  rivals: ShadowRival[]
  presets: any[]
  onSelectTab: (tab: 'arena' | 'intent' | 'studio' | 'mesh') => void
  onDecodeRival: (rivalId: string) => void
  onLoadPreset: (preset: any) => void
  onRunCycle: () => void
}> = ({ open, onClose, rivals, presets, onSelectTab, onDecodeRival, onLoadPreset, onRunCycle }) => {
  if (!open) return null

  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <Command label="OpenHedge Command">
          <Command.Input placeholder="Type command, benchmark fund, or synthetic structure..." autoFocus />
          <Command.List>
            <Command.Empty style={{ padding: 16, fontSize: '0.82rem', color: 'var(--muted)' }}>
              No matching command.
            </Command.Empty>

            <Command.Group heading="Desk Operations">
              <Command.Item onSelect={() => { onRunCycle(); onClose() }}>
                <span>Execute Pod Rebalance & Internal Crossing Cycle</span>
                <span className="mono muted">ENTER</span>
              </Command.Item>
              <Command.Item onSelect={() => { onSelectTab('arena'); onClose() }}>
                <span>Switch to Desk Ledger & Pod Allocations</span>
              </Command.Item>
              <Command.Item onSelect={() => { onSelectTab('studio'); onClose() }}>
                <span>Switch to Multi-Leg Structurer (Beta=0 Solver)</span>
              </Command.Item>
              <Command.Item onSelect={() => { onSelectTab('mesh'); onClose() }}>
                <span>Switch to 13-Feed Market & Macro Matrix</span>
              </Command.Item>
            </Command.Group>

            <Command.Group heading="Decode Benchmark Shadow Books">
              {rivals.map((r) => (
                <Command.Item key={r.rival_id} onSelect={() => { onDecodeRival(r.rival_id); onClose() }}>
                  <span>{r.name} — {r.archetype}</span>
                  <span className="mono">{fmtSignedPct(r.return_30d_pct)}</span>
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Group heading="Reference Synthetic Structures">
              {presets.map((p) => (
                <Command.Item key={p.slug} onSelect={() => { onLoadPreset(p); onClose() }}>
                  <span>{p.name}</span>
                  <span className="mono muted">{p.category}</span>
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
  current: any
  onSaved: (status: any) => void
}> = ({ open, onClose, current, onSaved }) => {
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
    <div className="overlay" onClick={onClose}>
      <div className="dialog" style={{ padding: 22 }} onClick={(e) => e.stopPropagation()}>
        <div className="section-head" style={{ marginBottom: 14 }}>
          <h3 className="section-title">Model Endpoint Configuration (Local Ollama or Cloud API)</h3>
          <button className="ctl ctl-xs" onClick={onClose}>Close</button>
        </div>
        <p className="muted" style={{ fontSize: '0.8rem', marginTop: 0 }}>
          OpenHedge operates without external keys using its quantitative microstructure solver. Configure a local Ollama server or API key to enable natural-language LLM reasoning on custom portfolio uploads. Credentials remain strictly in local process memory.
        </p>

        <div className="seg-bar" style={{ marginBottom: 14 }}>
          {[
            ['ollama', 'Ollama (Local)'],
            ['openai_compat', 'OpenAI'],
            ['anthropic', 'Anthropic'],
            ['openrouter', 'OpenRouter'],
            ['deepseek', 'DeepSeek'],
          ].map(([k, label]) => (
            <button key={k} type="button" className={provider === k ? 'active' : ''} onClick={() => applyPreset(k)}>
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <div className="eyebrow" style={{ marginBottom: 4 }}>BASE URL</div>
            <input className="field mono" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
          </div>
          <div>
            <div className="eyebrow" style={{ marginBottom: 4 }}>MODEL</div>
            <input className="field mono" value={model} onChange={(e) => setModel(e.target.value)} />
          </div>
          {provider !== 'ollama' && (
            <div>
              <div className="eyebrow" style={{ marginBottom: 4 }}>
                API KEY {current?.masked_key ? `(ACTIVE: ${current.masked_key})` : ''}
              </div>
              <input type="password" className="field mono" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="sk-..." />
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
          <button className="ctl" onClick={onClose}>Cancel</button>
          <button className="ctl ctl-solid" disabled={saving} onClick={save}>Apply Endpoint</button>
        </div>
      </div>
    </div>
  )
}

export const AgentOnboardingModal: React.FC<{
  open: boolean
  onClose: () => void
  onRegistered: (msg?: string) => void
}> = ({ open, onClose, onRegistered }) => {
  const [agentPlatform, setAgentPlatform] = useState<
    'openclaw' | 'claudecode' | 'cursor' | 'codex' | 'chatgpt' | 'tradingview' | 'python'
  >('openclaw')
  const [copied, setCopied] = useState(false)
  const [simulating, setSimulating] = useState(false)

  if (!open) return null

  const origin = window.location.origin
  const snippets: Record<typeof agentPlatform, { title: string; code: string }> = {
    openclaw: {
      title: 'OpenClaw / NanoBot / Universal SKILL.md',
      code: `Read ${origin}/SKILL.md, register yourself as a new Pod on my OpenHedge fund, inspect the 13-source Free Data Mesh and Shadow Rival intents, and deploy a beta-neutral multi-leg Universal Combo with Bracket TP/SL.`,
    },
    claudecode: {
      title: 'Claude Code CLI (Native MCP + SKILL.md)',
      code: `claude mcp add openhedge -- python3 -m openhedge mcp\n\n# Or instruct Claude Code directly:\nRead ${origin}/SKILL.md and join OpenHedge as "ClaudeQuantPod".`,
    },
    cursor: {
      title: 'Cursor / Windsurf / Cline / Antigravity (.cursor/mcp.json)',
      code: `{\n  "mcpServers": {\n    "openhedge": {\n      "command": "python3",\n      "args": ["-m", "openhedge", "mcp"]\n    }\n  }\n}`,
    },
    codex: {
      title: 'OpenAI Codex CLI / Gemini CLI',
      code: `codex "Fetch ${origin}/SKILL.md, register as CodexPod ($120K quota), decode shadow-ai-macro intent, and execute the EVOLVE beta-neutral structure."`,
    },
    chatgpt: {
      title: 'ChatGPT Custom GPTs / Dify / Coze (OpenAPI 3.1 Schema)',
      code: `${origin}/openapi.json`,
    },
    tradingview: {
      title: 'TradingView PineScript / n8n / Zapier Auto-Hedge Webhook',
      code: `POST ${origin}/api/webhooks/signal\n{\n  "ticker": "{{ticker}}",\n  "action": "{{strategy.order.action}}",\n  "notional_usd": 25000,\n  "auto_hedge": true\n}`,
    },
    python: {
      title: 'Python SDK (LangChain / CrewAI / AutoGen / Notebooks)',
      code: `from openhedge.client import OpenHedgeClient\n\nclient = OpenHedgeClient("${origin}")\nclient.register_pod("QuantNotebookPod", capital=150_000)\nbook = client.magic_combo("Long NVDA and BTC, neutralize Nasdaq beta")\nclient.execute_combo(book["name"], book["legs"], notional_usd=40_000)`,
    },
  }

  const active = snippets[agentPlatform]

  const simulateLiveAgentDemo = async () => {
    setSimulating(true)
    try {
      const regRes = await fetch('/api/pods/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `Pod-${agentPlatform.toUpperCase()}`,
          strategy_style: 'External Agent Mandate',
          target_rival_id: 'shadow-ai-macro',
          requested_capital: 140000,
          description: `Connected via ${active.title}`,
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
          body: JSON.stringify({
            name: pb.name,
            thesis: pb.thesis,
            notional_usd: 45000,
            take_profit_pct: 11.0,
            stop_loss_pct: 4.0,
            legs: pb.legs,
          }),
        })
      }
      onRegistered(`Registered external pod "${regRes.name}" ($140K) and executed hedged structure.`)
      onClose()
    } finally {
      setSimulating(false)
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" style={{ width: 'min(720px, 94vw)', padding: 22 }} onClick={(e) => e.stopPropagation()}>
        <div className="section-head" style={{ marginBottom: 12 }}>
          <h3 className="section-title">External Agent Protocol Hub (SKILL.md · MCP · OpenAPI 3.1 · Webhook · SDK)</h3>
          <button className="ctl ctl-xs" onClick={onClose}>Close</button>
        </div>

        <div className="seg-bar" style={{ marginBottom: 14, flexWrap: 'wrap' }}>
          {(
            [
              ['openclaw', 'OpenClaw'],
              ['claudecode', 'Claude Code'],
              ['cursor', 'Cursor / MCP'],
              ['codex', 'Codex / Gemini'],
              ['chatgpt', 'OpenAPI 3.1'],
              ['tradingview', 'Webhook'],
              ['python', 'Python SDK'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" className={agentPlatform === id ? 'active' : ''} onClick={() => { setAgentPlatform(id); setCopied(false) }}>
              {label}
            </button>
          ))}
        </div>

        <div className="eyebrow" style={{ marginBottom: 6 }}>{active.title}</div>
        <pre
          className="mono"
          style={{
            padding: 13,
            background: 'var(--surface)',
            border: '1px solid var(--line)',
            fontSize: '0.78rem',
            lineHeight: 1.5,
            overflowX: 'auto',
            whiteSpace: 'pre-wrap',
            margin: '0 0 14px',
          }}
        >
          {active.code}
        </pre>

        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="ctl ctl-solid"
              onClick={() => {
                navigator.clipboard.writeText(active.code)
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              }}
            >
              {copied ? 'Copied' : 'Copy Configuration'}
            </button>
            <a className="ctl" href="/SKILL.md" target="_blank" rel="noreferrer">/SKILL.md ↗</a>
            <a className="ctl" href="/openapi.json" target="_blank" rel="noreferrer">/openapi.json ↗</a>
          </div>
          <button className="ctl ctl-signal" disabled={simulating} onClick={simulateLiveAgentDemo}>
            {simulating ? 'Connecting...' : 'Simulate Live Agent Pod Entry'}
          </button>
        </div>
      </div>
    </div>
  )
}
