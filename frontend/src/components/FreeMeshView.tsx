import React from 'react'
import { ExternalLink, Globe, Radio, Sparkles } from 'lucide-react'
import { t } from '../i18n'
import type { ComboLeg, Lang } from '../types'

export const FreeMeshView: React.FC<{
  lang: Lang
  mesh: any
  markets: any
  onLoadCarryCombo: (name: string, thesis: string, legs: ComboLeg[]) => void
}> = ({ lang, mesh, markets, onLoadCarryCombo }) => {
  const vix = mesh?.macro_regime?.vix
  const us10y = mesh?.macro_regime?.us10y_yield
  const fng = mesh?.fear_greed
  const fx = mesh?.global_fx
  const llama = mesh?.onchain_liquidity

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header + 13 Zero-Key Connector Status Chips */}
      <div className="bento-card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <Globe size={19} color="var(--accent)" />
              {t(lang, 'meshTitle')}
            </h2>
            <div className="card-subtitle">{t(lang, 'meshSub')}</div>
          </div>
          <span className="badge badge-up">
            <Radio size={12} /> {mesh?.connectors_count ?? 13} Zero-Key Feeds Online
          </span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
          {(mesh?.connectors || []).map((c: any) => (
            <span key={c.id} className="badge badge-neutral" style={{ padding: '4px 10px' }}>
              <span className="live-dot" style={{ width: 6, height: 6, marginRight: 4 }} />
              <strong>{c.name}</strong> · <span style={{ color: 'var(--ink-muted)' }}>{c.category}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Macro Regime Row: VIX, US10Y, USD/JPY Carry, Fear & Greed, Global Stablecoins */}
      <div className="bento-kpi-row">
        <div className="bento-card">
          <div className="kpi-label">CBOE VIX & US 10Y YIELD</div>
          <div className="kpi-value mono">
            {vix?.value ?? '—'} <span style={{ fontSize: '0.95rem', color: 'var(--ink-muted)' }}>/ {us10y?.value ?? '—'}%</span>
          </div>
          <div className="kpi-foot">
            <span className="badge badge-blue">{mesh?.macro_regime?.vol_regime || 'NORMAL_DISPERSION'}</span>
          </div>
        </div>

        <div className="bento-card">
          <div className="kpi-label">GLOBAL FX CARRY (ECB)</div>
          <div className="kpi-value mono">¥{fx?.USDJPY ?? '—'}</div>
          <div className="kpi-foot mono">
            CHF {fx?.USDCHF ?? '—'} · CNY {fx?.USDCNY ?? '—'}
          </div>
        </div>

        <div className="bento-card">
          <div className="kpi-label">CRYPTO FEAR & GREED</div>
          <div className="kpi-value mono">{fng?.score ?? '—'}/100</div>
          <div className="kpi-foot">
            <span className={`badge ${(fng?.score ?? 50) <= 30 ? 'badge-down' : 'badge-amber'}`}>
              {fng?.classification || 'Neutral'}
            </span>
          </div>
        </div>

        <div className="bento-card">
          <div className="kpi-label">DEFILLAMA STABLECOIN LIQUIDITY</div>
          <div className="kpi-value mono">${llama?.top_stablecoins_mcap_billion_usd ?? '—'}B</div>
          <div className="kpi-foot mono">
            {(llama?.stablecoins || [])
              .slice(0, 2)
              .map((s: any) => `${s.symbol} $${s.circulating_billion_usd}B (${s.change_7d_pct >= 0 ? '+' : ''}${s.change_7d_pct}%)`)
              .join(' · ')}
          </div>
        </div>
      </div>

      {/* Middle 2-Col: CEX-vs-DEX Funding Arb (OKX vs Hyperliquid) + 24/7 xyz Equity Perps */}
      <div className="grid-main-2col">
        <div className="bento-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">24/7 Equity & Commodity Perps (HIP-3 xyz) + Funding Carry</h3>
              <div className="card-subtitle">Live Hyperliquid 24/7 mark prices, annualized funding rates & 24h notional volume</div>
            </div>
          </div>
          <div className="data-table-wrap">
            <table className="data-table mono">
              <thead>
                <tr>
                  <th>Contract</th>
                  <th>Mark Price</th>
                  <th>24h %</th>
                  <th>Funding APR</th>
                  <th>24h Volume</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {(markets?.xyz_equity_perps || []).slice(0, 10).map((q: any) => (
                  <tr key={q.symbol}>
                    <td>
                      <strong>{q.symbol}</strong>
                    </td>
                    <td>${Number(q.price).toLocaleString()}</td>
                    <td className={q.change_24h_pct >= 0 ? 'text-up' : 'text-down'}>
                      {q.change_24h_pct >= 0 ? '+' : ''}
                      {q.change_24h_pct}%
                    </td>
                    <td className={q.funding_annual_pct < 0 ? 'text-up' : ''}>
                      {q.funding_annual_pct >= 0 ? '+' : ''}
                      {q.funding_annual_pct}%
                    </td>
                    <td>${(Number(q.volume_24h_usd || 0) / 1e6).toFixed(2)}M</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          onLoadCarryCombo(
                            `Beta-Neutral ${q.symbol.replace('xyz:', '')} vs NDX`,
                            `Isolate 24/7 ${q.symbol} alpha & funding (${q.funding_annual_pct}% APR) hedged against xyz:XYZ100.`,
                            [
                              { symbol: q.symbol, side: q.funding_annual_pct <= 0 ? 'LONG' : 'SHORT', weight: 0.5, leverage: 2 },
                              { symbol: 'xyz:XYZ100', side: q.funding_annual_pct <= 0 ? 'SHORT' : 'LONG', weight: 0.5, leverage: 2 },
                            ]
                          )
                        }
                      >
                        <Sparkles size={11} /> Pair vs NDX
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bento-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">CEX × DEX Funding Spread (OKX vs Hyperliquid)</h3>
              <div className="card-subtitle">Cross-exchange perpetual swap basis & annualized funding arbitrage</div>
            </div>
          </div>
          <div className="data-table-wrap">
            <table className="data-table mono">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>HL APR</th>
                  <th>OKX APR</th>
                  <th>Net Edge</th>
                  <th>Basis</th>
                </tr>
              </thead>
              <tbody>
                {(mesh?.okx_vs_hl_arb || []).map((a: any) => (
                  <tr key={a.symbol}>
                    <td>
                      <strong>{a.symbol}</strong>
                    </td>
                    <td>{a.hl_funding_annual_pct}%</td>
                    <td>{a.okx_funding_annual_pct}%</td>
                    <td className="text-up">+{a.net_carry_edge_annual_pct}%</td>
                    <td>{a.price_spread_bps} bps</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Bottom 3-Col: Polymarket + Kalshi + SEC EDGAR & Live Headlines */}
      <div className="grid-3col">
        <div className="bento-card">
          <h3 className="card-title" style={{ marginBottom: 10 }}>
            Polymarket Event Tail Contracts
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {(markets?.polymarket || []).slice(0, 5).map((m: any) => (
              <div
                key={m.symbol}
                style={{
                  padding: '8px 10px',
                  borderRadius: 9,
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-hairline)',
                  fontSize: '0.8rem',
                }}
              >
                <div style={{ fontWeight: 600, marginBottom: 4 }}>{m.question}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }} className="mono">
                  <span className="badge badge-blue">YES {(m.yes_price * 100).toFixed(1)}¢</span>
                  <span style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                    24h Vol ${(Number(m.volume_24h_usd || 0) / 1e3).toFixed(0)}K
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bento-card">
          <h3 className="card-title" style={{ marginBottom: 10 }}>
            Kalshi Regulated US Event Markets
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {(mesh?.kalshi_events || []).slice(0, 5).map((k: any) => (
              <div
                key={k.ticker}
                style={{
                  padding: '8px 10px',
                  borderRadius: 9,
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-hairline)',
                  fontSize: '0.8rem',
                }}
              >
                <div style={{ fontWeight: 600, marginBottom: 4 }}>{k.title}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }} className="mono">
                  <span className="badge badge-indigo">YES {(k.yes_prob * 100).toFixed(1)}%</span>
                  <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>{k.ticker}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bento-card">
          <h3 className="card-title" style={{ marginBottom: 10 }}>
            SEC EDGAR Filings & Live Macro RSS
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {(mesh?.sec_recent_filings || []).slice(0, 4).map((f: any, idx: number) => (
              <a
                key={`sec-${idx}`}
                href={f.url}
                target="_blank"
                rel="noreferrer"
                style={{
                  padding: '7px 10px',
                  borderRadius: 8,
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-hairline)',
                  fontSize: '0.78rem',
                  color: 'inherit',
                  textDecoration: 'none',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span>
                  <span className="badge badge-amber mono" style={{ marginRight: 6 }}>
                    SEC {f.form}
                  </span>
                  <strong>{f.ticker}</strong> · {f.headline || f.filing_date}
                </span>
                <ExternalLink size={12} color="var(--ink-muted)" />
              </a>
            ))}
            {(mesh?.live_headlines || []).slice(0, 3).map((n: any, idx: number) => (
              <a
                key={`news-${idx}`}
                href={n.url}
                target="_blank"
                rel="noreferrer"
                style={{ fontSize: '0.77rem', color: 'var(--ink-secondary)', textDecoration: 'none', padding: '4px 2px' }}
              >
                • {n.title}
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
