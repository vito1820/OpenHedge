import React from 'react'
import { t } from '../i18n'
import type { ComboLeg, Lang } from '../types'
import { fmtPct } from './OrderTicketRail'
import { MiniSparkline } from './RobinhoodCharts'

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
    <div className="rh-single">
      <h1 style={{ fontSize: '1.75rem', fontWeight: 750, letterSpacing: '-0.035em', margin: '0 0 6px' }}>
        {t(lang, 'marketsHeader')}
      </h1>
      <p className="muted" style={{ margin: '0 0 22px', fontSize: '0.9rem' }}>
        {t(lang, 'marketsSub')}
      </p>

      <div className="stat-strip">
        <div className="stat-tile">
          <div className="stat-label">{t(lang, 'vixRatesTitle')}</div>
          <div className="stat-num mono">
            {vix?.value ?? '—'} <span className="muted" style={{ fontWeight: 500 }}>/ {us10y?.value ?? '—'}%</span>
          </div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">{t(lang, 'fxCarryTitle')}</div>
          <div className="stat-num mono">¥{fx?.USDJPY ?? '—'}</div>
          <div className="stat-sub mono">CHF {fx?.USDCHF ?? '—'} · CNY {fx?.USDCNY ?? '—'}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">{t(lang, 'fearGreedTitle')}</div>
          <div className="stat-num mono">{fng?.score ?? '—'} / 100</div>
          <div className="stat-sub">{fng?.classification || ''}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">{t(lang, 'stablecoinTitle')}</div>
          <div className="stat-num mono">${llama?.top_stablecoins_mcap_billion_usd ?? '—'}B</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 44 }}>
        <div>
          <h2 className="sec-title" style={{ marginBottom: 12 }}>{t(lang, 'xyzPerpsTitle')}</h2>
          <div className="rh-list">
            {(markets?.xyz_equity_perps || []).slice(0, 10).map((q: any) => (
              <div key={q.symbol} className="rh-row">
                <div>
                  <div className="rh-row-title">{q.symbol.replace('xyz:', '')}</div>
                  <div className="rh-row-sub mono">
                    {t(lang, 'fundingApr')} {fmtPct(q.funding_annual_pct)} · ${(Number(q.volume_24h_usd || 0) / 1e6).toFixed(1)}M
                  </div>
                </div>
                <MiniSparkline seed={q.symbol} changePct={q.change_24h_pct} />
                <div className="rh-row-right">
                  <div>
                    <div className="mono" style={{ fontWeight: 700 }}>${Number(q.price).toLocaleString()}</div>
                    <button
                      type="button"
                      className="pill-btn"
                      style={{ padding: '2px 8px', fontSize: '0.72rem', marginTop: 3 }}
                      onClick={() =>
                        onLoadCarryCombo(
                          `${q.symbol.replace('xyz:', '')} Beta-Neutral Pair`,
                          `24/7 ${q.symbol} hedged against xyz:XYZ100`,
                          [
                            { symbol: q.symbol, side: q.funding_annual_pct <= 0 ? 'LONG' : 'SHORT', weight: 0.5, leverage: 2 },
                            { symbol: 'xyz:XYZ100', side: q.funding_annual_pct <= 0 ? 'SHORT' : 'LONG', weight: 0.5, leverage: 2 },
                          ]
                        )
                      }
                    >
                      {t(lang, 'pairTradeBtn')}
                    </button>
                  </div>
                  <span className={`price-chip mono ${q.change_24h_pct >= 0 ? 'up' : 'down'}`}>
                    {fmtPct(q.change_24h_pct)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="sec-title" style={{ marginBottom: 12 }}>{t(lang, 'cexArbTitle')}</h2>
          <div className="rh-list" style={{ marginBottom: 28 }}>
            {(mesh?.okx_vs_hl_arb || []).map((a: any) => (
              <div key={a.symbol} className="rh-row" style={{ gridTemplateColumns: '1fr auto' }}>
                <div>
                  <div className="rh-row-title">{a.symbol}</div>
                  <div className="rh-row-sub mono">
                    HL {fmtPct(a.hl_funding_annual_pct)} · OKX {fmtPct(a.okx_funding_annual_pct)}
                  </div>
                </div>
                <span className="price-chip mono up">+{a.net_carry_edge_annual_pct.toFixed(2)}%</span>
              </div>
            ))}
          </div>

          <h2 className="sec-title" style={{ marginBottom: 12 }}>{t(lang, 'eventsTitle')}</h2>
          <div className="rh-list" style={{ marginBottom: 28 }}>
            {(markets?.polymarket || []).slice(0, 4).map((m: any) => (
              <div key={m.symbol} className="rh-row" style={{ gridTemplateColumns: '1fr auto' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{m.question}</div>
                  <div className="rh-row-sub mono">Polymarket</div>
                </div>
                <span className="price-chip mono up">{(m.yes_price * 100).toFixed(1)}%</span>
              </div>
            ))}
          </div>

          <h2 className="sec-title" style={{ marginBottom: 12 }}>{t(lang, 'filingsTitle')}</h2>
          <div className="rh-list">
            {(mesh?.sec_recent_filings || []).slice(0, 5).map((f: any, idx: number) => (
              <a
                key={idx}
                href={f.url}
                target="_blank"
                rel="noreferrer"
                className="rh-row"
                style={{ gridTemplateColumns: '1fr auto' }}
              >
                <div>
                  <div className="rh-row-title">{f.ticker} · Form {f.form}</div>
                  <div className="rh-row-sub">{f.headline || f.filing_date}</div>
                </div>
                <span className="mono muted" style={{ fontSize: '0.8rem' }}>{f.filing_date} ↗</span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
