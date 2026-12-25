"""US Cash Equities & Macro ETFs quote and candle provider (Yahoo Chart v8 + 24/7 xyz cross-ref)."""

from __future__ import annotations

import json
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Dict, List, Optional

from openhedge.config import US_EQUITY_UNIVERSE
from openhedge.db import Database


def _fetch_yahoo_chart(symbol: str, interval: str = "1d", range_str: str = "1mo", timeout: float = 6.0) -> Optional[Dict[str, Any]]:
    enc = urllib.parse.quote(symbol)
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{enc}?interval={interval}&range={range_str}"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36",
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        payload = json.load(resp)
    res = ((payload.get("chart") or {}).get("result") or [None])[0]
    return res


class EquitiesProvider:
    """Zero-key US Equities & Macro ETF provider."""

    def __init__(self, db: Database) -> None:
        self.db = db
        self._mem: tuple[float, Dict[str, Dict[str, Any]]] = (0.0, {})

    def fetch_quotes(self, symbols: Optional[List[str]] = None, hl_perps: Optional[Dict[str, Dict[str, Any]]] = None) -> Dict[str, Dict[str, Any]]:
        targets = symbols or US_EQUITY_UNIVERSE
        now = time.time()
        if symbols is None and self._mem[1] and (now - self._mem[0] < 30.0):
            return self._mem[1]

        cached = self.db.cache_get("eq:quotes") if symbols is None else None
        if isinstance(cached, dict) and cached:
            self._mem = (now, cached)
            return cached

        out: Dict[str, Dict[str, Any]] = {}
        missing: List[str] = []
        for sym in targets:
            c_hit = self.db.cache_get(f"eq:sym:{sym}")
            if isinstance(c_hit, dict) and c_hit.get("price", 0) > 0:
                out[sym] = c_hit
            else:
                missing.append(sym)

        def _pull_network(sym: str) -> Optional[Dict[str, Any]]:
            try:
                res = _fetch_yahoo_chart(sym, interval="1d", range="10d", timeout=4.5)
                if not res:
                    return None
                meta = res.get("meta") or {}
                q = ((res.get("indicators") or {}).get("quote") or [{}])[0]
                closes = [float(x) for x in (q.get("close") or []) if x is not None]
                vols = [float(x) for x in (q.get("volume") or []) if x is not None]
                price = float(meta.get("regularMarketPrice") or (closes[-1] if closes else 0.0))
                if price <= 0:
                    return None
                prev = float(closes[-2]) if len(closes) >= 2 else float(meta.get("chartPreviousClose") or price)
                chg = ((price - prev) / prev * 100.0) if prev > 0 else 0.0
                vol_usd = (vols[-1] * price) if vols else 0.0
                return {
                    "symbol": sym,
                    "venue": "us-equity",
                    "price": round(price, 4),
                    "prev_day_price": round(prev, 4),
                    "change_24h_pct": round(chg, 3),
                    "volume_24h_usd": round(vol_usd, 2),
                    "funding_hourly_pct": 0.0,
                    "funding_annual_pct": 0.0,
                    "max_leverage": 2,
                    "featured": sym in US_EQUITY_UNIVERSE,
                    "is_24_7": False,
                }
            except Exception:
                return None

        if missing:
            with ThreadPoolExecutor(max_workers=8) as pool:
                for sym, fetched in zip(missing, pool.map(_pull_network, missing)):
                    if fetched:
                        self.db.cache_set(f"eq:sym:{sym}", fetched, ttl_sec=60.0)
                        out[sym] = fetched
                    else:
                        stale = self.db.cache_get(f"eq:sym:{sym}", allow_stale=True)
                        if isinstance(stale, dict):
                            out[sym] = stale
                        elif hl_perps and f"xyz:{sym}" in hl_perps:
                            p = hl_perps[f"xyz:{sym}"]
                            out[sym] = {
                                "symbol": sym,
                                "venue": "us-equity",
                                "price": p["price"],
                                "prev_day_price": p["prev_day_price"],
                                "change_24h_pct": p["change_24h_pct"],
                                "volume_24h_usd": p["volume_24h_usd"],
                                "funding_hourly_pct": 0.0,
                                "funding_annual_pct": 0.0,
                                "max_leverage": 2,
                                "featured": True,
                                "is_24_7": False,
                            }

        # Annotate 24/7 Perp Basis gap when both cash equity and xyz:SYM exist
        if hl_perps:
            for sym, item in out.items():
                xyz_key = f"xyz:{sym}"
                if xyz_key in hl_perps and item["price"] > 0:
                    perp_px = float(hl_perps[xyz_key]["price"])
                    item["xyz_perp_price"] = perp_px
                    item["perp_basis_bps"] = round((perp_px - item["price"]) / item["price"] * 10000.0, 2)

        if symbols is None and out:
            self.db.cache_set("eq:quotes", out, ttl_sec=45.0)
            self._mem = (now, out)
        return out

    def fetch_candles(self, symbol: str, limit: int = 60) -> List[Dict[str, Any]]:
        ck = f"eq:candles:{symbol}:{limit}"
        cached = self.db.cache_get(ck)
        if isinstance(cached, list) and cached:
            return cached
        try:
            res = _fetch_yahoo_chart(symbol, interval="1d", range="3mo", timeout=6.0)
            if not res:
                return []
            ts_list = res.get("timestamp") or []
            q = ((res.get("indicators") or {}).get("quote") or [{}])[0]
            opens = q.get("open") or []
            highs = q.get("high") or []
            lows = q.get("low") or []
            closes = q.get("close") or []
            vols = q.get("volume") or []
            bars: List[Dict[str, Any]] = []
            for i, t in enumerate(ts_list):
                c = closes[i] if i < len(closes) else None
                if c is None:
                    continue
                bars.append(
                    {
                        "t": int(t) * 1000,
                        "o": float(opens[i] if i < len(opens) and opens[i] is not None else c),
                        "h": float(highs[i] if i < len(highs) and highs[i] is not None else c),
                        "l": float(lows[i] if i < len(lows) and lows[i] is not None else c),
                        "c": float(c),
                        "v": float(vols[i] if i < len(vols) and vols[i] is not None else 0.0),
                    }
                )
            bars = bars[-limit:]
            if bars:
                self.db.cache_set(ck, bars, ttl_sec=600.0)
                return bars
        except Exception:
            pass
        return self.db.cache_get(ck, allow_stale=True) or []
