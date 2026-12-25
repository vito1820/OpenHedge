"""Unified multi-venue MarketHub for OpenHedge (24/7 Crypto Perps, 24/7 xyz Equity Perps, US Equities, Polymarket)."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
import threading
import time
from typing import Any, Dict, List, Tuple

from openhedge.config import ASSET_BETA_MAP, CRYPTO_PERP_UNIVERSE, US_EQUITY_UNIVERSE, XYZ_PERP_UNIVERSE
from openhedge.db import Database
from openhedge.providers.equities import EquitiesProvider
from openhedge.providers.free_mesh import FreeDataMesh
from openhedge.providers.hyperliquid import HyperliquidProvider
from openhedge.providers.polymarket import PolymarketProvider
from openhedge.providers.rivals import ShadowRivalsProvider

# Process-wide shared hot snapshot so multiple contexts / requests share sub-millisecond market state
_SHARED_QUOTES_LOCK = threading.RLock()
_SHARED_QUOTES: Dict[str, Dict[str, Any]] = {}
_SHARED_TS: float = 0.0
_REFRESH_IN_FLIGHT = False


class MarketHub:
    """Single source of live multi-venue quotes, L2 orderbooks, 13-source Free Data Mesh, and Shadow Rivals."""

    def __init__(self, db: Database) -> None:
        self.db = db
        self.hl = HyperliquidProvider(db)
        self.equities = EquitiesProvider(db)
        self.polymarket = PolymarketProvider(db)
        self.rivals = ShadowRivalsProvider(db, self.hl)
        self.mesh = FreeDataMesh(db)
        self._lock = threading.RLock()
        self._snapshot_ts: float = 0.0
        self._quotes: Dict[str, Dict[str, Any]] = {}

    def free_mesh_snapshot(self) -> Dict[str, Any]:
        quotes = self.refresh_quotes()
        hl_only = {k: v for k, v in quotes.items() if v.get("venue") in ("hl-perp", "hl-xyz")}
        snap = self.mesh.full_mesh_snapshot(hl_perps=hl_only)
        snap["sec_recent_filings"] = self.rivals.fetch_sec_activity_digest()
        snap["hlp_vault"] = self.hl.fetch_hlp_vault()
        return snap

    def _do_network_refresh(self, force: bool = False) -> Dict[str, Dict[str, Any]]:
        global _SHARED_QUOTES, _SHARED_TS, _REFRESH_IN_FLIGHT
        try:
            with ThreadPoolExecutor(max_workers=2) as pool:
                f_hl = pool.submit(self.hl.fetch_all_perps, force)
                f_poly = pool.submit(self.polymarket.fetch_markets, force)
                perps = f_hl.result()
                polys = f_poly.result()

            eqs = self.equities.fetch_quotes(hl_perps=perps)
            merged: Dict[str, Dict[str, Any]] = {}
            merged.update(eqs)
            merged.update(perps)
            merged.update(polys)

            for sym, q in merged.items():
                q["beta"] = ASSET_BETA_MAP.get(sym, 0.35 if sym.startswith("POLY:") else 1.2)

            now = time.time()
            with _SHARED_QUOTES_LOCK:
                if merged:
                    _SHARED_QUOTES = merged
                    _SHARED_TS = now
                    self._quotes = merged
                    self._snapshot_ts = now
            return merged
        finally:
            with _SHARED_QUOTES_LOCK:
                _REFRESH_IN_FLIGHT = False

    def refresh_quotes(self, force: bool = False) -> Dict[str, Dict[str, Any]]:
        global _REFRESH_IN_FLIGHT
        now = time.time()
        with _SHARED_QUOTES_LOCK:
            if not force and _SHARED_QUOTES:
                self._quotes = _SHARED_QUOTES
                self._snapshot_ts = _SHARED_TS
                # Stale-While-Revalidate: return immediately in <0.1ms and refresh in background if > 45s old
                if (now - _SHARED_TS) >= 45.0 and not _REFRESH_IN_FLIGHT:
                    _REFRESH_IN_FLIGHT = True
                    threading.Thread(target=self._do_network_refresh, args=(False,), daemon=True).start()
                return _SHARED_QUOTES

        return self._do_network_refresh(force=force)

    def resolve_symbol(self, raw_symbol: str) -> str:
        sym = raw_symbol.strip()
        if sym == "POLY:AUTO_TAIL":
            return self.polymarket.resolve_tail_hedge_symbol()
        quotes = self.refresh_quotes()
        if sym in quotes:
            return sym
        up = sym.upper()
        if up in quotes:
            return up
        if f"xyz:{up}" in quotes:
            return f"xyz:{up}"
        return sym

    def get_quote(self, symbol: str) -> Dict[str, Any]:
        sym = self.resolve_symbol(symbol)
        quotes = self.refresh_quotes()
        if sym in quotes:
            return quotes[sym]
        return {
            "symbol": sym,
            "venue": "hl-xyz" if sym.startswith("xyz:") else ("polymarket" if sym.startswith("POLY:") else "us-equity"),
            "price": 100.0,
            "prev_day_price": 100.0,
            "change_24h_pct": 0.0,
            "funding_hourly_pct": 0.0,
            "funding_annual_pct": 0.0,
            "volume_24h_usd": 0.0,
            "max_leverage": 5,
            "beta": ASSET_BETA_MAP.get(sym, 1.0),
            "is_24_7": True,
        }

    def simulate_execution(self, symbol: str, is_buy: bool, notional_usd: float) -> Dict[str, Any]:
        """Walk L2 book for Hyperliquid Perps (`hl-perp` / `hl-xyz`) or model depth impact for Equities/Polymarket."""
        q = self.get_quote(symbol)
        sym = q["symbol"]
        venue = q["venue"]
        mid = float(q["price"])

        if venue in ("hl-perp", "hl-xyz"):
            fill = self.hl.walk_l2_book(sym, is_buy=is_buy, notional_usd=notional_usd)
            fill["venue"] = venue
            fill["symbol"] = sym
            return fill

        if venue == "polymarket":
            liq = max(float(q.get("liquidity_usd") or 25000.0), 5000.0)
            slip_bps = min(120.0, round(6.0 + (notional_usd / liq) * 85.0, 2))
        else:
            slip_bps = min(40.0, round(1.8 + (notional_usd / 1_000_000.0) * 8.0, 2))

        exec_px = mid * (1.0 + slip_bps / 10000.0) if is_buy else mid * max(0.01, 1.0 - slip_bps / 10000.0)
        if venue == "polymarket":
            exec_px = max(0.005, min(0.995, exec_px))
        return {
            "symbol": sym,
            "venue": venue,
            "mid_price": mid,
            "exec_price": exec_px,
            "slippage_bps": slip_bps,
        }

    def featured_board(self) -> Dict[str, Any]:
        quotes = self.refresh_quotes()
        xyz_list = [quotes[s] for s in XYZ_PERP_UNIVERSE if s in quotes]
        crypto_list = [quotes[s] for s in CRYPTO_PERP_UNIVERSE if s in quotes]
        equity_list = [quotes[s] for s in US_EQUITY_UNIVERSE if s in quotes]
        poly_all = [q for q in quotes.values() if q.get("venue") == "polymarket"]
        poly_all.sort(key=lambda x: (bool(x.get("is_macro_finance")), float(x.get("volume_24h_usd", 0.0))), reverse=True)

        # Highlight top funding carry opportunities across all 24/7 perps
        all_perps = [q for q in quotes.values() if q.get("venue") in ("hl-perp", "hl-xyz") and float(q.get("volume_24h_usd", 0)) >= 500_000]
        most_negative_funding = sorted(all_perps, key=lambda x: float(x.get("funding_annual_pct", 0.0)))[:6]
        most_positive_funding = sorted(all_perps, key=lambda x: float(x.get("funding_annual_pct", 0.0)), reverse=True)[:6]

        return {
            "as_of_ms": int(time.time() * 1000),
            "total_instruments": len(quotes),
            "xyz_equity_perps": xyz_list,
            "crypto_perps": crypto_list,
            "us_equities": equity_list,
            "polymarket": poly_all[:12],
            "funding_carry_scanner": {
                "shorts_pay_longs": most_negative_funding,
                "longs_pay_shorts": most_positive_funding,
            },
        }

    def preview_combo_curve(self, legs: List[Dict[str, Any]], interval: str = "1h", points: int = 48) -> Dict[str, Any]:
        """Compute live synthetic NAV curve (base=100), net beta, and annualized funding carry for any multi-leg Combo."""
        if not legs:
            return {"nav_series": [], "current_nav": 100.0, "return_pct": 0.0, "net_beta": 0.0, "net_funding_annual_pct": 0.0}

        total_w = sum(abs(float(l.get("weight", 0.0))) for l in legs) or 1.0
        norm_legs = []
        leg_series: List[Tuple[float, List[float]]] = []
        net_beta = 0.0
        net_funding_ann = 0.0
        live_24h_ret = 0.0

        for raw in legs:
            sym = self.resolve_symbol(str(raw["symbol"]))
            side = str(raw.get("side", "LONG")).upper()
            sign = -1.0 if side in ("SHORT", "NO", "SELL") else 1.0
            w = abs(float(raw.get("weight", 0.0))) / total_w
            lev = max(1.0, min(20.0, float(raw.get("leverage", 1.0))))
            q = self.get_quote(sym)

            beta = float(q.get("beta", 1.0))
            fund_ann = float(q.get("funding_annual_pct", 0.0))
            chg_24h = float(q.get("change_24h_pct", 0.0))

            net_beta += sign * w * lev * beta
            net_funding_ann += (-sign) * w * lev * fund_ann
            live_24h_ret += sign * w * lev * chg_24h

            candles: List[Dict[str, Any]] = []
            if q["venue"] in ("hl-perp", "hl-xyz"):
                candles = self.hl.fetch_candles(sym, interval=interval, limit=points)
            elif q["venue"] == "us-equity":
                candles = self.equities.fetch_candles(sym, limit=points)

            closes = [float(b["c"]) for b in candles if float(b.get("c", 0)) > 0]
            if len(closes) >= 4:
                leg_series.append((sign * w * lev, closes))

            norm_legs.append(
                {
                    "symbol": sym,
                    "venue": q["venue"],
                    "side": "SHORT" if sign < 0 else "LONG",
                    "weight": round(w, 4),
                    "leverage": lev,
                    "price": q["price"],
                    "change_24h_pct": q["change_24h_pct"],
                    "funding_annual_pct": fund_ann,
                }
            )

        nav_points: List[Dict[str, Any]] = []
        if leg_series:
            min_len = min(len(s[1]) for s in leg_series)
            now_ms = int(time.time() * 1000)
            step_ms = 3_600_000 if interval == "1h" else 86_400_000
            for idx in range(min_len):
                cum_ret = 0.0
                for signed_w_lev, closes in leg_series:
                    sub = closes[-min_len:]
                    base_px = sub[0]
                    cur_px = sub[idx]
                    leg_r = (cur_px - base_px) / base_px if base_px > 0 else 0.0
                    cum_ret += signed_w_lev * leg_r
                nav_points.append(
                    {
                        "t": now_ms - (min_len - 1 - idx) * step_ms,
                        "nav": round(100.0 * (1.0 + cum_ret), 3),
                    }
                )
        else:
            now_ms = int(time.time() * 1000)
            nav_points = [
                {"t": now_ms - 86_400_000, "nav": 100.0},
                {"t": now_ms, "nav": round(100.0 * (1.0 + live_24h_ret / 100.0), 3)},
            ]

        cur_nav = nav_points[-1]["nav"] if nav_points else 100.0
        return {
            "legs": norm_legs,
            "current_nav": cur_nav,
            "window_return_pct": round(cur_nav - 100.0, 2),
            "est_24h_return_pct": round(live_24h_ret, 2),
            "net_beta": round(net_beta, 3),
            "net_funding_annual_pct": round(net_funding_ann, 2),
            "nav_series": nav_points,
        }
