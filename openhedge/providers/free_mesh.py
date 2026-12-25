"""OpenHedge Free Open Data Mesh: 13 zero-key live financial, macro, cross-exchange, event & on-chain feeds."""

from __future__ import annotations

import json
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Dict, List, Optional

from openhedge.db import Database

_SHARED_MESH_SNAP: Optional[tuple[float, Dict[str, Any]]] = None


def _http_get_json(url: str, timeout: float = 5.5) -> Any:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36",
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.load(resp)


class FreeDataMesh:
    """Aggregates the richest zero-API-key live market, macro, CEX-vs-DEX, prediction, FX, sentiment & on-chain feeds."""

    CONNECTOR_CATALOG: List[Dict[str, str]] = [
        {"id": "hl-perp", "name": "Hyperliquid Crypto Perps L2", "category": "24/7 Perps & L2 Book", "auth": "Zero-Key Free"},
        {"id": "hl-xyz", "name": "Hyperliquid HIP-3 24/7 US Equity & Gold Perps", "category": "24/7 Equity/Commodity Perps", "auth": "Zero-Key Free"},
        {"id": "hl-vaults", "name": "Hyperliquid HLP Protocol Vault", "category": "On-Chain Market-Maker Benchmark", "auth": "Zero-Key Free"},
        {"id": "okx-perp", "name": "OKX Perpetual Swaps & Funding", "category": "CEX-vs-DEX Funding Arb", "auth": "Zero-Key Free"},
        {"id": "yahoo-equities", "name": "US Cash Equities & Sector ETFs", "category": "Equities & Spot-Perp Basis", "auth": "Zero-Key Free"},
        {"id": "macro-vix-rates", "name": "CBOE VIX & US 10Y Treasury Yield (^TNX)", "category": "Macro Volatility & Rates", "auth": "Zero-Key Free"},
        {"id": "global-fx", "name": "ECB / Frankfurter Global FX (USD/JPY, CHF, CNY, EUR)", "category": "FX Carry & Safe-Haven", "auth": "Zero-Key Free"},
        {"id": "polymarket", "name": "Polymarket Global Prediction CLOB", "category": "Event Tail-Hedge Odds", "auth": "Zero-Key Free"},
        {"id": "kalshi", "name": "Kalshi Regulated US Event Markets", "category": "Regulated Event Contracts", "auth": "Zero-Key Free"},
        {"id": "sec-edgar", "name": "SEC EDGAR Official Filings (13F / Form 4 / 8-K)", "category": "Primary Regulatory Filings", "auth": "Zero-Key Free"},
        {"id": "defillama", "name": "DeFiLlama Global Stablecoin Mints & Chain TVL", "category": "On-Chain Liquidity", "auth": "Zero-Key Free"},
        {"id": "fear-greed", "name": "Crypto Fear & Greed Contrarian Index", "category": "Crowd Sentiment Regime", "auth": "Zero-Key Free"},
        {"id": "news-rss", "name": "Live Macro, Fed & Frontier AI News RSS", "category": "Real-Time Headline Stream", "auth": "Zero-Key Free"},
    ]

    def __init__(self, db: Database) -> None:
        self.db = db

    def fetch_macro_rates_and_vix(self) -> Dict[str, Any]:
        cached = self.db.cache_get("mesh:macro_vix")
        if isinstance(cached, dict) and cached:
            return cached

        out: Dict[str, Any] = {}
        for label, sym in (("vix", "^VIX"), ("us10y_yield", "^TNX"), ("sp500", "^GSPC")):
            try:
                enc = urllib.parse.quote(sym)
                data = _http_get_json(f"https://query1.finance.yahoo.com/v8/finance/chart/{enc}?interval=1d&range=5d", timeout=5.0)
                res = ((data.get("chart") or {}).get("result") or [None])[0]
                if not res:
                    continue
                meta = res.get("meta") or {}
                q = ((res.get("indicators") or {}).get("quote") or [{}])[0]
                closes = [float(x) for x in (q.get("close") or []) if x is not None]
                px = float(meta.get("regularMarketPrice") or (closes[-1] if closes else 0.0))
                prev = float(closes[-2]) if len(closes) >= 2 else float(meta.get("chartPreviousClose") or px)
                chg = ((px - prev) / prev * 100.0) if prev > 0 else 0.0
                out[label] = {"value": round(px, 3), "change_pct": round(chg, 2)}
            except Exception:
                continue

        if out:
            vix_val = float((out.get("vix") or {}).get("value") or 18.0)
            out["vol_regime"] = "HIGH_VOL_STRESS" if vix_val >= 24.0 else ("LOW_VOL_COMPLACENT" if vix_val <= 14.5 else "NORMAL_DISPERSION")
            self.db.cache_set("mesh:macro_vix", out, ttl_sec=120.0)
            return out
        return self.db.cache_get("mesh:macro_vix", allow_stale=True) or {
            "vix": {"value": 17.5, "change_pct": 0.0},
            "us10y_yield": {"value": 4.25, "change_pct": 0.0},
            "vol_regime": "NORMAL_DISPERSION",
        }

    def fetch_global_fx(self) -> Dict[str, Any]:
        cached = self.db.cache_get("mesh:fx")
        if isinstance(cached, dict) and cached:
            return cached
        try:
            raw = _http_get_json("https://api.frankfurter.dev/v1/latest?base=USD", timeout=5.0)
            rates = raw.get("rates") or {}
            res = {
                "date": raw.get("date"),
                "USDJPY": rates.get("JPY"),
                "USDCHF": rates.get("CHF"),
                "USDCNY": rates.get("CNY"),
                "USDHKD": rates.get("HKD"),
                "EURUSD": round(1.0 / float(rates["EUR"]), 4) if rates.get("EUR") else None,
                "GBPUSD": round(1.0 / float(rates["GBP"]), 4) if rates.get("GBP") else None,
            }
            self.db.cache_set("mesh:fx", res, ttl_sec=600.0)
            return res
        except Exception:
            return self.db.cache_get("mesh:fx", allow_stale=True) or {"USDJPY": 154.2, "USDCHF": 0.865, "USDCNY": 7.18}

    def fetch_fear_and_greed(self) -> Dict[str, Any]:
        cached = self.db.cache_get("mesh:fng")
        if isinstance(cached, dict) and cached:
            return cached
        try:
            raw = _http_get_json("https://api.alternative.me/fng/?limit=2", timeout=5.0)
            items = raw.get("data") or []
            cur = items[0] if items else {}
            prev = items[1] if len(items) > 1 else cur
            res = {
                "score": int(cur.get("value") or 50),
                "classification": str(cur.get("value_classification") or "Neutral"),
                "prev_score": int(prev.get("value") or 50),
            }
            self.db.cache_set("mesh:fng", res, ttl_sec=300.0)
            return res
        except Exception:
            return self.db.cache_get("mesh:fng", allow_stale=True) or {"score": 50, "classification": "Neutral", "prev_score": 50}

    def fetch_okx_cross_exchange_arb(self, hl_perps: Dict[str, Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Compare live OKX Perpetual Swap prices & funding rates against Hyperliquid for CEX-DEX arb signals."""
        cached = self.db.cache_get("mesh:okx_arb")
        if isinstance(cached, list) and cached:
            return cached

        pairs = ["BTC", "ETH", "SOL", "DOGE", "XRP", "SUI"]
        arbs: List[Dict[str, Any]] = []
        try:
            tickers_raw = _http_get_json("https://www.okx.com/api/v5/market/tickers?instType=SWAP", timeout=5.5)
            okx_px_map = {}
            for row in tickers_raw.get("data") or []:
                inst = str(row.get("instId") or "")
                if inst.endswith("-USDT-SWAP"):
                    sym = inst.replace("-USDT-SWAP", "")
                    if sym in pairs:
                        okx_px_map[sym] = float(row.get("last") or 0.0)

            for sym in pairs:
                if sym not in hl_perps or sym not in okx_px_map or okx_px_map[sym] <= 0:
                    continue
                okx_fund_annual = 0.0
                try:
                    fr = _http_get_json(f"https://www.okx.com/api/v5/public/funding-rate?instId={sym}-USDT-SWAP", timeout=3.5)
                    f_list = fr.get("data") or []
                    if f_list:
                        # OKX funding settles every 8 hours (3x/day)
                        okx_fund_annual = float(f_list[0].get("fundingRate") or 0.0) * 3.0 * 365.0 * 100.0
                except Exception:
                    pass

                hl_q = hl_perps[sym]
                hl_px = float(hl_q["price"])
                okx_px = okx_px_map[sym]
                hl_fund_ann = float(hl_q.get("funding_annual_pct") or 0.0)
                price_spread_bps = round((hl_px - okx_px) / okx_px * 10000.0, 2)
                funding_diff_ann = round(hl_fund_ann - okx_fund_annual, 2)

                arbs.append(
                    {
                        "symbol": sym,
                        "hl_price": hl_px,
                        "okx_price": okx_px,
                        "price_spread_bps": price_spread_bps,
                        "hl_funding_annual_pct": hl_fund_ann,
                        "okx_funding_annual_pct": round(okx_fund_annual, 2),
                        "net_carry_edge_annual_pct": round(abs(funding_diff_ann), 2),
                        "recommended_leg": (
                            f"SHORT HL {sym} / LONG OKX {sym}" if funding_diff_ann > 0 else f"LONG HL {sym} / SHORT OKX {sym}"
                        ),
                    }
                )
            arbs.sort(key=lambda x: x["net_carry_edge_annual_pct"], reverse=True)
            if arbs:
                self.db.cache_set("mesh:okx_arb", arbs, ttl_sec=90.0)
                return arbs
        except Exception:
            pass
        return self.db.cache_get("mesh:okx_arb", allow_stale=True) or []

    def fetch_defillama_liquidity(self) -> Dict[str, Any]:
        cached = self.db.cache_get("mesh:defillama")
        if isinstance(cached, dict) and cached:
            return cached
        try:
            stables = _http_get_json("https://stablecoins.llama.fi/stablecoins?includePrices=false", timeout=6.0)
            pegged = stables.get("peggedAssets") or []
            total_stable_mcap = 0.0
            top_stables = []
            for s in pegged[:6]:
                circ = float(((s.get("circulating") or {}).get("peggedUSD")) or 0.0)
                prev_wk = float(((s.get("circulatingPrevWeek") or {}).get("peggedUSD")) or circ)
                chg_7d = ((circ - prev_wk) / prev_wk * 100.0) if prev_wk > 0 else 0.0
                total_stable_mcap += circ
                if s.get("symbol") in ("USDT", "USDC", "USDe", "DAI", "USDS"):
                    top_stables.append(
                        {
                            "symbol": s.get("symbol"),
                            "circulating_billion_usd": round(circ / 1e9, 2),
                            "change_7d_pct": round(chg_7d, 2),
                        }
                    )

            chains_raw = _http_get_json("https://api.llama.fi/v2/chains", timeout=5.5)
            focus_chains = []
            for c in sorted(chains_raw or [], key=lambda x: float(x.get("tvl") or 0.0), reverse=True):
                nm = str(c.get("name") or "")
                if nm in ("Ethereum", "Solana", "Arbitrum", "Base", "Hyperliquid L1", "Hyperliquid", "BSC", "Bitcoin"):
                    focus_chains.append({"chain": nm, "tvl_billion_usd": round(float(c.get("tvl") or 0.0) / 1e9, 2)})

            res = {
                "top_stablecoins_mcap_billion_usd": round(total_stable_mcap / 1e9, 2),
                "stablecoins": top_stables,
                "chains_tvl": focus_chains[:6],
            }
            self.db.cache_set("mesh:defillama", res, ttl_sec=600.0)
            return res
        except Exception:
            return self.db.cache_get("mesh:defillama", allow_stale=True) or {"top_stablecoins_mcap_billion_usd": 0.0, "stablecoins": [], "chains_tvl": []}

    def fetch_kalshi_events(self) -> List[Dict[str, Any]]:
        cached = self.db.cache_get("mesh:kalshi")
        if isinstance(cached, list) and cached:
            return cached
        try:
            raw = _http_get_json("https://api.elections.kalshi.com/trade-api/v2/markets?status=open&limit=25", timeout=5.5)
            markets = raw.get("markets") or []
            out: List[Dict[str, Any]] = []
            for m in markets:
                title = str(m.get("title") or m.get("subtitle") or "").strip()
                ticker = str(m.get("ticker") or "").strip()
                if not title or not ticker:
                    continue
                yes_bid = float(m.get("yes_bid") or 0.0)
                yes_ask = float(m.get("yes_ask") or 0.0)
                last_px = float(m.get("last_price") or ((yes_bid + yes_ask) / 2.0 if (yes_bid + yes_ask) > 0 else 50.0))
                # Kalshi prices are in cents (1..99) or dollars depending on field; normalize to probability [0, 1]
                prob = last_px / 100.0 if last_px > 1.0 else last_px
                vol = float(m.get("volume_24h") or m.get("volume") or 0.0)
                out.append(
                    {
                        "ticker": ticker,
                        "title": title[:110],
                        "yes_prob": round(max(0.01, min(0.99, prob)), 3),
                        "volume": vol,
                    }
                )
            out.sort(key=lambda x: x["volume"], reverse=True)
            if out:
                self.db.cache_set("mesh:kalshi", out[:8], ttl_sec=180.0)
                return out[:8]
        except Exception:
            pass
        return self.db.cache_get("mesh:kalshi", allow_stale=True) or []

    def fetch_live_news_rss(self) -> List[Dict[str, str]]:
        cached = self.db.cache_get("mesh:news_rss")
        if isinstance(cached, list) and cached:
            return cached
        try:
            url = "https://news.google.com/rss/search?q=(Nvidia+OR+Tesla+OR+Bitcoin+OR+Federal+Reserve+OR+OpenAI+OR+Tariffs)+when:2d&hl=en-US&gl=US&ceid=US:en"
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=5.5) as resp:
                xml_bytes = resp.read()
            root = ET.fromstring(xml_bytes)
            items = []
            for it in root.findall(".//item")[:10]:
                title = (it.findtext("title") or "").strip()
                link = (it.findtext("link") or "").strip()
                pub = (it.findtext("pubDate") or "").strip()
                if title:
                    items.append({"title": title, "url": link, "published": pub})
            if items:
                self.db.cache_set("mesh:news_rss", items, ttl_sec=240.0)
                return items
        except Exception:
            pass
        return self.db.cache_get("mesh:news_rss", allow_stale=True) or []

    def full_mesh_snapshot(self, hl_perps: Optional[Dict[str, Dict[str, Any]]] = None) -> Dict[str, Any]:
        global _SHARED_MESH_SNAP
        now = time.time()
        if _SHARED_MESH_SNAP is not None and (now - _SHARED_MESH_SNAP[0] < 90.0):
            return dict(_SHARED_MESH_SNAP[1])

        perps = hl_perps or {}
        with ThreadPoolExecutor(max_workers=6) as pool:
            f_macro = pool.submit(self.fetch_macro_rates_and_vix)
            f_fx = pool.submit(self.fetch_global_fx)
            f_fng = pool.submit(self.fetch_fear_and_greed)
            f_okx = pool.submit(self.fetch_okx_cross_exchange_arb, perps)
            f_llama = pool.submit(self.fetch_defillama_liquidity)
            f_kalshi = pool.submit(self.fetch_kalshi_events)
            f_news = pool.submit(self.fetch_live_news_rss)

            macro = f_macro.result()
            fx = f_fx.result()
            fng = f_fng.result()
            okx_arb = f_okx.result()
            llama = f_llama.result()
            kalshi = f_kalshi.result()
            news = f_news.result()

        res = {
            "as_of_ms": int(time.time() * 1000),
            "connectors_count": len(self.CONNECTOR_CATALOG),
            "connectors": self.CONNECTOR_CATALOG,
            "macro_regime": macro,
            "global_fx": fx,
            "fear_greed": fng,
            "okx_vs_hl_arb": okx_arb,
            "onchain_liquidity": llama,
            "kalshi_events": kalshi,
            "live_headlines": news,
        }
        _SHARED_MESH_SNAP = (time.time(), res)
        return dict(res)
