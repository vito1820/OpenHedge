"""Polymarket live event probabilities provider for Everything-Combo event hedging."""

from __future__ import annotations

import json
import time
import urllib.request
from typing import Any, Dict, List

from openhedge.db import Database

GAMMA_MARKETS_URL = (
    "https://gamma-api.polymarket.com/markets?active=true&closed=false&order=volume24hr&ascending=false&limit=35"
)

MACRO_FINANCE_KEYWORDS = (
    "bitcoin", "btc", "eth", "crypto", "fed", "rate", "recession", "tariff",
    "openai", "ai", "anthropic", "google", "tesla", "elon", "nvidia",
    "ipo", "gold", "inflation", "nasdaq", "sp500", "s&p", "trump", "china", "sec"
)


class PolymarketProvider:
    """Zero-key Polymarket prediction contracts mapped to tradeable POLY:<slug> legs."""

    def __init__(self, db: Database) -> None:
        self.db = db
        self._mem: tuple[float, Dict[str, Dict[str, Any]]] = (0.0, {})

    def fetch_markets(self, force: bool = False) -> Dict[str, Dict[str, Any]]:
        now = time.time()
        if not force and self._mem[1] and (now - self._mem[0] < 30.0):
            return self._mem[1]

        if not force:
            cached = self.db.cache_get("poly:markets")
            if isinstance(cached, dict) and cached:
                self._mem = (now, cached)
                return cached

        out: Dict[str, Dict[str, Any]] = {}
        try:
            req = urllib.request.Request(
                GAMMA_MARKETS_URL,
                headers={"User-Agent": "Mozilla/5.0", "Accept": "application/json"},
            )
            with urllib.request.urlopen(req, timeout=7.0) as resp:
                rows = json.load(resp)

            for m in rows or []:
                slug = str(m.get("slug") or "").strip()
                question = str(m.get("question") or "").strip()
                if not slug or not question:
                    continue
                prices_raw = m.get("outcomePrices")
                if isinstance(prices_raw, str):
                    try:
                        prices = [float(x) for x in json.loads(prices_raw)]
                    except Exception:
                        continue
                elif isinstance(prices_raw, list):
                    prices = [float(x) for x in prices_raw]
                else:
                    continue
                if not prices:
                    continue
                yes_px = max(0.01, min(0.99, float(prices[0])))
                no_px = max(0.01, min(0.99, float(prices[1]) if len(prices) > 1 else (1.0 - yes_px)))
                vol_24h = float(m.get("volume24hr") or 0.0)
                liq = float(m.get("liquidityNum") or m.get("liquidity") or 25000.0)
                q_low = question.lower()
                is_macro_fin = any(k in q_low for k in MACRO_FINANCE_KEYWORDS)
                short_slug = slug[:36]
                sym = f"POLY:{short_slug}"
                chg_1d = float(m.get("oneDayPriceChange") or 0.0) * 100.0
                out[sym] = {
                    "symbol": sym,
                    "slug": slug,
                    "question": question,
                    "venue": "polymarket",
                    "price": round(yes_px, 4),
                    "yes_price": round(yes_px, 4),
                    "no_price": round(no_px, 4),
                    "prev_day_price": round(max(0.01, yes_px - (chg_1d / 100.0)), 4),
                    "change_24h_pct": round(chg_1d, 2),
                    "volume_24h_usd": round(vol_24h, 2),
                    "liquidity_usd": round(liq, 2),
                    "funding_hourly_pct": 0.0,
                    "funding_annual_pct": 0.0,
                    "max_leverage": 1,
                    "is_macro_finance": is_macro_fin,
                    "featured": is_macro_fin,
                    "is_24_7": True,
                    "url": f"https://polymarket.com/event/{slug}",
                }
        except Exception:
            pass

        if out:
            self.db.cache_set("poly:markets", out, ttl_sec=90.0)
            self._mem = (now, out)
            return out

        stale = self.db.cache_get("poly:markets", allow_stale=True)
        if isinstance(stale, dict) and stale:
            return stale
        return {}

    def resolve_tail_hedge_symbol(self) -> str:
        """Pick the highest-liquidity live macro/crypto Polymarket contract for auto tail-hedging."""
        mkts = self.fetch_markets()
        macro_candidates = [
            v for v in mkts.values()
            if v.get("is_macro_finance") and 0.02 <= float(v.get("price", 0.5)) <= 0.85
        ]
        if macro_candidates:
            macro_candidates.sort(key=lambda x: float(x.get("volume_24h_usd", 0.0)), reverse=True)
            return str(macro_candidates[0]["symbol"])
        if mkts:
            top = sorted(mkts.values(), key=lambda x: float(x.get("volume_24h_usd", 0.0)), reverse=True)[0]
            return str(top["symbol"])
        return "xyz:GOLD"
