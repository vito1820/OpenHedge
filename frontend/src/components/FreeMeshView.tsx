import React from 'react'
import type { ComboLeg, Lang } from '../types'
import { fmtSignedPct } from './PodLeaderboardTable'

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
    <div style={{ paddingTop: 22, paddingBottom: 56 }}>
      {/* Macro & Liquidity Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 24,
          paddingBottom: 20,
          borderBottom: '1px solid var(--line)',
          marginBottom: 24,
        }}
      >
        <div>
          <div className="eyebrow">CBOE VIX / US 10Y TREASURY</div>
          <div className="serif-num" style={{ fontSize: '1.85rem', margin: '4px 0' }}>
            {vix?.value ?? '—'} <span className="muted" style={{ fontSize: '1.1rem' }}>/ {us10y?.value ?? '—'}%</span>
          </div>
          <div className="mono muted" style={{ fontSize: '0.75rem' }}>{mesh?.macro_regime?.vol_regime || 'NORMAL_DISPERSION'}</div>
        </div>
        <div>
          <div className="eyebrow">ECB FX REFERENCE (USD/JPY)</div>
          <div className="serif-num" style={{ fontSize: '1.85rem', margin: '4px 0' }}>¥{fx?.USDJPY ?? '—'}</div>
          <div className="mono muted" style={{ fontSize: '0.75rem' }}>CHF {fx?.USDCHF ?? '—'} · CNY {fx?.USDCNY ?? '—'}</div>
        </div>
        <div>
          <div className="eyebrow">SENTIMENT REGIME</div>
          <div className="serif-num" style={{ fontSize: '1.85rem', margin: '4px 0' }}>{fng?.score ?? '—'} / 100</div>
          <div className="mono muted" style={{ fontSize: '0.75rem' }}>{fng?.classification || 'Neutral'}</div>
        </div>
        <div>
          <div className="eyebrow">STABLECOIN FLOAT (DEFILLAMA)</div>
          <div className="serif-num" style={{ fontSize: '1.85rem', margin: '4px 0' }}>${llama?.top_stablecoins_mcap_billion_usd ?? '—'}B</div>
          <div className="mono muted" style={{ fontSize: '0.75rem' }}>{mesh?.connectors_count ?? 13} public feeds synchronized</div>
        </div>
      </div>

      <div className="workspace-split-equal" style={{ paddingTop: 0, paddingBottom: 0 }}>
        {/* Left: 24/7 HIP-3 Equity & Commodity Perps */}
        <div className="col-divider-right">
          <div className="section-block">
            <div className="section-head">
              <h3 className="section-title">Hyperliquid HIP-3 24/7 Equity & Commodity Perps</h3>
              <span className="section-note">Live mark, annualized funding & 24h notional</span>
            </div>
            <table className="ledger-table mono">
              <thead>
                <tr>
                  <th>Contract</th>
                  <th className="num">Mark</th>
                  <th className="num">24h</th>
                  <th className="num">Funding APR</th>
                  <th className="num">24h Vol</th>
                  <th className="num">Structure</th>
                </tr>
              </thead>
              <tbody>
                {(markets?.xyz_equity_perps || []).slice(0, 11).map((q: any) => (
                  <tr key={q.symbol}>
                    <td><strong>{q.symbol}</strong></td>
                    <td className="num">${Number(q.price).toLocaleString()}</td>
                    <td className={`num ${q.change_24h_pct >= 0 ? 'pos' : 'neg'}`}>{fmtSignedPct(q.change_24h_pct)}</td>
                    <td className={`num ${q.funding_annual_pct < 0 ? 'pos' : ''}`}>{fmtSignedPct(q.funding_annual_pct)}</td>
                    <td className="num muted">${(Number(q.volume_24h_usd || 0) / 1e6).toFixed(1)}M</td>
                    <td className="num">
                      <button
                        type="button"
                        className="ctl ctl-xs"
                        onClick={() =>
                          onLoadCarryCombo(
                            `${q.symbol.replace('xyz:', '')} Market-Neutral Pair`,
                            `Isolate 24/7 ${q.symbol} alpha & funding (${q.funding_annual_pct}% APR) hedged against xyz:XYZ100.`,
                            [
                              { symbol: q.symbol, side: q.funding_annual_pct <= 0 ? 'LONG' : 'SHORT', weight: 0.5, leverage: 2 },
                              { symbol: 'xyz:XYZ100', side: q.funding_annual_pct <= 0 ? 'SHORT' : 'LONG', weight: 0.5, leverage: 2 },
                            ]
                          )
                        }
                      >
                        Pair
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="section-block">
            <div className="section-head">
              <h3 className="section-title">Polymarket & Kalshi Binary Event Markets</h3>
              <span className="section-note">Implied event probabilities</span>
            </div>
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Venue</th>
                  <th>Contract Question</th>
                  <th className="num">Implied YES</th>
                </tr>
              </thead>
              <tbody>
                {(markets?.polymarket || []).slice(0, 4).map((m: any) => (
                  <tr key={m.symbol}>
                    <td className="mono muted" style={{ fontSize: '0.73rem' }}>POLY</td>
                    <td>{m.question}</td>
                    <td className="num mono" style={{ fontWeight: 600 }}>{(m.yes_price * 100).toFixed(1)}%</td>
                  </tr>
                ))}
                {(mesh?.kalshi_events || []).slice(0, 4).map((k: any) => (
                  <tr key={k.ticker}>
                    <td className="mono muted" style={{ fontSize: '0.73rem' }}>KALSHI</td>
                    <td>{k.title}</td>
                    <td className="num mono" style={{ fontWeight: 600 }}>{(k.yes_prob * 100).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Cross-Exchange Funding Arb + SEC EDGAR + Headlines */}
        <div>
          <div className="section-block">
            <div className="section-head">
              <h3 className="section-title">CEX × DEX Perpetual Funding Spread (OKX vs Hyperliquid)</h3>
              <span className="section-note">Annualized carry differential</span>
            </div>
            <table className="ledger-table mono">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th className="num">HL APR</th>
                  <th className="num">OKX APR</th>
                  <th className="num">Carry Spread</th>
                  <th className="num">Basis</th>
                </tr>
              </thead>
              <tbody>
                {(mesh?.okx_vs_hl_arb || []).map((a: any) => (
                  <tr key={a.symbol}>
                    <td><strong>{a.symbol}</strong></td>
                    <td className="num">{fmtSignedPct(a.hl_funding_annual_pct)}</td>
                    <td className="num">{fmtSignedPct(a.okx_funding_annual_pct)}</td>
                    <td className="num pos" style={{ fontWeight: 600 }}>+{a.net_carry_edge_annual_pct.toFixed(2)}%</td>
                    <td className="num muted">{a.price_spread_bps} bps</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="section-block">
            <div className="section-head">
              <h3 className="section-title">SEC EDGAR Filings & Macro Tape</h3>
              <span className="section-note">Primary disclosures</span>
            </div>
            {(mesh?.sec_recent_filings || []).slice(0, 5).map((f: any, idx: number) => (
              <div key={`sec-${idx}`} className="blotter-row" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>
                  <strong className="mono">{f.ticker}</strong> · <span className="mono muted">Form {f.form}</span>
                  {f.headline ? ` — ${f.headline}` : ''}
                </span>
                <a href={f.url} target="_blank" rel="noreferrer" className="mono" style={{ color: 'var(--signal)' }}>
                  {f.filing_date} ↗
                </a>
              </div>
            ))}
            {(mesh?.live_headlines || []).slice(0, 4).map((n: any, idx: number) => (
              <div key={`n-${idx}`} className="blotter-row">
                <a href={n.url} target="_blank" rel="noreferrer">
                  {n.title}
                </a>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
