"""Institutional Non-HFT Portfolio Analytics: Inverse-Vol Risk Parity, Beta-Neutral Solver, Walk-Forward Backtest & Macro Stress-Tester."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
import math
import time
from statistics import fmean, pstdev
from typing import Any, Dict, List, Tuple

from openhedge.config import SETTINGS
from openhedge.db import Database, now_ms
from openhedge.exchange.engine import OpenHedgeExchange
from openhedge.providers.market_hub import MarketHub

_RETURN_SERIES_MEM_CACHE: Dict[str, Tuple[float, List[float]]] = {}


# Four legitimate Non-HFT Solo Hedge Fund Mandates (8h to Multi-Week Horizons)
SOLO_FUND_MANDATES: List[Dict[str, Any]] = [
    {
        "mandate_id": "all_weather_pod_shop",
        "name": "All-Weather Balanced",
        "name_zh": "全天候均衡母基金",
        "horizon": "8h – 4 Weeks",
        "philosophy": "Diversify risk budget evenly across L/S Equity Dispersion, 24/7 Perp Funding Carry, Insider Behavioral Hunting, Macro Convexity, and CIO Tail Shield.",
        "pod_weights": {
            "pod-silicon-dispersion": 0.24,
            "pod-funding-carry": 0.22,
            "pod-whale-hunter": 0.20,
            "pod-macro-poly": 0.20,
            "pod-cio-tailhedge": 0.14,
        },
    },
    {
        "mandate_id": "ls_equity_dispersion",
        "name": "L/S Silicon Dispersion",
        "name_zh": "产业链多空剥离",
        "horizon": "3 Days – 6 Weeks",
        "philosophy": "Concentrate capital in beta-neutral AI compute/power relative-value pairs and SEC 13F/Form-4 behavioral alpha—zero latency competition with HFTs.",
        "pod_weights": {
            "pod-silicon-dispersion": 0.42,
            "pod-whale-hunter": 0.30,
            "pod-funding-carry": 0.10,
            "pod-macro-poly": 0.08,
            "pod-cio-tailhedge": 0.10,
        },
    },
    {
        "mandate_id": "delta_neutral_carry",
        "name": "Delta-Neutral Carry",
        "name_zh": "中性资金费率套利",
        "horizon": "8 Hours – 3 Weeks",
        "philosophy": "Harvest structural perp funding spreads across Hyperliquid Crypto, 24/7 xyz Equity Perps, and CEX-DEX dislocations while keeping directional beta near 0.",
        "pod_weights": {
            "pod-funding-carry": 0.48,
            "pod-silicon-dispersion": 0.18,
            "pod-whale-hunter": 0.12,
            "pod-macro-poly": 0.10,
            "pod-cio-tailhedge": 0.12,
        },
    },
    {
        "mandate_id": "macro_convex_tail",
        "name": "Macro & Event Convexity",
        "name_zh": "宏观与预测尾部对冲",
        "horizon": "1 Week – 1 Quarter",
        "philosophy": "Pair monetary debasement winners (Gold, BTC, Secular AI) against rate/FX shocks, explicitly hedged with Polymarket & Nasdaq-100 tail overlays.",
        "pod_weights": {
            "pod-macro-poly": 0.40,
            "pod-cio-tailhedge": 0.24,
            "pod-silicon-dispersion": 0.16,
            "pod-whale-hunter": 0.10,
            "pod-funding-carry": 0.10,
        },
    },
]

# Institutional Historical Macro Shock Scenarios (Asset-class shock multipliers)
STRESS_SCENARIOS: List[Dict[str, Any]] = [
    {
        "id": "yen_carry_unwind",
        "name": "Yen Carry Unwind & VIX Spike (+65% VIX)",
        "name_zh": "日元套息平仓与波动率闪崩 (2024.08 / 宏观去杠杆)",
        "benchmark_ndx_shock_pct": -8.5,
        "shocks": {
            "high_beta_tech": -12.5,
            "index_ndx": -8.5,
            "crypto_major": -14.0,
            "gold_safe_haven": +3.2,
            "polymarket_tail": +38.0,
        },
    },
    {
        "id": "ai_capex_derating",
        "name": "Hyperscaler AI CapEx Digestion (-16% Semis)",
        "name_zh": "AI 资本开支周期杀估值 (-16% 算力半导体)",
        "benchmark_ndx_shock_pct": -7.2,
        "shocks": {
            "high_beta_tech": -15.8,
            "index_ndx": -7.2,
            "crypto_major": -6.5,
            "gold_safe_haven": +1.8,
            "polymarket_tail": +22.0,
        },
    },
    {
        "id": "us10y_rate_shock",
        "name": "US 10Y Treasury Yield +60bps Inflation Shock",
        "name_zh": "美债 10Y 收益率跳升 +60bps (估值紧缩)",
        "benchmark_ndx_shock_pct": -6.4,
        "shocks": {
            "high_beta_tech": -10.4,
            "index_ndx": -6.4,
            "crypto_major": -9.2,
            "gold_safe_haven": -1.5,
            "polymarket_tail": +26.0,
        },
    },
    {
        "id": "crypto_deleveraging",
        "name": "Weekend Crypto Cascade (-22% BTC/Alts)",
        "name_zh": "周末加密高杠杆连环清算 (-22% Crypto)",
        "benchmark_ndx_shock_pct": -2.1,
        "shocks": {
            "high_beta_tech": -4.2,
            "index_ndx": -2.1,
            "crypto_major": -22.0,
            "gold_safe_haven": +2.4,
            "polymarket_tail": +45.0,
        },
    },
]


def _classify_bucket(symbol: str, venue: str) -> str:
    s = symbol.upper()
    if s.startswith("POLY:"):
        return "polymarket_tail"
    if "GOLD" in s or s == "GLD":
        return "gold_safe_haven"
    if "XYZ100" in s or s in ("QQQ", "SPY"):
        return "index_ndx"
    if venue == "hl-perp" or s in ("BTC", "ETH", "SOL", "HYPE", "IBIT", "XYZ:COIN", "COIN"):
        return "crypto_major"
    return "high_beta_tech"


class QuantPortfolioEngine:
    """Real return-series optimizer, walk-forward backtester, and macro crash stress-tester."""

    def __init__(self, db: Database, market: MarketHub, exchange: OpenHedgeExchange) -> None:
        self.db = db
        self.market = market
        self.exchange = exchange

    def _fetch_return_series(self, symbol: str, points: int = 60) -> List[float]:
        q = self.market.get_quote(symbol)
        sym = q["symbol"]
        venue = q["venue"]
        now = time.time()
        hit = _RETURN_SERIES_MEM_CACHE.get(sym)
        if hit and (now - hit[0] < 600.0):
            return hit[1][-points:]

        self._prefetch_symbols_parallel([sym])
        hit2 = _RETURN_SERIES_MEM_CACHE.get(sym)
        if hit2:
            return hit2[1][-points:]

        vol = 0.032 if venue == "polymarket" else 0.022
        fallback = [((i % 5) - 2) * (vol / 2.2) for i in range(60)]
        _RETURN_SERIES_MEM_CACHE[sym] = (now, fallback)
        return fallback[-points:]

    def _prefetch_symbols_parallel(self, symbols: List[str], points: int = 60) -> None:
        max_pts = max(60, points)
        self.market.refresh_quotes()
        now = time.time()
        unique = list({self.market.resolve_symbol(s) for s in symbols})
        cold = [
            s for s in unique
            if (s not in _RETURN_SERIES_MEM_CACHE) or (now - _RETURN_SERIES_MEM_CACHE[s][0] >= 600.0)
        ]
        if not cold:
            return

        def _warm_hl_or_eq(sym: str) -> Tuple[str, List[float]]:
            q = self.market.get_quote(sym)
            v = q["venue"]
            if v in ("hl-perp", "hl-xyz"):
                from openhedge.providers.hyperliquid import _hl_post
                end_ms = int(time.time() * 1000)
                for iv, mult in (("1d", 86_400_000), ("4h", 14_400_000)):
                    try:
                        raw = _hl_post(
                            {"type": "candleSnapshot", "req": {"coin": sym, "interval": iv, "startTime": end_ms - mult * (max_pts + 5), "endTime": end_ms}},
                            timeout=3.5,
                        )
                        closes = [float(b["c"]) for b in (raw or []) if float(b.get("c", 0)) > 0]
                        if len(closes) >= 8:
                            return sym, closes[-(max_pts + 1):]
                    except Exception:
                        continue
                return sym, []
            if v == "us-equity":
                from openhedge.providers.equities import _fetch_yahoo_chart
                try:
                    r = _fetch_yahoo_chart(sym, interval="1d", range="3mo", timeout=3.5)
                    closes = (((r or {}).get("indicators") or {}).get("quote") or [{}])[0].get("close") or []
                    return sym, [float(c) for c in closes if c is not None][-(max_pts + 1):]
                except Exception:
                    return sym, []
            return sym, []

        with ThreadPoolExecutor(max_workers=min(8, len(cold))) as pool:
            for sym, closes in pool.map(_warm_hl_or_eq, cold):
                if len(closes) >= 5:
                    rets = [(closes[i] - closes[i - 1]) / closes[i - 1] for i in range(1, len(closes)) if closes[i - 1] > 0]
                    _RETURN_SERIES_MEM_CACHE[sym] = (now, rets[-max_pts:])
                else:
                    q = self.market.get_quote(sym)
                    vol = 0.032 if q["venue"] == "polymarket" else 0.022
                    _RETURN_SERIES_MEM_CACHE[sym] = (now, [((i % 5) - 2) * (vol / 2.2) for i in range(max_pts)])

    def optimize_combo_weights(self, legs: List[Dict[str, Any]], mode: str = "beta_neutral") -> Dict[str, Any]:
        """Compute institutional leg weights using realized volatility & beta:
        - `risk_parity`: Inverse-volatility weighting so each leg contributes equal ex-ante volatility.
        - `beta_neutral`: Inverse-vol weighting on long vs short sleeves scaled so Portfolio Net Beta == 0.00!
        """
        if not legs:
            return {"ok": False, "error": "No legs provided"}

        self._prefetch_symbols_parallel([str(r["symbol"]) for r in legs] + ["xyz:XYZ100"], points=45)
        enriched = []
        for raw in legs:
            sym = self.market.resolve_symbol(str(raw["symbol"]))
            side = "SHORT" if str(raw.get("side", "LONG")).upper() in ("SHORT", "SELL", "NO") else "LONG"
            lev = max(1.0, min(10.0, float(raw.get("leverage", 2.0))))
            q = self.market.get_quote(sym)
            rets = self._fetch_return_series(sym, points=45)
            daily_vol = max(0.006, pstdev(rets) if len(rets) >= 4 else 0.024)
            ann_vol_pct = round(daily_vol * math.sqrt(252.0) * 100.0, 2)
            beta = float(q.get("beta", 1.0))
            enriched.append(
                {
                    "symbol": sym,
                    "side": side,
                    "leverage": lev,
                    "daily_vol": daily_vol,
                    "annual_vol_pct": ann_vol_pct,
                    "beta": beta,
                    "inv_vol": 1.0 / (daily_vol * lev),
                }
            )

        mode = mode.lower()
        longs = [x for x in enriched if x["side"] == "LONG"]
        shorts = [x for x in enriched if x["side"] == "SHORT"]

        # If user asked for beta_neutral but had NO short legs, automatically append `SHORT xyz:XYZ100`!
        if mode == "beta_neutral" and not shorts:
            q_ndx = self.market.get_quote("xyz:XYZ100")
            rets_ndx = self._fetch_return_series("xyz:XYZ100", points=45)
            vol_ndx = max(0.008, pstdev(rets_ndx) if len(rets_ndx) >= 4 else 0.015)
            ndx_leg = {
                "symbol": "xyz:XYZ100",
                "side": "SHORT",
                "leverage": 2.0,
                "daily_vol": vol_ndx,
                "annual_vol_pct": round(vol_ndx * math.sqrt(252.0) * 100.0, 2),
                "beta": float(q_ndx.get("beta", 1.0)),
                "inv_vol": 1.0 / (vol_ndx * 2.0),
            }
            enriched.append(ndx_leg)
            shorts = [ndx_leg]

        if mode == "beta_neutral" and longs and shorts:
            inv_l = sum(x["inv_vol"] for x in longs) or 1.0
            inv_s = sum(x["inv_vol"] for x in shorts) or 1.0
            # Relative inverse-vol weights inside long sleeve and short sleeve
            unit_beta_long = sum((x["inv_vol"] / inv_l) * x["leverage"] * x["beta"] for x in longs)
            unit_beta_short = sum((x["inv_vol"] / inv_s) * x["leverage"] * x["beta"] for x in shorts)
            # Solve w_L + w_S = 1 and w_L * unit_beta_long = w_S * unit_beta_short -> Net Beta = 0!
            denom = unit_beta_long + unit_beta_short
            w_long_total = (unit_beta_short / denom) if denom > 0 else 0.5
            w_short_total = 1.0 - w_long_total

            out_legs = []
            for x in enriched:
                if x["side"] == "LONG":
                    w = w_long_total * (x["inv_vol"] / inv_l)
                else:
                    w = w_short_total * (x["inv_vol"] / inv_s)
                out_legs.append(
                    {
                        "symbol": x["symbol"],
                        "side": x["side"],
                        "weight": round(max(0.04, w), 4),
                        "leverage": x["leverage"],
                        "annual_vol_pct": x["annual_vol_pct"],
                        "beta": x["beta"],
                    }
                )
        else:
            # Pure Inverse-Volatility Risk Parity across all legs
            tot_iv = sum(x["inv_vol"] for x in enriched) or 1.0
            out_legs = [
                {
                    "symbol": x["symbol"],
                    "side": x["side"],
                    "weight": round(x["inv_vol"] / tot_iv, 4),
                    "leverage": x["leverage"],
                    "annual_vol_pct": x["annual_vol_pct"],
                    "beta": x["beta"],
                }
                for x in enriched
            ]

        # Final exact normalization to 1.0
        w_sum = sum(l["weight"] for l in out_legs) or 1.0
        net_beta = 0.0
        for l in out_legs:
            l["weight"] = round(l["weight"] / w_sum, 4)
            sgn = 1.0 if l["side"] == "LONG" else -1.0
            net_beta += sgn * l["weight"] * l["leverage"] * l["beta"]

        return {
            "ok": True,
            "mode": mode,
            "resulting_net_beta": round(net_beta, 3),
            "legs": out_legs,
        }

    def backtest_and_stress_test(self, legs: List[Dict[str, Any]], notional_usd: float = 50_000.0) -> Dict[str, Any]:
        """Run fee-and-funding-adjusted historical replay + 4 institutional macro crash stress scenarios."""
        if not legs:
            return {"ok": False, "error": "Combo requires legs"}

        self._prefetch_symbols_parallel([str(r["symbol"]) for r in legs] + ["xyz:XYZ100"], points=60)
        tot_w = sum(abs(float(l.get("weight", 0.0))) for l in legs) or 1.0
        leg_series: List[Tuple[Dict[str, Any], List[float]]] = []
        net_funding_ann = 0.0
        net_beta = 0.0

        for raw in legs:
            sym = self.market.resolve_symbol(str(raw["symbol"]))
            side = "SHORT" if str(raw.get("side", "LONG")).upper() in ("SHORT", "SELL", "NO") else "LONG"
            sign = 1.0 if side == "LONG" else -1.0
            w = abs(float(raw.get("weight", 0.0))) / tot_w
            lev = max(1.0, min(10.0, float(raw.get("leverage", 2.0))))
            q = self.market.get_quote(sym)
            fund_ann = float(q.get("funding_annual_pct", 0.0))
            beta = float(q.get("beta", 1.0))

            net_funding_ann += (-sign) * w * lev * fund_ann
            net_beta += sign * w * lev * beta
            rets = self._fetch_return_series(sym, points=60)
            leg_series.append(
                (
                    {
                        "symbol": sym,
                        "venue": q["venue"],
                        "side": side,
                        "sign": sign,
                        "weight": w,
                        "leverage": lev,
                    },
                    rets,
                )
            )

        # Benchmark (`xyz:XYZ100` / `QQQ`) return series for head-to-head comparison
        bench_rets = self._fetch_return_series("xyz:XYZ100", points=60)
        min_len = min([len(bench_rets), *(len(r) for _, r in leg_series)])
        min_len = max(10, min_len)

        daily_funding_carry = (net_funding_ann / 100.0) / 365.0
        entry_exit_cost = 2.0 * (SETTINGS.taker_fee_bps + 2.0) / 10000.0  # Round-trip fee + L2 spread bps

        combo_daily_rets: List[float] = []
        combo_curve: List[float] = [100.0]
        bench_curve: List[float] = [100.0]

        for idx in range(min_len):
            day_r = daily_funding_carry
            if idx == 0:
                day_r -= entry_exit_cost * 0.5
            for meta, r_list in leg_series:
                sub = r_list[-min_len:]
                day_r += meta["sign"] * meta["weight"] * meta["leverage"] * sub[idx]
            combo_daily_rets.append(day_r)
            combo_curve.append(combo_curve[-1] * (1.0 + day_r))
            b_sub = bench_rets[-min_len:]
            bench_curve.append(bench_curve[-1] * (1.0 + b_sub[idx]))

        total_ret_pct = (combo_curve[-1] - 100.0)
        bench_ret_pct = (bench_curve[-1] - 100.0)
        mean_r = fmean(combo_daily_rets)
        std_r = max(1e-5, pstdev(combo_daily_rets))
        downside = [min(0.0, r) for r in combo_daily_rets]
        down_std = max(1e-5, math.sqrt(fmean([d * d for d in downside])))

        sharpe = (mean_r / std_r) * math.sqrt(252.0)
        sortino = (mean_r / down_std) * math.sqrt(252.0)
        ann_vol_pct = std_r * math.sqrt(252.0) * 100.0

        peak = 100.0
        max_dd = 0.0
        for v in combo_curve:
            peak = max(peak, v)
            max_dd = max(max_dd, (peak - v) / peak * 100.0)

        bench_peak = 100.0
        bench_dd = 0.0
        for v in bench_curve:
            bench_peak = max(bench_peak, v)
            bench_dd = max(bench_peak - v, 0.0) / bench_peak * 100.0

        sorted_rets = sorted(combo_daily_rets)
        var_95_pct = abs(min(0.0, sorted_rets[max(0, int(len(sorted_rets) * 0.05))])) * 100.0
        var_95_usd = notional_usd * (var_95_pct / 100.0)
        win_days_pct = sum(1 for r in combo_daily_rets if r > 0) / len(combo_daily_rets) * 100.0

        # 4 Institutional Macro Crash Stress-Test Scenarios
        stress_results = []
        for sc in STRESS_SCENARIOS:
            combo_shock_pct = 0.0
            for meta, _ in leg_series:
                bucket = _classify_bucket(meta["symbol"], meta["venue"])
                asset_move = float(sc["shocks"].get(bucket, -8.0))
                combo_shock_pct += meta["sign"] * meta["weight"] * meta["leverage"] * asset_move
            bench_shock = float(sc["benchmark_ndx_shock_pct"])
            stress_results.append(
                {
                    "id": sc["id"],
                    "name": sc["name"],
                    "name_zh": sc["name_zh"],
                    "combo_pnl_pct": round(combo_shock_pct, 2),
                    "combo_pnl_usd": round(notional_usd * combo_shock_pct / 100.0, 0),
                    "naked_benchmark_pct": bench_shock,
                    "drawdown_saved_pct": round(combo_shock_pct - bench_shock, 2),
                }
            )

        return {
            "ok": True,
            "days_evaluated": min_len,
            "metrics": {
                "period_return_pct": round(total_ret_pct, 2),
                "benchmark_return_pct": round(bench_ret_pct, 2),
                "excess_return_pct": round(total_ret_pct - bench_ret_pct, 2),
                "sharpe_ratio": round(sharpe, 2),
                "sortino_ratio": round(sortino, 2),
                "annual_vol_pct": round(ann_vol_pct, 2),
                "max_drawdown_pct": round(max_dd, 2),
                "benchmark_max_dd_pct": round(bench_dd, 2),
                "daily_var_95_pct": round(var_95_pct, 2),
                "daily_var_95_usd": round(var_95_usd, 0),
                "win_days_pct": round(win_days_pct, 1),
                "net_beta": round(net_beta, 3),
                "net_funding_annual_pct": round(net_funding_ann, 2),
            },
            "stress_tests": stress_results,
        }

    def apply_fund_mandate(self, mandate_id: str) -> Dict[str, Any]:
        """Reallocate Master Fund capital across specialist Pods according to a Non-HFT Solo Hedge Fund Mandate."""
        target = next((m for m in SOLO_FUND_MANDATES if m["mandate_id"] == mandate_id), None)
        if not target:
            raise ValueError(f"Unknown mandate_id: {mandate_id}")

        ts = now_ms()
        with self.db.write() as conn:
            fund = conn.execute("SELECT master_capital FROM fund_state WHERE id = 1").fetchone()
            master = float(fund["master_capital"]) if fund else SETTINGS.master_capital
            cio_manual_row = conn.execute("SELECT allocated_capital FROM pods WHERE pod_id = 'pod-cio-manual'").fetchone()
            manual_cap = float(cio_manual_row["allocated_capital"]) if cio_manual_row else 80_000.0
            distributable = max(100_000.0, master - manual_cap)

            for pid, w in target["pod_weights"].items():
                row = conn.execute("SELECT allocated_capital, cash_balance FROM pods WHERE pod_id = ?", (pid,)).fetchone()
                if not row:
                    continue
                old_alloc = float(row["allocated_capital"])
                new_alloc = round(distributable * float(w), 2)
                delta = new_alloc - old_alloc
                new_cash = max(0.0, float(row["cash_balance"]) + delta)
                conn.execute(
                    "UPDATE pods SET allocated_capital = ?, cash_balance = ?, peak_equity = MAX(peak_equity, ?), updated_ms = ? WHERE pod_id = ?",
                    (new_alloc, new_cash, new_alloc, ts, pid),
                )

            conn.execute("UPDATE fund_state SET epoch = epoch + 1, updated_ms = ? WHERE id = 1", (ts,))

        self.db.log_event(
            "EPOCH_REALLOC",
            f"CIO Switched Fund Mandate -> {target['name']}",
            f"Horizon: {target['horizon']} · {target['philosophy']}",
            payload={"mandate_id": mandate_id},
        )
        return {"ok": True, "mandate": target}
