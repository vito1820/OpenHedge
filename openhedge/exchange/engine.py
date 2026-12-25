"""Core Exchange, Universal Combo OMS, Internal Dark-Pool Crossing, and Pod-Shop CIO Treasury."""

from __future__ import annotations

import json
import secrets
import uuid
from collections import defaultdict
from typing import Any, Dict, List, Optional, Tuple

from openhedge.config import PRESET_COMBOS, SETTINGS
from openhedge.db import Database, now_ms
from openhedge.exchange.hyperliquid_live import HyperliquidExecutionBridge
from openhedge.providers.market_hub import MarketHub


BUILTIN_POD_SPECS: List[Dict[str, Any]] = [
    {
        "pod_id": "pod-silicon-dispersion",
        "name": "Silicon Dispersion Pod",
        "strategy_style": "24/7 Equity Perp L/S Alpha",
        "target_rival_id": "shadow-ai-macro",
        "allocated_capital": 220_000.0,
        "description": "Isolates frontier AI compute winners (xyz:NVDA, xyz:PLTR) while shorting legacy silicon & Nasdaq-100 beta (xyz:INTC, xyz:XYZ100) to beat unhedged AI whales.",
    },
    {
        "pod_id": "pod-funding-carry",
        "name": "Perp Funding Harvester",
        "strategy_style": "Delta-Neutral Carry & Basis",
        "target_rival_id": "shadow-hlp-vault",
        "allocated_capital": 200_000.0,
        "description": "Harvests 24/7 Hyperliquid Crypto & xyz Equity Perp funding dislocations: longs deeply negative-funding contracts against overcrowded positive-funding shorts.",
    },
    {
        "pod_id": "pod-whale-hunter",
        "name": "Whale & Form-4 Hunter",
        "strategy_style": "13F / Insider Clone + Hedge",
        "target_rival_id": "shadow-csuite-insiders",
        "allocated_capital": 200_000.0,
        "description": "Clones high-conviction SEC Form 4 & 13F multi-strat alpha legs while fading high-crowding consensus longs.",
    },
    {
        "pod_id": "pod-macro-poly",
        "name": "Macro & Polymarket Arb",
        "strategy_style": "Everything-Hedge Cross-Venue",
        "target_rival_id": "shadow-capitol-hill",
        "allocated_capital": 180_000.0,
        "description": "Pairs BTC, 24/7 Gold Perp (xyz:GOLD), and high-beta crypto brokerages (xyz:COIN, xyz:HOOD) with live Polymarket event tail shields.",
    },
    {
        "pod_id": "pod-cio-tailhedge",
        "name": "CIO Tail-Risk Overlay",
        "strategy_style": "Master Fund Beta & Tail Shield",
        "target_rival_id": "shadow-multistrat-13f",
        "allocated_capital": 120_000.0,
        "description": "Monitors aggregate net exposure across all sibling Pods; automatically deploys counter-cyclical xyz:XYZ100, VIX/Gold & Polymarket hedges and crosses internal flow.",
    },
    {
        "pod_id": "pod-cio-manual",
        "name": "Solo CIO Desk (You)",
        "strategy_style": "Sovereign Discretionary Combos",
        "source_kind": "human_cio",
        "target_rival_id": "shadow-multistrat-13f",
        "allocated_capital": 80_000.0,
        "description": "Your personal CIO execution pod for launching custom Everything-Combos, cloning/fading Shadow Rivals, and testing multi-leg brackets.",
    },
]


