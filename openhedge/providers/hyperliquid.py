"""Hyperliquid live market data, 24/7 xyz equity perps, L2 orderbook walk, and Vaults."""

from __future__ import annotations

import json
import time
import urllib.request
from typing import Any, Dict, List, Optional, Tuple

from openhedge.config import CRYPTO_PERP_UNIVERSE, XYZ_PERP_UNIVERSE
from openhedge.db import Database

HL_INFO_URL = "https://api.hyperliquid.xyz/info"
HLP_VAULT_ADDRESS = "0xdfc24b077bc1425ad1dea75bcb6f8158e10df303"


def _hl_post(payload: Dict[str, Any], timeout: float = 7.0) -> Any:
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        HL_INFO_URL,
        data=data,
        headers={
            "Content-Type": "application/json",
            "User-Agent": "OpenHedge/0.1",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.load(resp)


class HyperliquidProvider:
    """Zero-key Hyperliquid Crypto Perps + HIP-3 24/7 Equity/Commodity Perps + L2 Book engine."""

    def __init__(self, db: Database) -> None:
        self.db = db
        self._mem_quotes: Tuple[float, Dict[str, Dict[str, Any]]] = (0.0, {})
        self._mem_books: Dict[str, Tuple[float, Dict[str, Any]]] = {}

    def fetch_all_perps(self, force: bool = False) -> Dict[str, Dict[str, Any]]:
        now = time.time()
        if not force and self._mem_quotes[1] and (now - self._mem_quotes[0] < 8.0):
            return self._mem_quotes[1]

        if not force:
            cached = self.db.cache_get("hl:all_perps")
            if isinstance(cached, dict) and cached:
                self._mem_quotes = (now, cached)
                return cached

        out: Dict[str, Dict[str, Any]] = {}
        # 1. Main Crypto Perps
        try:
            meta, ctxs = _hl_post({"type": "metaAndAssetCtxs"})
            for u, c in zip(meta.get("universe", []), ctxs):
                sym = str(u.get("name", "")).strip()
                if not sym:
                    continue
                mark = float(c.get("markPx") or c.get("midPx") or 0.0)
                if mark <= 0:
                    continue
                prev = float(c.get("prevDayPx") or mark)
                chg_pct = ((mark - prev) / prev * 100.0) if prev > 0 else 0.0
                funding_hr = float(c.get("funding") or 0.0)
                oi_coins = float(c.get("openInterest") or 0.0)
                vol_24h = float(c.get("dayNtlVlm") or 0.0)
                out[sym] = {
                    "symbol": sym,
                    "venue": "hl-perp",
                    "price": mark,
                    "oracle_price": float(c.get("oraclePx") or mark),
                    "prev_day_price": prev,
                    "change_24h_pct": round(chg_pct, 3),
                    "funding_hourly_pct": round(funding_hr * 100.0, 5),
                    "funding_annual_pct": round(funding_hr * 24.0 * 365.0 * 100.0, 2),
                    "open_interest_usd": round(oi_coins * mark, 2),
                    "volume_24h_usd": round(vol_24h, 2),
                    "max_leverage": int(u.get("maxLeverage") or 20),
                    "featured": sym in CRYPTO_PERP_UNIVERSE,
                    "is_24_7": True,
                }
        except Exception:
            pass

        # 2. HIP-3 24/7 Equity, Index & Commodity Perps (dex="xyz")
        try:
            xyz_meta, xyz_ctxs = _hl_post({"type": "metaAndAssetCtxs", "dex": "xyz"})
            for u, c in zip(xyz_meta.get("universe", []), xyz_ctxs):
                sym = str(u.get("name", "")).strip()
                if not sym:
                    continue
                mark = float(c.get("markPx") or c.get("midPx") or 0.0)
                if mark <= 0:
                    continue
                prev = float(c.get("prevDayPx") or mark)
                chg_pct = ((mark - prev) / prev * 100.0) if prev > 0 else 0.0
                funding_hr = float(c.get("funding") or 0.0)
                oi_coins = float(c.get("openInterest") or 0.0)
                vol_24h = float(c.get("dayNtlVlm") or 0.0)
                out[sym] = {
                    "symbol": sym,
                    "venue": "hl-xyz",
                    "price": mark,
                    "oracle_price": float(c.get("oraclePx") or mark),
                    "prev_day_price": prev,
                    "change_24h_pct": round(chg_pct, 3),
                    "funding_hourly_pct": round(funding_hr * 100.0, 5),
                    "funding_annual_pct": round(funding_hr * 24.0 * 365.0 * 100.0, 2),
                    "open_interest_usd": round(oi_coins * mark, 2),
                    "volume_24h_usd": round(vol_24h, 2),
                    "max_leverage": int(u.get("maxLeverage") or 10),
                    "featured": sym in XYZ_PERP_UNIVERSE,
                    "is_24_7": True,
                }
        except Exception:
            pass

        if out:
            self.db.cache_set("hl:all_perps", out, ttl_sec=12.0)
            self._mem_quotes = (now, out)
            return out

        stale = self.db.cache_get("hl:all_perps", allow_stale=True)
        if isinstance(stale, dict) and stale:
            return stale
        return {}

    def fetch_l2_book(self, coin: str, depth: int = 8) -> Dict[str, Any]:
        now = time.time()
        hit = self._mem_books.get(coin)
        if hit and (now - hit[0] < 4.0):
            return hit[1]

        try:
            raw = _hl_post({"type": "l2Book", "coin": coin}, timeout=5.0)
            levels = raw.get("levels") or [[], []]
            bids_raw = levels[0][:depth] if len(levels) > 0 else []
            asks_raw = levels[1][:depth] if len(levels) > 1 else []
            bids = [{"px": float(b["px"]), "sz": float(b["sz"]), "usd": round(float(b["px"]) * float(b["sz"]), 2)} for b in bids_raw]
            asks = [{"px": float(a["px"]), "sz": float(a["sz"]), "usd": round(float(a["px"]) * float(a["sz"]), 2)} for a in asks_raw]
            best_bid = bids[0]["px"] if bids else 0.0
            best_ask = asks[0]["px"] if asks else 0.0
            mid = (best_bid + best_ask) / 2.0 if (best_bid > 0 and best_ask > 0) else (best_bid or best_ask)
            spread_bps = ((best_ask - best_bid) / mid * 10000.0) if mid > 0 and best_ask >= best_bid > 0 else 1.5
            bid_depth_usd = sum(b["usd"] for b in bids)
            ask_depth_usd = sum(a["usd"] for a in asks)
            tot_depth = bid_depth_usd + ask_depth_usd
            imbalance = ((bid_depth_usd - ask_depth_usd) / tot_depth) if tot_depth > 0 else 0.0
            book = {
                "symbol": coin,
                "mid_price": mid,
                "best_bid": best_bid,
                "best_ask": best_ask,
                "spread_bps": round(spread_bps, 2),
                "bid_depth_usd": round(bid_depth_usd, 2),
                "ask_depth_usd": round(ask_depth_usd, 2),
                "imbalance": round(imbalance, 4),
                "bids": bids,
                "asks": asks,
                "timestamp_ms": int(raw.get("time") or int(now * 1000)),
            }
            self._mem_books[coin] = (now, book)
            return book
        except Exception:
            q = self.fetch_all_perps().get(coin)
            px = float(q["price"]) if q else 100.0
            half = px * 0.0002
            return {
                "symbol": coin,
                "mid_price": px,
                "best_bid": round(px - half, 6),
                "best_ask": round(px + half, 6),
                "spread_bps": 4.0,
                "bid_depth_usd": 250000.0,
                "ask_depth_usd": 250000.0,
                "imbalance": 0.0,
                "bids": [{"px": round(px - half, 6), "sz": 250000.0 / px, "usd": 250000.0}],
                "asks": [{"px": round(px + half, 6), "sz": 250000.0 / px, "usd": 250000.0}],
                "timestamp_ms": int(now * 1000),
            }

    def walk_l2_book(self, coin: str, is_buy: bool, notional_usd: float) -> Dict[str, float]:
        """Walk real L2 orderbook levels to compute realistic VWAP fill price and slippage bps."""
        book = self.fetch_l2_book(coin, depth=10)
        mid = float(book.get("mid_price") or 0.0)
        ladder = book.get("asks" if is_buy else "bids") or []
        if mid <= 0 or not ladder or notional_usd <= 0:
            fallback_px = mid if mid > 0 else 100.0
            slip = 2.5
            exec_px = fallback_px * (1.0 + slip / 10000.0) if is_buy else fallback_px * (1.0 - slip / 10000.0)
            return {"mid_price": fallback_px, "exec_price": exec_px, "slippage_bps": slip}

        remaining_usd = float(notional_usd)
        filled_qty = 0.0
        spent_usd = 0.0
        last_px = ladder[0]["px"]

        for lvl in ladder:
            px = float(lvl["px"])
            avail_usd = float(lvl["usd"])
            if px <= 0 or avail_usd <= 0:
                continue
            take_usd = min(remaining_usd, avail_usd)
            filled_qty += take_usd / px
            spent_usd += take_usd
            remaining_usd -= take_usd
            last_px = px
            if remaining_usd <= 1e-6:
                break

        if remaining_usd > 1e-6:
            # Extrapolate tail impact beyond visible top-10 depth
            extra_impact = 0.0004 * (1.0 + remaining_usd / max(spent_usd, 25000.0))
            tail_px = last_px * (1.0 + extra_impact) if is_buy else last_px * max(0.5, 1.0 - extra_impact)
            filled_qty += remaining_usd / tail_px
            spent_usd += remaining_usd

        vwap = spent_usd / filled_qty if filled_qty > 0 else mid
        raw_slip_bps = ((vwap - mid) / mid * 10000.0) if is_buy else ((mid - vwap) / mid * 10000.0)
        slip_bps = max(0.5, round(raw_slip_bps, 2))
        return {
            "mid_price": mid,
            "exec_price": vwap,
            "slippage_bps": slip_bps,
        }

    def fetch_candles(self, coin: str, interval: str = "1h", limit: int = 72) -> List[Dict[str, Any]]:
        cache_key = f"hl:candles:{coin}:{interval}:{limit}"
        cached = self.db.cache_get(cache_key)
        if isinstance(cached, list) and cached:
            return cached

        step_ms_map = {"15m": 900_000, "1h": 3_600_000, "4h": 14_400_000, "1d": 86_400_000}
        step_ms = step_ms_map.get(interval, 3_600_000)
        end_ms = int(time.time() * 1000)
        start_ms = end_ms - step_ms * (limit + 4)

        try:
            raw = _hl_post(
                {
                    "type": "candleSnapshot",
                    "req": {"coin": coin, "interval": interval, "startTime": start_ms, "endTime": end_ms},
                },
                timeout=7.0,
            )
            bars = [
                {
                    "t": int(b["t"]),
                    "o": float(b["o"]),
                    "h": float(b["h"]),
                    "l": float(b["l"]),
                    "c": float(b["c"]),
                    "v": float(b["v"]),
                }
                for b in (raw or [])[-limit:]
            ]
            if bars:
                self.db.cache_set(cache_key, bars, ttl_sec=120.0)
                return bars
        except Exception:
            pass
        return self.db.cache_get(cache_key, allow_stale=True) or []

    def fetch_hlp_vault(self) -> Dict[str, Any]:
        cached = self.db.cache_get("hl:hlp_vault")
        if isinstance(cached, dict) and cached:
            return cached
        try:
            raw = _hl_post({"type": "vaultDetails", "vaultAddress": HLP_VAULT_ADDRESS}, timeout=6.0)
            apr = float(raw.get("apr") or 0.08)
            portfolio = raw.get("portfolio") or []
            month_curve: List[Tuple[int, float]] = []
            for entry in portfolio:
                if isinstance(entry, list) and len(entry) == 2 and entry[0] in ("month", "allTime"):
                    hist = entry[1].get("accountValueHistory") or []
                    pnl_hist = entry[1].get("pnlHistory") or []
                    if pnl_hist and len(pnl_hist) >= 2:
                        base_eq = float(hist[0][1]) if hist and float(hist[0][1]) > 0 else 50_000_000.0
                        p0 = float(pnl_hist[0][1])
                        month_curve = [(int(pt[0]), round((float(pt[1]) - p0) / base_eq * 100.0, 3)) for pt in pnl_hist[-30:]]
                        break
            res = {
                "name": raw.get("name") or "Hyperliquidity Provider (HLP)",
                "vault_address": HLP_VAULT_ADDRESS,
                "apr_pct": round(apr * 100.0, 2),
                "month_return_series": month_curve,
                "source_url": f"https://app.hyperliquid.xyz/vaults/{HLP_VAULT_ADDRESS}",
            }
            self.db.cache_set("hl:hlp_vault", res, ttl_sec=300.0)
            return res
        except Exception:
            return {
                "name": "Hyperliquidity Provider (HLP)",
                "vault_address": HLP_VAULT_ADDRESS,
                "apr_pct": 7.92,
                "month_return_series": [],
                "source_url": f"https://app.hyperliquid.xyz/vaults/{HLP_VAULT_ADDRESS}",
            }
