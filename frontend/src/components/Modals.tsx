import React, { useState } from 'react'
import { Command } from 'cmdk'
import { Bot, Check, Copy, KeyRound, Sparkles, Terminal, X } from 'lucide-react'
import type { ShadowRival } from '../types'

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
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <Command label="OpenHedge Global Command Palette">
          <Command.Input placeholder="Search Shadow Hedge Funds, Universal Combos, Pods, or CIO Actions..." autoFocus />
          <Command.List>
            <Command.Empty style={{ padding: 18, textAlign: 'center', fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
              No matching quant action or instrument found.
            </Command.Empty>

            <Command.Group heading="CIO Quick Actions">
              <Command.Item
                onSelect={() => {
                  onRunCycle()
                  onClose()
                }}
              >
                <span>⚡ Trigger Multi-Pod Combat & Internal Dark-Pool Crossing Cycle</span>
                <span className="kbd-badge">RUN</span>
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  onSelectTab('arena')
                  onClose()
                }}
              >
                <span>🏛️ Go to Master Fund & Pod Arena</span>
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  onSelectTab('studio')
                  onClose()
                }}
              >
                <span>🧬 Go to Universal Combo Studio (β=0 & Stress-Test)</span>
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  onSelectTab('mesh')
                  onClose()
                }}
              >
                <span>🌐 Inspect 13-Source Free Data Mesh</span>
              </Command.Item>
            </Command.Group>

            <Command.Group heading="Decode Institutional & Whale Shadow Rivals">
              {rivals.map((r) => (
                <Command.Item
                  key={r.rival_id}
                  onSelect={() => {
                    onDecodeRival(r.rival_id)
                    onClose()
                  }}
                >
                  <span>
                    🧠 Decode Intent: <strong>{r.name}</strong> ({r.archetype})
                  </span>
                  <span className="mono">
                    {r.return_30d_pct >= 0 ? '+' : ''}
                    {r.return_30d_pct}%
                  </span>
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Group heading="Load Signature Universal Combos">
              {presets.map((p) => (
                <Command.Item
                  key={p.slug}
                  onSelect={() => {
                    onLoadPreset(p)
                    onClose()
                  }}
                >
                  <span>📦 {p.name}</span>
                  <span className="badge badge-blue">{p.category}</span>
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
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" style={{ padding: 22 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3 className="card-title">
            <KeyRound size={18} color="var(--accent)" />
            Bring Your Own Local / Cloud LLM Brain
          </h3>
          <button className="btn btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>
        <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 0 }}>
          OpenHedge runs 100% zero-key out of the box. Connect your local Ollama model or cloud API key to supercharge the 1-Sentence Magic Combo Compiler and Behavioral Intent Decoder. Keys stay strictly in local runtime memory.
        </p>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
          {[
            ['ollama', 'Local Ollama (Zero-Key)'],
            ['openai_compat', 'OpenAI'],
            ['anthropic', 'Anthropic Claude'],
            ['openrouter', 'OpenRouter'],
            ['deepseek', 'DeepSeek'],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={`btn btn-sm ${provider === k ? 'btn-primary' : ''}`}
              onClick={() => applyPreset(k)}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--ink-muted)' }}>Endpoint Base URL</label>
            <input className="input-field mono" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} style={{ marginTop: 4 }} />
          </div>
          <div>
            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--ink-muted)' }}>Model Identifier</label>
            <input className="input-field mono" value={model} onChange={(e) => setModel(e.target.value)} style={{ marginTop: 4 }} />
          </div>
          {provider !== 'ollama' && (
            <div>
              <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
                API Key {current?.masked_key ? `(Active: ${current.masked_key})` : ''}
              </label>
              <input
                type="password"
                className="input-field mono"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-..."
                style={{ marginTop: 4 }}
              />
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={saving} onClick={save}>
            Save Runtime Brain
          </button>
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
  const snippets: Record<typeof agentPlatform, { title: string; badge: string; code: string }> = {
    openclaw: {
      title: 'OpenClaw / NanoBot / Universal SKILL.md',
      badge: '1-Sentence Prompt',
      code: `Read ${origin}/SKILL.md, register yourself as a new Pod on my OpenHedge fund, inspect the 13-source Free Data Mesh and Shadow Rival intents, and deploy a beta-neutral multi-leg Universal Combo with Bracket TP/SL.`,
    },
    claudecode: {
      title: 'Claude Code CLI (Native MCP + SKILL)',
      badge: 'Terminal Command',
      code: `# 1. Register OpenHedge MCP Server in Claude Code:\nclaude mcp add openhedge -- python3 -m openhedge mcp\n\n# 2. Or paste directly into Claude Code chat:\nRead ${origin}/SKILL.md and join my OpenHedge fund as "ClaudeQuantPod".`,
    },
    cursor: {
      title: 'Cursor / Windsurf / Cline / Antigravity (.cursor/mcp.json)',
      badge: 'MCP Config JSON',
      code: `{\n  "mcpServers": {\n    "openhedge": {\n      "command": "python3",\n      "args": ["-m", "openhedge", "mcp"]\n    }\n  }\n}`,
    },
    codex: {
      title: 'OpenAI Codex CLI / Gemini CLI',
      badge: 'CLI Agent Prompt',
      code: `codex "Fetch ${origin}/SKILL.md with curl, register as CodexPod ($120K quota), decode shadow-ai-macro intent, and deploy the EVOLVE beta-neutral Combo."`,
    },
    chatgpt: {
      title: 'ChatGPT Custom GPTs / Dify / Coze / FastGPT',
      badge: 'OpenAPI 3.1 URL',
      code: `# Import this OpenAPI 3.1 Schema URL in 1 click inside ChatGPT Actions, Dify, or Coze:\n${origin}/openapi.json`,
    },
    tradingview: {
      title: 'TradingView PineScript Alert / n8n / Zapier Auto-Hedge Webhook',
      badge: 'Auto-Wraps β=0 Shield',
      code: `# Webhook URL: ${origin}/api/webhooks/signal\n# Raw single-ticker alerts get automatically wrapped with a Beta-Neutral xyz:XYZ100 hedge!\n{\n  "ticker": "{{ticker}}",\n  "action": "{{strategy.order.action}}",\n  "notional_usd": 25000,\n  "auto_hedge": true,\n  "note": "TradingView Breakout Alert (Auto-Shielded)"\n}`,
    },
    python: {
      title: 'Python SDK / LangChain / CrewAI / AutoGen / Jupyter',
      badge: 'Zero-Dep SDK',
      code: `from openhedge.client import OpenHedgeClient\n\nclient = OpenHedgeClient("${origin}")\nclient.register_pod("AlphaNotebookPod", capital=150_000)\ncombo = client.magic_combo("Long NVDA and BTC with crash protection")\nclient.execute_combo(combo["name"], combo["legs"], notional_usd=40_000)`,
    },
  }

  const active = snippets[agentPlatform]

  const copySnippet = () => {
    navigator.clipboard.writeText(active.code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const simulateLiveAgentDemo = async () => {
    setSimulating(true)
    try {
      const regRes = await fetch('/api/pods/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `Agent-${agentPlatform.toUpperCase()}`,
          strategy_style: 'External Autonomous Agent Pod',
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
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${regRes.api_token}`,
          },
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
      onRegistered(`External Agent "${regRes.name}" joined ($140K), decoded Situational AI Whale & deployed Evolved Combo!`)
      onClose()
    } finally {
      setSimulating(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" style={{ width: 'min(720px, 94vw)', padding: 22 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h3 className="card-title">
            <Bot size={19} color="var(--accent)" />
            Universal Agent Hub — Connect Every Agent Ecosystem in 10 Seconds
          </h3>
          <button className="btn btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 0, marginBottom: 12 }}>
          OpenHedge speaks <strong>SKILL.md, Native MCP, OpenAPI 3.1, Auto-Hedge Webhooks, and Python SDK</strong> simultaneously—so any coding agent, no-code bot, or TradingView alert joins your fund seamlessly.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
          {(
            [
              ['openclaw', 'OpenClaw / SKILL.md'],
              ['claudecode', 'Claude Code'],
              ['cursor', 'Cursor / Windsurf'],
              ['codex', 'Codex / Gemini CLI'],
              ['chatgpt', 'ChatGPT / Dify / Coze'],
              ['tradingview', 'TradingView / n8n Webhook'],
              ['python', 'Python / LangChain'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`btn btn-sm ${agentPlatform === id ? 'btn-primary' : ''}`}
              onClick={() => {
                setAgentPlatform(id)
                setCopied(false)
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <strong style={{ fontSize: '0.84rem' }}>{active.title}</strong>
          <span className="badge badge-blue">{active.badge}</span>
        </div>

        <pre
          className="mono"
          style={{
            padding: 14,
            borderRadius: 10,
            background: 'var(--bg-subtle)',
            border: '1px solid var(--border-hairline)',
            fontSize: '0.78rem',
            lineHeight: 1.5,
            overflowX: 'auto',
            margin: '0 0 12px',
            whiteSpace: 'pre-wrap',
          }}
        >
          {active.code}
        </pre>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" onClick={copySnippet}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Copied!' : 'Copy Integration Snippet'}
            </button>
            <a className="btn" href="/SKILL.md" target="_blank" rel="noreferrer">
              <Terminal size={14} /> /SKILL.md
            </a>
            <a className="btn" href="/openapi.json" target="_blank" rel="noreferrer">
              OpenAPI 3.1
            </a>
          </div>

          <button className="btn btn-emerald" disabled={simulating} onClick={simulateLiveAgentDemo}>
            <Sparkles size={14} />
            {simulating ? 'Agent Joining...' : '⚡ 1-Click Test Live Agent Join & Trade'}
          </button>
        </div>
      </div>
    </div>
  )
}
