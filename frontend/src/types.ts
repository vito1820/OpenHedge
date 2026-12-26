export type Lang = 'zh-TW' | 'zh-CN' | 'en'

export interface ComboLeg {
  id?: string
  symbol: string
  venue?: string
  side: 'LONG' | 'SHORT'
  weight: number
  leverage: number
  price?: number
  change_24h_pct?: number
  funding_annual_pct?: number
}

export interface PositionItem {
  symbol: string
  venue: string
  side: 'LONG' | 'SHORT'
  quantity: number
  entry_price: number
  mark_price: number
  notional_usd: number
  margin_used: number
  leverage: number
  unrealized_pnl: number
  return_on_margin_pct: number
  combo_instance_id?: string | null
}

export interface PodItem {
  pod_id: string
  name: string
  strategy_style: string
  source_kind: string
  status: string
  target_rival_id: string
  target_rival_name: string
  allocated_capital: number
  equity_usd: number
  cash_balance: number
  margin_used: number
  gross_exposure_usd: number
  net_exposure_usd: number
  unrealized_pnl: number
  realized_pnl: number
  funding_pnl: number
  internal_saved_usd: number
  total_pnl: number
  return_pct: number
  alpha_vs_rival_pct: number
  beating_rival: boolean
  max_drawdown_pct: number
  trades_count: number
  followers_count: number
  description: string
  positions: PositionItem[]
}

export interface ShadowRival {
  rival_id: string
  name: string
  archetype: string
  avatar: string
  source_badge: string
  description: string
  crowding_score: number
  sharpe_est: number
  return_24h_pct: number
  return_30d_pct: number
  net_exposure_pct: number
  net_funding_annual_pct: number
  apr_note?: string | null
  legs: Array<{
    symbol: string
    side: 'LONG' | 'SHORT'
    weight: number
    price: number
    change_24h_pct: number
    contribution_24h_pct: number
  }>
  recent_filings: Array<{
    ticker: string
    form: string
    filing_date: string
    headline?: string
    url: string
  }>
  clone_hedged_recipe: {
    name: string
    thesis: string
    target_rival: string
    legs: ComboLeg[]
  }
}

export interface IntentPlaybook {
  action: 'FOLLOW' | 'FADE' | 'EVOLVE'
  label: string
  subtitle: string
  name: string
  thesis: string
  legs: ComboLeg[]
  take_profit_pct: number
  stop_loss_pct: number
}

export interface SmartSignalItem {
  id: string
  category: 'congress' | 'insider' | '13f' | 'whale'
  actor: string
  role: Record<Lang, string>
  source: string
  provider_id: string
  non_plan?: boolean
  ticker: string
  perp_symbol: string
  action: 'BUY' | 'SELL'
  action_label: Record<Lang, string>
  amount_display: string
  filing_date: string
  url: string
  conviction_score: number
  implied_value: Record<Lang, string>
  hedged_recipe: {
    name: string
    name_zh_tw?: string
    name_zh?: string
    thesis: string
    legs: ComboLeg[]
  }
}

export interface DataProviderItem {
  id: string
  name: string
  price_tag?: string
  diy_compare_price?: string
  rank_badge: Record<Lang, string>
  env_var: string
  portal_url: string
  domains: Record<Lang, string>
  placeholder: string
  connected: boolean
  masked_key: string
}

export interface IntentDossier {
  subject_name: string
  archetype: string
  engine_mode: string
  posture: string
  confidence_pct: number
  crowding_score: number
  metrics: {
    net_exposure_pct: number
    net_beta: number
    net_funding_annual_pct: number
    vix: number
    fear_greed: number
  }
  inferred_intent: string
  vulnerability: string
  regime_edge_note: string
  analyzed_legs: ComboLeg[]
  recommended_action: 'FOLLOW' | 'FADE' | 'EVOLVE'
  playbooks: {
    FOLLOW: IntentPlaybook
    FADE: IntentPlaybook
    EVOLVE: IntentPlaybook
  }
}