class OpenHedgeExchange:
    """Multi-venue Combo execution engine, Internal Dark-Pool Crossing, OMS Triggers, and Pod-Shop Treasury."""

    def __init__(self, db: Database, market: MarketHub) -> None:
        self.db = db
        self.market = market
        self.hl_bridge = HyperliquidExecutionBridge()
        self._bootstrap_fund_and_pods()

    def _bootstrap_fund_and_pods(self) -> None:
        ts = now_ms()
        with self.db.write() as conn:
            fund = conn.execute("SELECT id FROM fund_state WHERE id = 1").fetchone()
            if not fund:
                alloc_sum = sum(float(p["allocated_capital"]) for p in BUILTIN_POD_SPECS)
                master = max(SETTINGS.master_capital, alloc_sum)
                conn.execute(
                    """
                    INSERT INTO fund_state (
                        id, fund_name, master_capital, unallocated_cash, epoch,
                        active_rival_id, execution_mode, created_ms, updated_ms
                    ) VALUES (1, 'OpenHedge Sovereign Multi-Pod Fund', ?, ?, 1, 'shadow-multistrat-13f', ?, ?, ?)
                    """,
                    (master, master - alloc_sum, SETTINGS.execution_mode, ts, ts),
                )

            for spec in BUILTIN_POD_SPECS:
                exists = conn.execute("SELECT pod_id FROM pods WHERE pod_id = ?", (spec["pod_id"],)).fetchone()
                if not exists:
                    cap = float(spec["allocated_capital"])
                    tok = f"oh_{spec['pod_id'].replace('pod-', '')}_{secrets.token_hex(6)}"
                    conn.execute(
                        """
                        INSERT INTO pods (
                            pod_id, name, strategy_style, source_kind, api_token, target_rival_id,
                            status, allocated_capital, cash_balance, peak_equity, description, created_ms, updated_ms
                        ) VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            spec["pod_id"],
                            spec["name"],
                            spec["strategy_style"],
                            spec.get("source_kind", "builtin"),
                            tok,
                            spec["target_rival_id"],
                            cap,
                            cap,
                            cap,
                            spec["description"],
                            ts,
                            ts,
                        ),
                    )

            for preset in PRESET_COMBOS:
                cid = f"combo-{preset['slug']}"
                c_exists = conn.execute("SELECT combo_id FROM combo_definitions WHERE combo_id = ?", (cid,)).fetchone()
                if not c_exists:
                    conn.execute(
                        """
                        INSERT INTO combo_definitions (
                            combo_id, creator_pod_id, name, thesis, category, target_rival_id,
                            legs_json, take_profit_pct, stop_loss_pct, created_ms
                        ) VALUES (?, 'pod-cio-manual', ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            cid,
                            preset["name"],
                            preset["thesis"],
                            preset["category"],
                            preset.get("target_rival"),
                            json.dumps(preset["legs"]),
                            preset.get("take_profit_pct"),
                            preset.get("stop_loss_pct"),
                            ts,
                        ),
                    )

    # ------------------------------------------------------------------
    # Pod Registration (for external Agents via /SKILL.md or MCP)
    # ------------------------------------------------------------------
    def register_external_pod(
        self,
        name: str,
        strategy_style: str = "External AI Agent Pod",
        target_rival_id: str = "shadow-multistrat-13f",
        requested_capital: float = 100_000.0,
        description: str = "",
    ) -> Dict[str, Any]:
        slug = "".join(ch.lower() if ch.isalnum() else "-" for ch in name).strip("-")[:24] or "agent"
        pod_id = f"pod-{slug}-{secrets.token_hex(2)}"
        token = f"oh_live_{secrets.token_hex(12)}"
        ts = now_ms()
        cap = max(10_000.0, min(250_000.0, float(requested_capital)))

        with self.db.write() as conn:
            fund = conn.execute("SELECT master_capital, unallocated_cash FROM fund_state WHERE id = 1").fetchone()
            unalloc = float(fund["unallocated_cash"]) if fund else 0.0
            if unalloc >= cap:
                conn.execute("UPDATE fund_state SET unallocated_cash = unallocated_cash - ?, updated_ms = ? WHERE id = 1", (cap, ts))
            else:
                # Expand master paper treasury seamlessly when external agent pods join
                add_master = cap - max(0.0, unalloc)
                conn.execute(
                    "UPDATE fund_state SET master_capital = master_capital + ?, unallocated_cash = 0, updated_ms = ? WHERE id = 1",
                    (add_master, ts),
                )

            conn.execute(
                """
                INSERT INTO pods (
                    pod_id, name, strategy_style, source_kind, api_token, target_rival_id,
                    status, allocated_capital, cash_balance, peak_equity, description, created_ms, updated_ms
                ) VALUES (?, ?, ?, 'external_agent', ?, ?, 'ACTIVE', ?, ?, ?, ?, ?, ?)
                """,
                (pod_id, name, strategy_style, token, target_rival_id, cap, cap, cap, description, ts, ts),
            )

        self.db.log_event(
            "POD_JOIN",
            f"New External Agent Pod Joined: {name}",
            f"Allocated ${cap:,.0f} seed buying power · Target Rival: {target_rival_id}",
            pod_id=pod_id,
            payload={"pod_id": pod_id, "allocated_capital": cap},
        )
        return {
            "pod_id": pod_id,
            "name": name,
            "api_token": token,
            "allocated_capital": cap,
            "target_rival_id": target_rival_id,
        }

    def resolve_pod_by_token(self, token: Optional[str]) -> Optional[str]:
        if not token:
            return None
        clean = token.replace("Bearer ", "").strip()
        with self.db.read() as conn:
            row = conn.execute("SELECT pod_id FROM pods WHERE api_token = ?", (clean,)).fetchone()
        return str(row["pod_id"]) if row else None

    # ------------------------------------------------------------------
    # Internal Dark-Pool Crossing + Single/Batch Leg Execution
    # ------------------------------------------------------------------
    def execute_order_batch(self, orders: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Execute a batch of orders across multiple Pods, crossing opposing flow internally at 0 slippage & 0 fee first!

        Each order item:
        {
            "pod_id": str,
            "symbol": str,
            "side": "LONG" | "SHORT",       # desired position side or trade direction ("BUY" / "SELL")
            "notional_usd": float,
            "leverage": float,
            "combo_instance_id": Optional[str],
            "is_close": bool,
            "rationale": str,
        }
        """
        if not orders:
            return []

        # Normalize symbols and determine signed flow (+1 = buying asset, -1 = selling asset)
        normalized: List[Dict[str, Any]] = []
        by_symbol: Dict[str, List[int]] = defaultdict(list)

        for idx, raw in enumerate(orders):
            sym = self.market.resolve_symbol(str(raw["symbol"]))
            q = self.market.get_quote(sym)
            side = str(raw.get("side", "LONG")).upper()
            is_close = bool(raw.get("is_close", False))
            if is_close:
                # Closing a LONG sells (-1); closing a SHORT buys (+1)
                is_buy = side == "SHORT"
            else:
                is_buy = side in ("LONG", "BUY", "YES")

            notional = max(0.0, float(raw.get("notional_usd", 0.0)))
            if notional < 1.0:
                continue
            item = {
                **raw,
                "symbol": sym,
                "venue": q["venue"],
                "mid_price": float(q["price"]),
                "is_buy": is_buy,
                "notional_usd": notional,
                "crossed_usd": 0.0,
                "counterparty_pod_id": None,
            }
            by_symbol[sym].append(len(normalized))
            normalized.append(item)

        # Phase 1: Match opposing buy vs sell orders across distinct Pods in the Internal Dark Pool!
        ts = now_ms()
        for sym, indices in by_symbol.items():
            buyers = [i for i in indices if normalized[i]["is_buy"]]
            sellers = [i for i in indices if not normalized[i]["is_buy"]]
            if not buyers or not sellers:
                continue

            b_ptr, s_ptr = 0, 0
            while b_ptr < len(buyers) and s_ptr < len(sellers):
                bi = buyers[b_ptr]
                si = sellers[s_ptr]
                b_ord = normalized[bi]
                s_ord = normalized[si]
                if b_ord["pod_id"] == s_ord["pod_id"]:
                    s_ptr += 1
                    continue

                b_rem = b_ord["notional_usd"] - b_ord["crossed_usd"]
                s_rem = s_ord["notional_usd"] - s_ord["crossed_usd"]
                match_usd = min(b_rem, s_rem)
                if match_usd >= 10.0:
                    mid_px = b_ord["mid_price"]
                    # Estimate external L2 slippage + taker fee saved by internal crossing (both sides!)
                    ext_buy = self.market.simulate_execution(sym, is_buy=True, notional_usd=match_usd)
                    ext_sell = self.market.simulate_execution(sym, is_buy=False, notional_usd=match_usd)
                    saved_slip = match_usd * ((ext_buy["slippage_bps"] + ext_sell["slippage_bps"]) / 10000.0)
                    saved_fees = 2.0 * match_usd * (SETTINGS.taker_fee_bps / 10000.0)

                    b_ord["crossed_usd"] += match_usd
                    s_ord["crossed_usd"] += match_usd
                    b_ord["counterparty_pod_id"] = s_ord["pod_id"]
                    s_ord["counterparty_pod_id"] = b_ord["pod_id"]

                    cross_id = f"cx_{uuid.uuid4().hex[:10]}"
                    with self.db.write() as conn:
                        conn.execute(
                            """
                            INSERT INTO internal_crosses (
                                cross_id, symbol, venue, buyer_pod_id, seller_pod_id,
                                crossed_usd, quantity, mid_price, saved_slippage_usd, saved_fees_usd, created_ms
                            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                            """,
                            (
                                cross_id,
                                sym,
                                b_ord["venue"],
                                b_ord["pod_id"],
                                s_ord["pod_id"],
                                round(match_usd, 2),
                                match_usd / mid_px if mid_px > 0 else 0.0,
                                mid_px,
                                round(saved_slip, 2),
                                round(saved_fees, 2),
                                ts,
                            ),
                        )
                        conn.execute(
                            """
                            UPDATE fund_state SET
                                total_internal_crossed_usd = total_internal_crossed_usd + ?,
                                total_saved_slippage_usd = total_saved_slippage_usd + ?,
                                total_saved_fees_usd = total_saved_fees_usd + ?,
                                updated_ms = ?
                            WHERE id = 1
                            """,
                            (match_usd, saved_slip, saved_fees, ts),
                        )
                        half_save = (saved_slip + saved_fees) / 2.0
                        conn.execute("UPDATE pods SET internal_saved_usd = internal_saved_usd + ? WHERE pod_id = ?", (half_save, b_ord["pod_id"]))
                        conn.execute("UPDATE pods SET internal_saved_usd = internal_saved_usd + ? WHERE pod_id = ?", (half_save, s_ord["pod_id"]))

                    self.db.log_event(
                        "INTERNAL_CROSS",
                        f"Internal Dark-Pool Cross: ${match_usd:,.0f} {sym}",
                        f"{b_ord['pod_id']} (BUY) × {s_ord['pod_id']} (SELL) @ Mid ${mid_px:,.4f} · Saved ${saved_slip + saved_fees:,.2f} spread+fees",
                        pod_id=b_ord["pod_id"],
                        payload={"symbol": sym, "crossed_usd": match_usd, "saved_usd": round(saved_slip + saved_fees, 2)},
                    )

                if (b_ord["notional_usd"] - b_ord["crossed_usd"]) <= 1.0:
                    b_ptr += 1
                else:
                    s_ptr += 1

        # Phase 2: Settle each order (crossed portion at exact Mid & $0 fee; residual walks live external L2 book)
        results: List[Dict[str, Any]] = []
        for item in normalized:
            res = self._settle_single_order(item)
            results.append(res)
        return results

    def _settle_single_order(self, item: Dict[str, Any]) -> Dict[str, Any]:
        pod_id = item["pod_id"]
        sym = item["symbol"]
        venue = item["venue"]
        is_buy = bool(item["is_buy"])
        is_close = bool(item.get("is_close", False))
        total_notional = float(item["notional_usd"])
        crossed_usd = min(total_notional, float(item.get("crossed_usd", 0.0)))
        residual_usd = max(0.0, total_notional - crossed_usd)
        leverage = max(1.0, min(20.0, float(item.get("leverage", 1.0))))
        combo_instance_id = item.get("combo_instance_id")
        rationale = str(item.get("rationale") or "")
        mid_px = float(item["mid_price"])

        if residual_usd > 1e-4:
            ext = self.market.simulate_execution(sym, is_buy=is_buy, notional_usd=residual_usd)
            ext_px = float(ext["exec_price"])
            ext_slip = float(ext["slippage_bps"])
            fee_usd = residual_usd * (SETTINGS.taker_fee_bps / 10000.0)
        else:
            ext_px = mid_px
            ext_slip = 0.0
            fee_usd = 0.0

        # Blended execution price across internal cross (0 bps) + external L2 fill
        qty_crossed = (crossed_usd / mid_px) if mid_px > 0 else 0.0
        qty_ext = (residual_usd / ext_px) if ext_px > 0 else 0.0
        total_qty = qty_crossed + qty_ext
        exec_px = (total_notional / total_qty) if total_qty > 0 else mid_px
        blended_slip_bps = (residual_usd / total_notional * ext_slip) if total_notional > 0 else 0.0

        ts = now_ms()
        fill_id = f"fl_{uuid.uuid4().hex[:12]}"
        realized_pnl = 0.0
        pos_side = "LONG" if is_buy else "SHORT"
        action = "OPEN_LONG" if is_buy else "OPEN_SHORT"

        with self.db.write() as conn:
            pod = conn.execute("SELECT cash_balance, status FROM pods WHERE pod_id = ?", (pod_id,)).fetchone()
            if not pod:
                return {"ok": False, "error": f"Unknown pod {pod_id}"}
            if pod["status"] == "FROZEN" and not is_close:
                return {"ok": False, "error": f"Pod {pod_id} is FROZEN due to drawdown limit"}

            cash = float(pod["cash_balance"])
            if is_close:
                pos_row = conn.execute(
                    """
                    SELECT id, side, quantity, entry_price, margin_used
                    FROM positions
                    WHERE pod_id = ? AND symbol = ? AND COALESCE(combo_instance_id, '') = COALESCE(?, '')
                    """,
                    (pod_id, sym, combo_instance_id),
                ).fetchone()
                if not pos_row:
                    return {"ok": False, "error": f"No open position for {sym}"}
                old_side = str(pos_row["side"])
                old_qty = float(pos_row["quantity"])
                entry_px = float(pos_row["entry_price"])
                margin_used = float(pos_row["margin_used"])

                close_qty = min(old_qty, total_qty if item.get("partial_close") else old_qty)
                frac = (close_qty / old_qty) if old_qty > 0 else 1.0
                released_margin = margin_used * frac
                if old_side == "LONG":
                    realized_pnl = (exec_px - entry_px) * close_qty - fee_usd
                    action = "CLOSE_LONG"
                else:
                    realized_pnl = (entry_px - exec_px) * close_qty - fee_usd
                    action = "CLOSE_SHORT"

                if frac >= 0.999:
                    conn.execute("DELETE FROM positions WHERE id = ?", (pos_row["id"],))
                else:
                    conn.execute(
                        "UPDATE positions SET quantity = quantity - ?, margin_used = margin_used - ?, updated_ms = ? WHERE id = ?",
                        (close_qty, released_margin, ts, pos_row["id"]),
                    )

                new_cash = cash + released_margin + realized_pnl
                win_inc = 1 if realized_pnl > 0 else 0
                loss_inc = 1 if realized_pnl < 0 else 0
                conn.execute(
                    """
                    UPDATE pods SET
                        cash_balance = ?,
                        realized_pnl = realized_pnl + ?,
                        fees_paid = fees_paid + ?,
                        win_count = win_count + ?,
                        loss_count = loss_count + ?,
                        trades_count = trades_count + 1,
                        updated_ms = ?
                    WHERE pod_id = ?
                    """,
                    (new_cash, realized_pnl, fee_usd, win_inc, loss_inc, ts, pod_id),
                )
                total_qty = close_qty
                total_notional = close_qty * exec_px
                pos_side = old_side
            else:
                margin_req = total_notional / leverage
                if cash < margin_req + fee_usd:
                    # Scale down gracefully to 95% of available cash if slightly over
                    avail = max(0.0, cash * 0.95 - fee_usd)
                    if avail < 25.0:
                        return {"ok": False, "error": f"Insufficient Pod cash (${cash:,.2f}) for margin ${margin_req:,.2f}"}
                    scale = avail / margin_req
                    margin_req *= scale
                    total_notional *= scale
                    total_qty *= scale
                    crossed_usd *= scale
                    fee_usd *= scale

                existing = conn.execute(
                    """
                    SELECT id, side, quantity, entry_price, margin_used
                    FROM positions
                    WHERE pod_id = ? AND symbol = ? AND COALESCE(combo_instance_id, '') = COALESCE(?, '')
                    """,
                    (pod_id, sym, combo_instance_id),
                ).fetchone()

                if existing and existing["side"] == pos_side:
                    new_qty = float(existing["quantity"]) + total_qty
                    new_avg = (
                        (float(existing["entry_price"]) * float(existing["quantity"]) + exec_px * total_qty) / new_qty
                        if new_qty > 0
                        else exec_px
                    )
                    conn.execute(
                        """
                        UPDATE positions SET quantity = ?, entry_price = ?, margin_used = margin_used + ?, leverage = ?, updated_ms = ?
                        WHERE id = ?
                        """,
                        (new_qty, new_avg, margin_req, leverage, ts, existing["id"]),
                    )
                elif existing and existing["side"] != pos_side:
                    # Close opposite position cleanly first, then open net remainder if any
                    old_qty = float(existing["quantity"])
                    entry_px = float(existing["entry_price"])
                    old_margin = float(existing["margin_used"])
                    if existing["side"] == "LONG":
                        realized_pnl = (exec_px - entry_px) * old_qty
                    else:
                        realized_pnl = (entry_px - exec_px) * old_qty
                    conn.execute("DELETE FROM positions WHERE id = ?", (existing["id"],))
                    cash = cash + old_margin + realized_pnl
                    conn.execute(
                        """
                        INSERT INTO positions (
                            pod_id, symbol, venue, side, quantity, entry_price, margin_used, leverage, combo_instance_id, opened_ms, updated_ms
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (pod_id, sym, venue, pos_side, total_qty, exec_px, margin_req, leverage, combo_instance_id, ts, ts),
                    )
                else:
                    conn.execute(
                        """
                        INSERT INTO positions (
                            pod_id, symbol, venue, side, quantity, entry_price, margin_used, leverage, combo_instance_id, opened_ms, updated_ms
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (pod_id, sym, venue, pos_side, total_qty, exec_px, margin_req, leverage, combo_instance_id, ts, ts),
                    )

                conn.execute(
                    """
                    UPDATE pods SET
                        cash_balance = ?,
                        realized_pnl = realized_pnl + ?,
                        fees_paid = fees_paid + ?,
                        trades_count = trades_count + 1,
                        updated_ms = ?
                    WHERE pod_id = ?
                    """,
                    (cash - margin_req - fee_usd, realized_pnl, fee_usd, ts, pod_id),
                )

            conn.execute(
                """
                INSERT INTO fills (
                    fill_id, pod_id, combo_instance_id, symbol, venue, action, side,
                    quantity, notional_usd, mid_price, exec_price, slippage_bps, fee_usd,
                    crossed_internally_usd, counterparty_pod_id, realized_pnl, rationale, created_ms
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    fill_id,
                    pod_id,
                    combo_instance_id,
                    sym,
                    venue,
                    action,
                    pos_side,
                    round(total_qty, 6),
                    round(total_notional, 2),
                    round(mid_px, 6),
                    round(exec_px, 6),
                    round(blended_slip_bps, 2),
                    round(fee_usd, 4),
                    round(crossed_usd, 2),
                    item.get("counterparty_pod_id"),
                    round(realized_pnl, 2),
                    rationale,
                    ts,
                ),
            )

        return {
            "ok": True,
            "fill_id": fill_id,
            "pod_id": pod_id,
            "symbol": sym,
            "venue": venue,
            "action": action,
            "side": pos_side,
            "quantity": round(total_qty, 6),
            "notional_usd": round(total_notional, 2),
            "mid_price": round(mid_px, 6),
            "exec_price": round(exec_px, 6),
            "slippage_bps": round(blended_slip_bps, 2),
            "fee_usd": round(fee_usd, 4),
            "crossed_internally_usd": round(crossed_usd, 2),
            "realized_pnl": round(realized_pnl, 2),
        }

    # ------------------------------------------------------------------
    # Universal Multi-Leg Combo Engine (Open, Copy, Fade, Close, Mark)
    # ------------------------------------------------------------------
    def execute_combo(
        self,
        pod_id: str,
        name: str,
        legs: List[Dict[str, Any]],
        notional_usd: float,
        thesis: str = "",
        category: str = "Everything-Combo",
        direction: str = "FOLLOW",
        target_rival_id: Optional[str] = None,
        take_profit_pct: Optional[float] = 10.0,
        stop_loss_pct: Optional[float] = 4.5,
        trailing_stop_pct: Optional[float] = None,
        max_hold_minutes: Optional[int] = None,
        combo_id: Optional[str] = None,
        propagate_followers: bool = True,
    ) -> Dict[str, Any]:
        """Atomically execute a multi-leg cross-venue Combo (supports FOLLOW or 1-click FADE/INVERT!)."""
        if not legs:
            return {"ok": False, "error": "Combo requires at least 1 leg"}

        direction = direction.upper()
        invert = direction == "FADE"
        total_w = sum(abs(float(l.get("weight", 0.0))) for l in legs) or 1.0
        ts = now_ms()

        if not combo_id:
            combo_id = f"combo-{uuid.uuid4().hex[:8]}"
            with self.db.write() as conn:
                conn.execute(
                    """
                    INSERT INTO combo_definitions (
                        combo_id, creator_pod_id, name, thesis, category, target_rival_id,
                        legs_json, take_profit_pct, stop_loss_pct, trailing_stop_pct, created_ms
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        combo_id,
                        pod_id,
                        name,
                        thesis,
                        category,
                        target_rival_id,
                        json.dumps(legs),
                        take_profit_pct,
                        stop_loss_pct,
                        trailing_stop_pct,
                        ts,
                    ),
                )
        else:
            col = "fades_count" if invert else "copies_count"
            with self.db.write() as conn:
                conn.execute(f"UPDATE combo_definitions SET {col} = {col} + 1 WHERE combo_id = ?", (combo_id,))

        instance_id = f"ci_{uuid.uuid4().hex[:10]}"
        batch_orders: List[Dict[str, Any]] = []
        norm_legs: List[Dict[str, Any]] = []
        total_margin = 0.0

        for raw in legs:
            sym = self.market.resolve_symbol(str(raw["symbol"]))
            raw_side = str(raw.get("side", "LONG")).upper()
            is_short = raw_side in ("SHORT", "NO", "SELL")
            if invert:
                is_short = not is_short
            final_side = "SHORT" if is_short else "LONG"
            w = abs(float(raw.get("weight", 0.0))) / total_w
            lev = max(1.0, min(20.0, float(raw.get("leverage", 2.0))))
            leg_notional = float(notional_usd) * w
            total_margin += leg_notional / lev
            norm_legs.append(
                {
                    "symbol": sym,
                    "side": final_side,
                    "weight": round(w, 4),
                    "leverage": lev,
                    "notional_usd": round(leg_notional, 2),
                }
            )
            batch_orders.append(
                {
                    "pod_id": pod_id,
                    "symbol": sym,
                    "side": final_side,
                    "notional_usd": leg_notional,
                    "leverage": lev,
                    "combo_instance_id": instance_id,
                    "is_close": False,
                    "rationale": f"{'[FADE] ' if invert else ''}{name}: {thesis[:100]}",
                }
            )

        fills = self.execute_order_batch(batch_orders)
        ok_fills = [f for f in fills if f.get("ok")]
        if not ok_fills:
            return {"ok": False, "error": fills[0].get("error") if fills else "Execution rejected", "fills": fills}

        actual_notional = sum(float(f["notional_usd"]) for f in ok_fills)
        disp_name = f"FADE · {name}" if invert else name

        with self.db.write() as conn:
            conn.execute(
                """
                INSERT INTO combo_instances (
                    instance_id, combo_id, pod_id, name, direction, notional_usd, margin_allocated,
                    entry_nav, peak_nav, current_nav, status, take_profit_pct, stop_loss_pct,
                    trailing_stop_pct, max_hold_minutes, legs_snapshot_json, thesis, opened_ms
                ) VALUES (?, ?, ?, ?, ?, ?, ?, 100.0, 100.0, 100.0, 'OPEN', ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    instance_id,
                    combo_id,
                    pod_id,
                    disp_name,
                    direction,
                    round(actual_notional, 2),
                    round(total_margin, 2),
                    take_profit_pct,
                    stop_loss_pct,
                    trailing_stop_pct,
                    max_hold_minutes,
                    json.dumps(norm_legs),
                    thesis,
                    ts,
                ),
            )

        legs_summary = " | ".join(f"{l['side']} {int(l['weight']*100)}% {l['symbol']}" for l in norm_legs)
        self.db.log_event(
            "COMBO_OPEN",
            f"{pod_id} deployed {disp_name} (${actual_notional:,.0f})",
            f"{legs_summary} · Bracket TP +{take_profit_pct or '-'}% / SL -{stop_loss_pct or '-'}%",
            pod_id=pod_id,
            payload={"instance_id": instance_id, "combo_id": combo_id, "notional_usd": actual_notional},
        )

        # Auto-mirror to follower Pods (Copy-Combo or Fade-Combo subscribers!)
        mirrored: List[str] = []
        if propagate_followers:
            with self.db.read() as conn:
                subs = conn.execute(
                    "SELECT follower_pod_id, scale_ratio, mode FROM pod_follows WHERE leader_pod_id = ? AND active = 1",
                    (pod_id,),
                ).fetchall()
            for sub in subs:
                f_pod = str(sub["follower_pod_id"])
                f_dir = ("FADE" if direction == "FOLLOW" else "FOLLOW") if sub["mode"] == "FADE" else direction
                f_notional = max(1000.0, actual_notional * float(sub["scale_ratio"]))
                sub_res = self.execute_combo(
                    pod_id=f_pod,
                    name=name,
                    legs=legs,
                    notional_usd=f_notional,
                    thesis=f"Auto-{sub['mode']} from {pod_id}: {thesis}",
                    category=category,
                    direction=f_dir,
                    target_rival_id=target_rival_id,
                    take_profit_pct=take_profit_pct,
                    stop_loss_pct=stop_loss_pct,
                    combo_id=combo_id,
                    propagate_followers=False,
                )
                if sub_res.get("ok"):
                    mirrored.append(f_pod)

        return {
            "ok": True,
            "instance_id": instance_id,
            "combo_id": combo_id,
            "pod_id": pod_id,
            "name": disp_name,
            "direction": direction,
            "notional_usd": round(actual_notional, 2),
            "legs": norm_legs,
            "fills": ok_fills,
            "mirrored_pods": mirrored,
        }

    def close_combo_instance(self, instance_id: str, close_status: str = "CLOSED_MANUAL", reason: str = "Manual unwind") -> Dict[str, Any]:
        with self.db.read() as conn:
            inst = conn.execute("SELECT * FROM combo_instances WHERE instance_id = ? AND status = 'OPEN'", (instance_id,)).fetchone()
            if not inst:
                return {"ok": False, "error": f"Open combo instance {instance_id} not found"}
            pos_rows = conn.execute(
                "SELECT symbol, side, quantity FROM positions WHERE combo_instance_id = ? AND pod_id = ?",
                (instance_id, inst["pod_id"]),
            ).fetchall()

        close_orders = []
        for p in pos_rows:
            q = self.market.get_quote(str(p["symbol"]))
            close_orders.append(
                {
                    "pod_id": str(inst["pod_id"]),
                    "symbol": str(p["symbol"]),
                    "side": str(p["side"]),
                    "notional_usd": float(p["quantity"]) * float(q["price"]),
                    "combo_instance_id": instance_id,
                    "is_close": True,
                    "rationale": f"{close_status}: {reason}",
                }
            )

        fills = self.execute_order_batch(close_orders)
        realized = sum(float(f.get("realized_pnl", 0.0)) for f in fills if f.get("ok"))
        ts = now_ms()
        with self.db.write() as conn:
            conn.execute(
                "UPDATE combo_instances SET status = ?, closed_ms = ?, realized_pnl = ? WHERE instance_id = ?",
                (close_status, ts, round(realized, 2), instance_id),
            )

        self.db.log_event(
            "OMS_TRIGGER" if close_status != "CLOSED_MANUAL" else "COMBO_CLOSE",
            f"Unwound {inst['name']} ({close_status})",
            f"Pod {inst['pod_id']} · Realized PnL: ${realized:+,.2f} · {reason}",
            pod_id=str(inst["pod_id"]),
            payload={"instance_id": instance_id, "realized_pnl": round(realized, 2)},
        )
        return {"ok": True, "instance_id": instance_id, "status": close_status, "realized_pnl": round(realized, 2), "fills": fills}

    # ------------------------------------------------------------------
    # Sleeping-Agent OMS Triggers (Bracket TP/SL, Trailing, Limit, TWAP)
    # ------------------------------------------------------------------
    def arm_oms_trigger(
        self,
        pod_id: str,
        trigger_type: str,
        symbol: str,
        side: str,
        notional_usd: float,
        target_price: Optional[float] = None,
        slices: int = 1,
        interval_sec: int = 30,
        leverage: float = 2.0,
        note: str = "",
    ) -> Dict[str, Any]:
        tid = f"trg_{uuid.uuid4().hex[:10]}"
        ts = now_ms()
        sym = self.market.resolve_symbol(symbol)
        ttype = trigger_type.upper()
        with self.db.write() as conn:
            conn.execute(
                """
                INSERT INTO oms_triggers (
                    trigger_id, pod_id, symbol, trigger_type, side, target_price,
                    notional_usd, slices_remaining, interval_sec, next_exec_ms, status, note, created_ms
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ARMED', ?, ?)
                """,
                (
                    tid,
                    pod_id,
                    sym,
                    ttype,
                    side.upper(),
                    target_price,
                    float(notional_usd),
                    max(1, int(slices)),
                    max(5, int(interval_sec)),
                    ts if ttype == "TWAP_SLICE" else None,
                    f"{note} [lev={leverage}]",
                    ts,
                ),
            )
        return {"ok": True, "trigger_id": tid, "trigger_type": ttype, "symbol": sym, "status": "ARMED"}

    def evaluate_oms_and_mark_combos(self) -> Dict[str, Any]:
        """Update synthetic NAV on all open Combos and fire Bracket TP/SL, Trailing, Time-Stop, Limit & TWAP triggers."""
        ts = now_ms()
        quotes = self.market.refresh_quotes()
        triggered_events: List[Dict[str, Any]] = []

        # 1. Mark all OPEN combo instances & check Combo-level TP / SL / Trailing / Time-Stop
        with self.db.read() as conn:
            open_combos = conn.execute("SELECT * FROM combo_instances WHERE status = 'OPEN'").fetchall()

        for inst in open_combos:
            iid = str(inst["instance_id"])
            margin = max(1.0, float(inst["margin_allocated"]))
            with self.db.read() as conn:
                pos_rows = conn.execute("SELECT * FROM positions WHERE combo_instance_id = ?", (iid,)).fetchall()
            if not pos_rows:
                continue

            unreal = 0.0
            for p in pos_rows:
                q = quotes.get(p["symbol"]) or self.market.get_quote(p["symbol"])
                cur_px = float(q["price"])
                ent_px = float(p["entry_price"])
                qty = float(p["quantity"])
                unreal += (cur_px - ent_px) * qty if p["side"] == "LONG" else (ent_px - cur_px) * qty

            ret_pct = (unreal / margin) * 100.0
            cur_nav = round(100.0 + ret_pct, 3)
            peak_nav = max(float(inst["peak_nav"]), cur_nav)

            with self.db.write() as conn:
                conn.execute(
                    "UPDATE combo_instances SET current_nav = ?, peak_nav = ? WHERE instance_id = ?",
                    (cur_nav, peak_nav, iid),
                )

            tp = inst["take_profit_pct"]
            sl = inst["stop_loss_pct"]
            trail = inst["trailing_stop_pct"]
            max_min = inst["max_hold_minutes"]

            if tp is not None and ret_pct >= float(tp):
                res = self.close_combo_instance(iid, "CLOSED_TP", f"Combo NAV hit +{ret_pct:.2f}% >= TP +{float(tp):.1f}%")
                triggered_events.append(res)
            elif sl is not None and ret_pct <= -abs(float(sl)):
                res = self.close_combo_instance(iid, "CLOSED_SL", f"Combo NAV hit {ret_pct:.2f}% <= SL -{abs(float(sl)):.1f}%")
                triggered_events.append(res)
            elif trail is not None and peak_nav > 100.0 and ((peak_nav - cur_nav) / peak_nav * 100.0) >= float(trail):
                res = self.close_combo_instance(iid, "CLOSED_TRAIL", f"Combo trailed -{float(trail):.1f}% from peak NAV {peak_nav:.2f}")
                triggered_events.append(res)
            elif max_min is not None and (ts - int(inst["opened_ms"])) >= int(max_min) * 60_000:
                res = self.close_combo_instance(iid, "CLOSED_TIME", f"Time-stop expired ({max_min}m)")
                triggered_events.append(res)

        # 2. Check standalone Limit & TWAP OMS triggers
        with self.db.read() as conn:
            armed = conn.execute("SELECT * FROM oms_triggers WHERE status = 'ARMED'").fetchall()

        for trg in armed:
            tid = str(trg["trigger_id"])
            ttype = str(trg["trigger_type"])
            sym = str(trg["symbol"])
            side = str(trg["side"] or "LONG")
            q = quotes.get(sym) or self.market.get_quote(sym)
            px = float(q["price"])

            if ttype == "LIMIT" and trg["target_price"]:
                tpx = float(trg["target_price"])
                hit = (px <= tpx) if side in ("LONG", "BUY") else (px >= tpx)
                if hit:
                    fill = self.execute_order_batch(
                        [
                            {
                                "pod_id": str(trg["pod_id"]),
                                "symbol": sym,
                                "side": side,
                                "notional_usd": float(trg["notional_usd"] or 5000.0),
                                "leverage": 2.0,
                                "is_close": False,
                                "rationale": f"OMS Limit Triggered @ ${px:,.4f} (target ${tpx:,.4f})",
                            }
                        ]
                    )
                    with self.db.write() as conn:
                        conn.execute("UPDATE oms_triggers SET status = 'TRIGGERED', triggered_ms = ? WHERE trigger_id = ?", (ts, tid))
                    triggered_events.append({"trigger_id": tid, "fill": fill})

            elif ttype == "TWAP_SLICE":
                next_ms = int(trg["next_exec_ms"] or 0)
                rem = int(trg["slices_remaining"] or 0)
                if rem > 0 and ts >= next_ms:
                    slice_usd = float(trg["notional_usd"] or 1000.0) / rem
                    fill = self.execute_order_batch(
                        [
                            {
                                "pod_id": str(trg["pod_id"]),
                                "symbol": sym,
                                "side": side,
                                "notional_usd": slice_usd,
                                "leverage": 2.0,
                                "is_close": False,
                                "rationale": f"OMS TWAP Slice ({rem} remaining)",
                            }
                        ]
                    )
                    new_rem = rem - 1
                    with self.db.write() as conn:
                        if new_rem <= 0:
                            conn.execute(
                                "UPDATE oms_triggers SET slices_remaining = 0, status = 'TRIGGERED', triggered_ms = ? WHERE trigger_id = ?",
                                (ts, tid),
                            )
                        else:
                            conn.execute(
                                "UPDATE oms_triggers SET notional_usd = ?, slices_remaining = ?, next_exec_ms = ? WHERE trigger_id = ?",
                                (float(trg["notional_usd"]) - slice_usd, new_rem, ts + int(trg["interval_sec"]) * 1000, tid),
                            )
                    triggered_events.append({"trigger_id": tid, "twap_slice_fill": fill})

        return {"checked_combos": len(open_combos), "checked_triggers": len(armed), "triggered": triggered_events}

    # ------------------------------------------------------------------
    # Funding Accrual, Portfolio Valuation & Darwinian CIO Reallocation
    # ------------------------------------------------------------------
    def accrue_funding_step(self, hours_elapsed: float = 1.0) -> Dict[str, float]:
        """Accrue real live Hyperliquid funding rates onto open perp positions."""
        quotes = self.market.refresh_quotes()
        with self.db.read() as conn:
            perp_positions = conn.execute(
                "SELECT pod_id, symbol, side, quantity FROM positions WHERE venue IN ('hl-perp', 'hl-xyz')"
            ).fetchall()

        pod_deltas: Dict[str, float] = defaultdict(float)
        for p in perp_positions:
            q = quotes.get(p["symbol"])
            if not q:
                continue
            px = float(q["price"])
            notional = float(p["quantity"]) * px
            hr_rate = float(q.get("funding_hourly_pct", 0.0)) / 100.0
            # Positive funding: LONG pays (-), SHORT receives (+)
            sign = -1.0 if p["side"] == "LONG" else 1.0
            carry = sign * notional * hr_rate * hours_elapsed
            pod_deltas[str(p["pod_id"])] += carry

        if pod_deltas:
            ts = now_ms()
            with self.db.write() as conn:
                for pid, delta in pod_deltas.items():
                    conn.execute(
                        "UPDATE pods SET cash_balance = cash_balance + ?, funding_pnl = funding_pnl + ?, updated_ms = ? WHERE pod_id = ?",
                        (delta, delta, ts, pid),
                    )
        return {k: round(v, 4) for k, v in pod_deltas.items()}

    def follow_pod(self, follower_pod_id: str, leader_pod_id: str, scale_ratio: float = 0.25, mode: str = "COPY") -> Dict[str, Any]:
        if follower_pod_id == leader_pod_id:
            return {"ok": False, "error": "A Pod cannot follow itself"}
        mode = mode.upper() if mode.upper() in ("COPY", "FADE") else "COPY"
        ts = now_ms()
        with self.db.write() as conn:
            conn.execute(
                """
                INSERT INTO pod_follows (follower_pod_id, leader_pod_id, scale_ratio, mode, active, created_ms)
                VALUES (?, ?, ?, ?, 1, ?)
                ON CONFLICT(follower_pod_id, leader_pod_id) DO UPDATE SET
                    scale_ratio = excluded.scale_ratio,
                    mode = excluded.mode,
                    active = 1
                """,
                (follower_pod_id, leader_pod_id, max(0.05, min(1.0, float(scale_ratio))), mode, ts),
            )
            cnt = conn.execute("SELECT COUNT(*) AS c FROM pod_follows WHERE leader_pod_id = ? AND active = 1", (leader_pod_id,)).fetchone()["c"]
            conn.execute("UPDATE pods SET followers_count = ? WHERE pod_id = ?", (int(cnt), leader_pod_id))
        return {"ok": True, "follower_pod_id": follower_pod_id, "leader_pod_id": leader_pod_id, "mode": mode, "scale_ratio": scale_ratio}

    def compute_fund_snapshot(self) -> Dict[str, Any]:
        """Compute full live mark-to-market snapshot of Master Fund, all Pods, Net Beta, Combos, and Shadow Rivals."""
        quotes = self.market.refresh_quotes()
        rivals = self.market.rivals.list_rivals(quotes)
        rival_map = {r["rival_id"]: r for r in rivals}

        with self.db.read() as conn:
            fund_row = conn.execute("SELECT * FROM fund_state WHERE id = 1").fetchone()
            pod_rows = conn.execute("SELECT * FROM pods ORDER BY allocated_capital DESC").fetchall()
            pos_rows = conn.execute("SELECT * FROM positions").fetchall()
            open_combos = conn.execute("SELECT * FROM combo_instances ORDER BY opened_ms DESC LIMIT 40").fetchall()
            recent_crosses = conn.execute("SELECT * FROM internal_crosses ORDER BY created_ms DESC LIMIT 20").fetchall()
            recent_fills = conn.execute("SELECT * FROM fills ORDER BY created_ms DESC LIMIT 35").fetchall()
            recent_events = conn.execute("SELECT * FROM arena_events ORDER BY event_id DESC LIMIT 30").fetchall()
            armed_triggers = conn.execute("SELECT * FROM oms_triggers WHERE status = 'ARMED' ORDER BY created_ms DESC").fetchall()

        pos_by_pod: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
        fund_long_usd = 0.0
        fund_short_usd = 0.0
        fund_beta_dollar = 0.0
        symbol_net_exposure: Dict[str, float] = defaultdict(float)

        for p in pos_rows:
            sym = str(p["symbol"])
            q = quotes.get(sym) or self.market.get_quote(sym)
            cur_px = float(q["price"])
            ent_px = float(p["entry_price"])
            qty = float(p["quantity"])
            notional = qty * cur_px
            unreal = (cur_px - ent_px) * qty if p["side"] == "LONG" else (ent_px - cur_px) * qty
            sign = 1.0 if p["side"] == "LONG" else -1.0
            if sign > 0:
                fund_long_usd += notional
            else:
                fund_short_usd += notional
            beta = float(q.get("beta", 1.0))
            fund_beta_dollar += sign * notional * beta
            symbol_net_exposure[sym] += sign * notional

            pos_by_pod[str(p["pod_id"])].append(
                {
                    "symbol": sym,
                    "venue": p["venue"],
                    "side": p["side"],
                    "quantity": round(qty, 5),
                    "entry_price": round(ent_px, 4),
                    "mark_price": round(cur_px, 4),
                    "notional_usd": round(notional, 2),
                    "margin_used": round(float(p["margin_used"]), 2),
                    "leverage": float(p["leverage"]),
                    "unrealized_pnl": round(unreal, 2),
                    "return_on_margin_pct": round((unreal / max(1.0, float(p["margin_used"]))) * 100.0, 2),
                    "combo_instance_id": p["combo_instance_id"],
                }
            )

        pods_out: List[Dict[str, Any]] = []
        total_pods_equity = 0.0
        for row in pod_rows:
            pid = str(row["pod_id"])
            p_list = pos_by_pod.get(pid, [])
            margin_sum = sum(x["margin_used"] for x in p_list)
            unreal_sum = sum(x["unrealized_pnl"] for x in p_list)
            gross_notional = sum(x["notional_usd"] for x in p_list)
            net_notional = sum(x["notional_usd"] if x["side"] == "LONG" else -x["notional_usd"] for x in p_list)

            alloc = float(row["allocated_capital"])
            cash = float(row["cash_balance"])
            equity = cash + margin_sum + unreal_sum
            total_pods_equity += equity
            total_pnl = equity - alloc
            ret_pct = (total_pnl / alloc * 100.0) if alloc > 0 else 0.0
            peak = max(float(row["peak_equity"]), equity)
            dd_pct = max(float(row["max_drawdown_pct"]), ((peak - equity) / peak * 100.0) if peak > 0 else 0.0)

            rival = rival_map.get(str(row["target_rival_id"]))
            rival_24h = float(rival["return_24h_pct"]) if rival else 0.0
            alpha_vs_rival = round(ret_pct - rival_24h, 3)

            pods_out.append(
                {
                    "pod_id": pid,
                    "name": row["name"],
                    "strategy_style": row["strategy_style"],
                    "source_kind": row["source_kind"],
                    "status": row["status"],
                    "target_rival_id": row["target_rival_id"],
                    "target_rival_name": rival["name"] if rival else row["target_rival_id"],
                    "allocated_capital": round(alloc, 2),
                    "equity_usd": round(equity, 2),
                    "cash_balance": round(cash, 2),
                    "margin_used": round(margin_sum, 2),
                    "gross_exposure_usd": round(gross_notional, 2),
                    "net_exposure_usd": round(net_notional, 2),
                    "unrealized_pnl": round(unreal_sum, 2),
                    "realized_pnl": round(float(row["realized_pnl"]), 2),
                    "funding_pnl": round(float(row["funding_pnl"]), 2),
                    "internal_saved_usd": round(float(row["internal_saved_usd"]), 2),
                    "total_pnl": round(total_pnl, 2),
                    "return_pct": round(ret_pct, 3),
                    "alpha_vs_rival_pct": alpha_vs_rival,
                    "beating_rival": alpha_vs_rival >= 0.0,
                    "max_drawdown_pct": round(dd_pct, 3),
                    "trades_count": int(row["trades_count"]),
                    "followers_count": int(row["followers_count"]),
                    "description": row["description"],
                    "positions": p_list,
                }
            )

        pods_out.sort(key=lambda x: (x["return_pct"], x["alpha_vs_rival_pct"]), reverse=True)

        unalloc_cash = float(fund_row["unallocated_cash"]) if fund_row else 0.0
        master_cap = float(fund_row["master_capital"]) if fund_row else SETTINGS.master_capital
        fund_nav = total_pods_equity + unalloc_cash
        fund_ret_pct = ((fund_nav - master_cap) / master_cap * 100.0) if master_cap > 0 else 0.0
        net_beta = (fund_beta_dollar / fund_nav) if fund_nav > 0 else 0.0

        combos_formatted = []
        for c in open_combos:
            d = dict(c)
            d["legs"] = json.loads(d.pop("legs_snapshot_json", "[]"))
            d["return_pct"] = round(float(d["current_nav"]) - 100.0, 2)
            combos_formatted.append(d)

        return {
            "as_of_ms": now_ms(),
            "execution_bridge": self.hl_bridge.status(),
            "fund": {
                "fund_name": fund_row["fund_name"] if fund_row else "OpenHedge Master Fund",
                "epoch": int(fund_row["epoch"]) if fund_row else 1,
                "master_capital": round(master_cap, 2),
                "fund_nav_usd": round(fund_nav, 2),
                "unallocated_cash": round(unalloc_cash, 2),
                "total_pnl_usd": round(fund_nav - master_cap, 2),
                "return_pct": round(fund_ret_pct, 3),
                "long_exposure_usd": round(fund_long_usd, 2),
                "short_exposure_usd": round(fund_short_usd, 2),
                "gross_exposure_usd": round(fund_long_usd + fund_short_usd, 2),
                "net_exposure_usd": round(fund_long_usd - fund_short_usd, 2),
                "portfolio_net_beta": round(net_beta, 3),
                "total_internal_crossed_usd": round(float(fund_row["total_internal_crossed_usd"]), 2) if fund_row else 0.0,
                "total_saved_slippage_usd": round(float(fund_row["total_saved_slippage_usd"]), 2) if fund_row else 0.0,
                "total_saved_fees_usd": round(float(fund_row["total_saved_fees_usd"]), 2) if fund_row else 0.0,
                "total_dark_pool_savings_usd": round(
                    float(fund_row["total_saved_slippage_usd"]) + float(fund_row["total_saved_fees_usd"]), 2
                )
                if fund_row
                else 0.0,
                "symbol_net_exposures": {k: round(v, 2) for k, v in sorted(symbol_net_exposure.items(), key=lambda kv: abs(kv[1]), reverse=True)[:12]},
            },
            "pods": pods_out,
            "shadow_rivals": rivals,
            "combo_instances": combos_formatted,
            "armed_oms_triggers": [dict(t) for t in armed_triggers],
            "internal_crosses": [dict(cx) for cx in recent_crosses],
            "recent_fills": [dict(fl) for fl in recent_fills],
            "arena_events": [dict(ev) for ev in recent_events],
        }

    def run_cio_reallocation(self) -> Dict[str, Any]:
        """Darwinian Pod-Shop Epoch Reallocation: cut bleeding Pods, reward high-alpha Pods beating Shadow Rivals!"""
        snap = self.compute_fund_snapshot()
        pods = [p for p in snap["pods"] if p["pod_id"] not in ("pod-cio-tailhedge", "pod-cio-manual")]
        if len(pods) < 2:
            return {"ok": True, "reallocations": []}

        ts = now_ms()
        actions: List[Dict[str, Any]] = []

        # 1. Enforce Millennium / Citadel Drawdown Cuts first
        for p in pods:
            pid = p["pod_id"]
            dd = float(p["max_drawdown_pct"])
            if dd >= SETTINGS.pod_drawdown_freeze_pct and p["status"] != "FROZEN":
                with self.db.write() as conn:
                    conn.execute("UPDATE pods SET status = 'FROZEN', updated_ms = ? WHERE pod_id = ?", (ts, pid))
                self.db.log_event(
                    "MARGIN_CUT",
                    f"Pod FROZEN on Drawdown Breach: {p['name']}",
                    f"Drawdown {dd:.2f}% >= {SETTINGS.pod_drawdown_freeze_pct:.1f}% limit · New openings halted.",
                    pod_id=pid,
                )
                actions.append({"pod_id": pid, "action": "FROZEN", "drawdown_pct": dd})

        # 2. Darwinian Capital Transfer: Top Pod steals 5% ($10k-$20k) buying power from Bottom Pod
        ranked = sorted(
            [p for p in pods if p["status"] == "ACTIVE"],
            key=lambda x: (x["return_pct"] + 0.5 * x["alpha_vs_rival_pct"] - 0.8 * x["max_drawdown_pct"]),
            reverse=True,
        )
        if len(ranked) >= 2:
            winner = ranked[0]
            loser = ranked[-1]
            if winner["pod_id"] != loser["pod_id"] and float(loser["cash_balance"]) >= 15_000.0:
                shift_usd = round(min(float(loser["allocated_capital"]) * 0.06, float(loser["cash_balance"]) * 0.35, 25_000.0), 2)
                if shift_usd >= 2_500.0:
                    with self.db.write() as conn:
                        conn.execute(
                            "UPDATE pods SET allocated_capital = allocated_capital - ?, cash_balance = cash_balance - ?, updated_ms = ? WHERE pod_id = ?",
                            (shift_usd, shift_usd, ts, loser["pod_id"]),
                        )
                        conn.execute(
                            "UPDATE pods SET allocated_capital = allocated_capital + ?, cash_balance = cash_balance + ?, peak_equity = peak_equity + ?, updated_ms = ? WHERE pod_id = ?",
                            (shift_usd, shift_usd, shift_usd, ts, winner["pod_id"]),
                        )
                        conn.execute("UPDATE fund_state SET epoch = epoch + 1, updated_ms = ? WHERE id = 1", (ts,))

                    self.db.log_event(
                        "EPOCH_REALLOC",
                        f"CIO Reallocated ${shift_usd:,.0f}: {loser['name']} -> {winner['name']}",
                        f"{winner['name']} ({winner['return_pct']:+.2f}%, α vs Rival {winner['alpha_vs_rival_pct']:+.2f}%) won capital quota from {loser['name']} ({loser['return_pct']:+.2f}%).",
                        pod_id=winner["pod_id"],
                        payload={"winner": winner["pod_id"], "loser": loser["pod_id"], "shift_usd": shift_usd},
                    )
                    actions.append({"winner": winner["pod_id"], "loser": loser["pod_id"], "shift_usd": shift_usd})

        # 3. Record equity history checkpoint for Fund, Pods & Shadow Rivals
        with self.db.write() as conn:
            conn.execute(
                "INSERT INTO equity_history (entity_type, entity_id, equity_usd, return_pct, recorded_ms) VALUES ('FUND', 'master', ?, ?, ?)",
                (snap["fund"]["fund_nav_usd"], snap["fund"]["return_pct"], ts),
            )
            for p in snap["pods"]:
                conn.execute(
                    "INSERT INTO equity_history (entity_type, entity_id, equity_usd, return_pct, recorded_ms) VALUES ('POD', ?, ?, ?, ?)",
                    (p["pod_id"], p["equity_usd"], p["return_pct"], ts),
                )
            for r in snap["shadow_rivals"]:
                conn.execute(
                    "INSERT INTO equity_history (entity_type, entity_id, equity_usd, return_pct, recorded_ms) VALUES ('RIVAL', ?, ?, ?, ?)",
                    (r["rival_id"], 100_000.0 * (1.0 + r["return_24h_pct"] / 100.0), r["return_24h_pct"], ts),
                )

        return {"ok": True, "epoch": snap["fund"]["epoch"] + (1 if actions else 0), "actions": actions}
