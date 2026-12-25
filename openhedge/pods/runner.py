"""Autonomous Multi-Pod Game Orchestrator: runs the 5 competing Pods on live 13-source data & triggers Internal Crossing!"""

from __future__ import annotations

import uuid
from typing import Any, Dict, List

from openhedge.db import Database, now_ms
from openhedge.exchange.engine import OpenHedgeExchange
from openhedge.pods.llm import generate_pod_thesis_if_configured
from openhedge.providers.market_hub import MarketHub


class PodArenaRunner:
    """Runs autonomous Pod combat cycles:

    1. Pods synthesize multi-leg Everything-Combos from live 24/7 L2 perps, funding rates, VIX/rates, Fear & Greed,
       Polymarket odds, and Shadow Rival holdings.
    2. All 5 Pods submit their target Combo leg orders into a synchronized Dark-Pool Crossing Window first so opposing
       Pod orders (e.g. Silicon Pod buying xyz:NVDA / selling xyz:XYZ100 vs Whale Pod or Tail-Hedge Pod opposing legs)
       cross internally at ZERO spread & ZERO fees before hitting external liquidity!
    3. Accrues perp funding carry, checks OMS Bracket TP/SL triggers, and runs CIO Darwinian capital reallocation.
    """

    def __init__(self, db: Database, market: MarketHub, exchange: OpenHedgeExchange) -> None:
        self.db = db
        self.market = market
        self.exchange = exchange

    def seed_initial_arena_if_empty(self) -> Dict[str, Any]:
        with self.db.read() as conn:
            cnt = conn.execute("SELECT COUNT(*) AS c FROM combo_instances").fetchone()["c"]
        if int(cnt) > 0:
            return {"seeded": False, "existing_combos": int(cnt)}
        res = self.run_arena_cycle(reallocate=False)
        return {"seeded": True, "cycle": res}

    def run_arena_cycle(self, reallocate: bool = True) -> Dict[str, Any]:
        quotes = self.market.refresh_quotes()
        mesh = self.market.free_mesh_snapshot()
        rivals = self.market.rivals.list_rivals(quotes)
        rival_map = {r["rival_id"]: r for r in rivals}

        vix_val = float(((mesh.get("macro_regime") or {}).get("vix") or {}).get("value") or 18.0)
        us10y = float(((mesh.get("macro_regime") or {}).get("us10y_yield") or {}).get("value") or 4.25)
        fng_score = int((mesh.get("fear_greed") or {}).get("score") or 50)
        tail_poly = self.market.polymarket.resolve_tail_hedge_symbol()

        # Check which Pods already have >= 2 open combos so we rotate/rebalance cleanly without infinite stacking
        with self.db.read() as conn:
            open_rows = conn.execute(
                "SELECT pod_id, instance_id FROM combo_instances WHERE status = 'OPEN' ORDER BY opened_ms ASC"
            ).fetchall()
            pod_rows = {
                str(r["pod_id"]): dict(r)
                for r in conn.execute("SELECT * FROM pods WHERE status = 'ACTIVE'").fetchall()
            }

        open_by_pod: Dict[str, List[str]] = {}
        for r in open_rows:
            open_by_pod.setdefault(str(r["pod_id"]), []).append(str(r["instance_id"]))

        # Unwind oldest combo for Pods that already hold >= 2 combos so capital recycles dynamically
        rotated_closed = []
        for pid, inst_ids in open_by_pod.items():
            if pid.startswith("pod-") and pid != "pod-cio-manual" and len(inst_ids) >= 2:
                closed = self.exchange.close_combo_instance(inst_ids[0], "CLOSED_MANUAL", "Epoch rebalance & thesis rotation")
                rotated_closed.append(closed)

        # Build dynamic multi-leg Combo proposals for the 5 built-in Pods
        proposals: List[Dict[str, Any]] = []

        # --- POD 1: Silicon Dispersion Pod (vs Shadow: Situational AI Compute Whale) ---
        if "pod-silicon-dispersion" in pod_rows:
            ai_cands = [s for s in ("xyz:NVDA", "xyz:PLTR", "xyz:TSLA", "xyz:INTC", "xyz:HOOD") if s in quotes]
            ai_cands.sort(key=lambda s: float(quotes[s].get("change_24h_pct", 0.0)), reverse=True)
            top_long = ai_cands[0] if ai_cands else "xyz:NVDA"
            sec_long = ai_cands[1] if len(ai_cands) > 1 else "xyz:PLTR"
            laggard_short = ai_cands[-1] if len(ai_cands) > 2 and ai_cands[-1] != top_long else "xyz:INTC"
            thesis_1 = generate_pod_thesis_if_configured(
                "Silicon Dispersion Pod",
                f"VIX={vix_val}, US10Y={us10y}%, {top_long} 24h={quotes.get(top_long, {}).get('change_24h_pct', 0)}%",
                f"Long relative strength leaders ({top_long} + {sec_long}) hedged against laggard {laggard_short} and 24/7 Nasdaq-100 perp (xyz:XYZ100) to beat Situational AI Whale with near-zero market beta.",
            )
            proposals.append(
                {
                    "pod_id": "pod-silicon-dispersion",
                    "name": f"AI Dispersion: {top_long.replace('xyz:', '')}/{sec_long.replace('xyz:', '')} vs {laggard_short.replace('xyz:', '')}+NDX",
                    "category": "Equity Perp Dispersion",
                    "target_rival_id": "shadow-ai-macro",
                    "notional_usd": min(65_000.0, float(pod_rows["pod-silicon-dispersion"]["cash_balance"]) * 0.55),
                    "take_profit_pct": 9.5,
                    "stop_loss_pct": 4.0,
                    "thesis": thesis_1,
                    "legs": [
                        {"symbol": top_long, "side": "LONG", "weight": 0.36, "leverage": 2.0},
                        {"symbol": sec_long, "side": "LONG", "weight": 0.18, "leverage": 2.0},
                        {"symbol": laggard_short, "side": "SHORT", "weight": 0.21, "leverage": 2.0},
                        {"symbol": "xyz:XYZ100", "side": "SHORT", "weight": 0.25, "leverage": 2.0},
                    ],
                }
            )

        # --- POD 2: Perp Funding Harvester (vs Shadow: Hyperliquid HLP Vault) ---
        if "pod-funding-carry" in pod_rows:
            liquid_perps = [
                q for q in quotes.values()
                if q.get("venue") in ("hl-perp", "hl-xyz") and float(q.get("volume_24h_usd", 0.0)) >= 1_000_000
            ]
            liquid_perps.sort(key=lambda x: float(x.get("funding_annual_pct", 0.0)))
            neg_1 = liquid_perps[0]["symbol"] if liquid_perps else "xyz:COIN"
            neg_2 = liquid_perps[1]["symbol"] if len(liquid_perps) > 1 else "xyz:HOOD"
            pos_1 = liquid_perps[-1]["symbol"] if len(liquid_perps) > 2 else "BTC"
            pos_2 = liquid_perps[-2]["symbol"] if len(liquid_perps) > 3 else "xyz:GOLD"
            f_spread = round(
                float(quotes.get(pos_1, {}).get("funding_annual_pct", 0.0))
                - float(quotes.get(neg_1, {}).get("funding_annual_pct", 0.0)),
                2,
            )
            thesis_2 = generate_pod_thesis_if_configured(
                "Perp Funding Harvester",
                f"Most negative funding={neg_1} ({quotes.get(neg_1, {}).get('funding_annual_pct', 0)}% APR), highest positive={pos_1} ({quotes.get(pos_1, {}).get('funding_annual_pct', 0)}% APR)",
                f"Harvest {f_spread:.2f}% annualized funding spread: LONG negative-funding ({neg_1}, {neg_2}) where shorts pay longs, paired SHORT positive-funding ({pos_1}, {pos_2}).",
            )
            proposals.append(
                {
                    "pod_id": "pod-funding-carry",
                    "name": f"24/7 Carry Harvest: +{neg_1.replace('xyz:', '')} / -{pos_1.replace('xyz:', '')}",
                    "category": "Delta-Neutral Carry",
                    "target_rival_id": "shadow-hlp-vault",
                    "notional_usd": min(60_000.0, float(pod_rows["pod-funding-carry"]["cash_balance"]) * 0.55),
                    "take_profit_pct": 7.0,
                    "stop_loss_pct": 3.0,
                    "thesis": thesis_2,
                    "legs": [
                        {"symbol": neg_1, "side": "LONG", "weight": 0.28, "leverage": 2.0},
                        {"symbol": neg_2, "side": "LONG", "weight": 0.22, "leverage": 2.0},
                        {"symbol": pos_1, "side": "SHORT", "weight": 0.28, "leverage": 2.0},
                        {"symbol": pos_2, "side": "SHORT", "weight": 0.22, "leverage": 2.0},
                    ],
                }
            )

        # --- POD 3: Whale & Form-4 Hunter (Clone Insider Conviction + Fade Crowded Whale Leg) ---
        if "pod-whale-hunter" in pod_rows:
            f4_rival = rival_map.get("shadow-csuite-insiders")
            ai_rival = rival_map.get("shadow-ai-macro")
            crowded_short = "xyz:NVDA" if (ai_rival and ai_rival["crowding_score"] >= 85) else "xyz:TSLA"
            thesis_3 = generate_pod_thesis_if_configured(
                "Whale & Form-4 Hunter",
                f"Fear&Greed={fng_score}, Form-4 Rival 24h={f4_rival['return_24h_pct'] if f4_rival else 0}%",
                f"Clone open-market Form-4 insider conviction longs (xyz:HOOD, xyz:GOOGL) while fading overcrowded 13F consensus ({crowded_short}) and xyz:COIN executive supply.",
            )
            proposals.append(
                {
                    "pod_id": "pod-whale-hunter",
                    "name": f"Insider Clone × Fade Crowded {crowded_short.replace('xyz:', '')}",
                    "category": "Shadow Rival Hunt",
                    "target_rival_id": "shadow-csuite-insiders",
                    "notional_usd": min(58_000.0, float(pod_rows["pod-whale-hunter"]["cash_balance"]) * 0.55),
                    "take_profit_pct": 10.0,
                    "stop_loss_pct": 4.2,
                    "thesis": thesis_3,
                    "legs": [
                        {"symbol": "xyz:HOOD", "side": "LONG", "weight": 0.28, "leverage": 2.0},
                        {"symbol": "xyz:GOOGL", "side": "LONG", "weight": 0.27, "leverage": 2.0},
                        {"symbol": crowded_short, "side": "SHORT", "weight": 0.25, "leverage": 2.0},
                        {"symbol": "xyz:COIN", "side": "SHORT", "weight": 0.20, "leverage": 2.0},
                    ],
                }
            )

        # --- POD 4: Cross-Asset Macro & Polymarket Pod ---
        if "pod-macro-poly" in pod_rows:
            contrarian_crypto_long = fng_score <= 35
            btc_side = "LONG" if contrarian_crypto_long else "SHORT"
            eth_side = "SHORT" if contrarian_crypto_long else "LONG"
            thesis_4 = generate_pod_thesis_if_configured(
                "Macro & Polymarket Arb",
                f"Crypto Fear&Greed={fng_score}, VIX={vix_val}, Polymarket hedge={tail_poly}",
                f"Sentiment score at {fng_score} triggers {btc_side} BTC + LONG 24/7 Gold Perp (xyz:GOLD) against {eth_side} ETH, wrapped with live Polymarket event leg ({tail_poly}).",
            )
            proposals.append(
                {
                    "pod_id": "pod-macro-poly",
                    "name": f"Macro Debasement + Polymarket Shield ({btc_side} BTC / GOLD)",
                    "category": "Everything-Hedge",
                    "target_rival_id": "shadow-capitol-hill",
                    "notional_usd": min(54_000.0, float(pod_rows["pod-macro-poly"]["cash_balance"]) * 0.55),
                    "take_profit_pct": 11.0,
                    "stop_loss_pct": 4.5,
                    "thesis": thesis_4,
                    "legs": [
                        {"symbol": "BTC", "side": btc_side, "weight": 0.36, "leverage": 2.0},
                        {"symbol": "xyz:GOLD", "side": "LONG", "weight": 0.29, "leverage": 2.0},
                        {"symbol": "ETH", "side": eth_side, "weight": 0.23, "leverage": 2.0},
                        {"symbol": tail_poly, "side": "LONG", "weight": 0.12, "leverage": 1.0},
                    ],
                }
            )

        # --- POD 5: CIO Global Tail-Risk Overlay (Reads net directional imbalance of Pods 1..4 & shields Master Fund!) ---
        if "pod-cio-tailhedge" in pod_rows:
            agg_by_sym: Dict[str, float] = {}
            net_dollar = 0.0
            for prop in proposals:
                n_usd = float(prop["notional_usd"])
                for l in prop["legs"]:
                    sgn = 1.0 if l["side"] == "LONG" else -1.0
                    amt = sgn * n_usd * float(l["weight"])
                    agg_by_sym[l["symbol"]] = agg_by_sym.get(l["symbol"], 0.0) + amt
                    net_dollar += amt

            hedge_idx_side = "SHORT" if net_dollar >= 0 else "LONG"
            # Identify single largest gross symbol concentration across Pods 1..4 to provide internal crossing & single-name cap
            non_idx = [(s, amt) for s, amt in agg_by_sym.items() if s != "xyz:XYZ100" and not s.startswith("POLY:") and abs(amt) > 1000]
            top_conc_sym, top_conc_amt = max(non_idx, key=lambda kv: abs(kv[1])) if non_idx else ("xyz:NVDA", 10000.0)
            conc_offset_side = "SHORT" if top_conc_amt > 0 else "LONG"

            thesis_5 = (
                f"Master Fund aggregate flow is net {'+' if net_dollar >= 0 else ''}${net_dollar:,.0f} "
                f"(largest single-name concentration: {top_conc_sym} ${top_conc_amt:+,.0f}, VIX {vix_val:.1f}). "
                f"Crossing {conc_offset_side} {top_conc_sym} internally + {hedge_idx_side} xyz:XYZ100 & Polymarket tail protection."
            )
            proposals.append(
                {
                    "pod_id": "pod-cio-tailhedge",
                    "name": f"CIO Master Tail & Concentration Overlay ({hedge_idx_side} NDX / {conc_offset_side} {top_conc_sym.replace('xyz:', '')})",
                    "category": "Master Tail Shield",
                    "target_rival_id": "shadow-multistrat-13f",
                    "notional_usd": min(44_000.0, float(pod_rows["pod-cio-tailhedge"]["cash_balance"]) * 0.55),
                    "take_profit_pct": 8.5,
                    "stop_loss_pct": 3.5,
                    "thesis": thesis_5,
                    "legs": [
                        {"symbol": "xyz:XYZ100", "side": hedge_idx_side, "weight": 0.40, "leverage": 2.0},
                        {"symbol": top_conc_sym, "side": conc_offset_side, "weight": 0.25, "leverage": 2.0},
                        {"symbol": "xyz:GOLD", "side": "LONG", "weight": 0.20, "leverage": 2.0},
                        {"symbol": tail_poly, "side": "LONG", "weight": 0.15, "leverage": 1.0},
                    ],
                }
            )

        # Synchronized Dark-Pool Batch Execution across all 5 Pods!
        # Notice: Pod 1 shorts xyz:XYZ100 & longs xyz:NVDA while Pod 3 shorts xyz:NVDA, Pod 2 shorts BTC/xyz:GOLD while Pod 4/5 longs BTC/xyz:GOLD!
        # Submitting all Combo legs into one synchronized batch crosses opposing internal Pod flows at ZERO slippage & ZERO fees!
        ts = now_ms()
        all_batch_orders: List[Dict[str, Any]] = []
        created_instances: List[Dict[str, Any]] = []

        for prop in proposals:
            notional = float(prop["notional_usd"])
            if notional < 500.0:
                continue
            combo_id = f"combo-{uuid.uuid4().hex[:8]}"
            instance_id = f"ci_{uuid.uuid4().hex[:10]}"
            total_w = sum(abs(float(l["weight"])) for l in prop["legs"]) or 1.0
            norm_legs = []
            margin_total = 0.0

            for l in prop["legs"]:
                sym = self.market.resolve_symbol(str(l["symbol"]))
                w = abs(float(l["weight"])) / total_w
                lev = float(l.get("leverage", 2.0))
                leg_usd = notional * w
                margin_total += leg_usd / lev
                norm_legs.append(
                    {
                        "symbol": sym,
                        "side": l["side"],
                        "weight": round(w, 4),
                        "leverage": lev,
                        "notional_usd": round(leg_usd, 2),
                    }
                )
                all_batch_orders.append(
                    {
                        "pod_id": prop["pod_id"],
                        "symbol": sym,
                        "side": l["side"],
                        "notional_usd": leg_usd,
                        "leverage": lev,
                        "combo_instance_id": instance_id,
                        "is_close": False,
                        "rationale": f"{prop['name']}: {prop['thesis'][:110]}",
                    }
                )

            with self.db.write() as conn:
                conn.execute(
                    """
                    INSERT INTO combo_definitions (
                        combo_id, creator_pod_id, name, thesis, category, target_rival_id,
                        legs_json, take_profit_pct, stop_loss_pct, created_ms
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        combo_id,
                        prop["pod_id"],
                        prop["name"],
                        prop["thesis"],
                        prop["category"],
                        prop["target_rival_id"],
                        __import__("json").dumps(norm_legs),
                        prop["take_profit_pct"],
                        prop["stop_loss_pct"],
                        ts,
                    ),
                )
                conn.execute(
                    """
                    INSERT INTO combo_instances (
                        instance_id, combo_id, pod_id, name, direction, notional_usd, margin_allocated,
                        entry_nav, peak_nav, current_nav, status, take_profit_pct, stop_loss_pct,
                        legs_snapshot_json, thesis, opened_ms
                    ) VALUES (?, ?, ?, ?, 'FOLLOW', ?, ?, 100.0, 100.0, 100.0, 'OPEN', ?, ?, ?, ?, ?)
                    """,
                    (
                        instance_id,
                        combo_id,
                        prop["pod_id"],
                        prop["name"],
                        round(notional, 2),
                        round(margin_total, 2),
                        prop["take_profit_pct"],
                        prop["stop_loss_pct"],
                        __import__("json").dumps(norm_legs),
                        prop["thesis"],
                        ts,
                    ),
                )

            legs_txt = " | ".join(f"{nl['side']} {int(nl['weight']*100)}% {nl['symbol']}" for nl in norm_legs)
            self.db.log_event(
                "COMBO_OPEN",
                f"{prop['pod_id']} opened {prop['name']} (${notional:,.0f})",
                legs_txt,
                pod_id=prop["pod_id"],
                payload={"instance_id": instance_id, "combo_id": combo_id},
            )
            created_instances.append({"pod_id": prop["pod_id"], "instance_id": instance_id, "name": prop["name"]})

        batch_fills = self.exchange.execute_order_batch(all_batch_orders)
        funding_deltas = self.exchange.accrue_funding_step(hours_elapsed=1.0)
        oms_check = self.exchange.evaluate_oms_and_mark_combos()
        realloc_res = self.exchange.run_cio_reallocation() if reallocate else {"ok": True, "actions": []}

        crossed_total = sum(float(f.get("crossed_internally_usd", 0.0)) for f in batch_fills if f.get("ok")) / 2.0
        return {
            "ok": True,
            "combos_deployed": len(created_instances),
            "rotated_closed": len(rotated_closed),
            "legs_executed": len([f for f in batch_fills if f.get("ok")]),
            "internal_dark_pool_crossed_usd": round(crossed_total, 2),
            "funding_accrued_by_pod": funding_deltas,
            "oms_check": oms_check,
            "reallocation": realloc_res,
        }
