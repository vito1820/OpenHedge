"""Shadow Legend Rival Pods: track real-world multi-strat funds, AI macro books, insiders, Congress, and HLP Vault."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import time
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional

from openhedge.config import SEC_TICKER_CIKS
from openhedge.db import Database
from openhedge.providers.hyperliquid import HyperliquidProvider

_SHARED_SEC_DIGEST: Optional[tuple[float, List[Dict[str, Any]]]] = None


def _fetch_sec_recent_filings(ticker: str, cik: str, limit: int = 4) -> List[Dict[str, Any]]:
    url = f"https://data.sec.gov/submissions/CIK{cik}.json"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "OpenHedge/0.1 (research@weitong.ai)",
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=5.0) as resp:
        data = json.load(resp)
    recent = (data.get("filings") or {}).get("recent") or {}
    forms = recent.get("form") or []
    dates = recent.get("filingDate") or []
    accs = recent.get("accessionNumber") or []
    docs = recent.get("primaryDocument") or []
    out: List[Dict[str, Any]] = []
    cik_int = str(int(cik))
    for i, form in enumerate(forms):
        if form not in ("4", "8-K", "10-Q", "10-K", "13F-HR", "SC 13G", "SC 13G/A"):
            continue
        acc = str(accs[i]).replace("-", "") if i < len(accs) else ""
        doc = str(docs[i]) if i < len(docs) else ""
        fdate = str(dates[i]) if i < len(dates) else ""
        out.append(
            {
                "ticker": ticker,
                "form": form,
                "filing_date": fdate,
                "url": f"https://www.sec.gov/Archives/edgar/data/{cik_int}/{acc}/{doc}" if acc and doc else f"https://www.sec.gov/edgar/browse/?CIK={cik}",
            }
        )
        if len(out) >= limit:
            break
    return out


class SmartMoneyBridge:
    """Optional local structured smart-money enricher (auto-activates only when authenticated locally)."""

    def __init__(self, db: Database) -> None:
        self.db = db
        self._bin: Optional[str] = None
        self._ready_checked_at: float = 0.0
        self._is_ready: bool = False

    def _resolve_bin(self) -> Optional[str]:
        if self._bin is not None:
            return self._bin or None
        custom = os.environ.get("OPENHEDGE_SMART_BIN", "").strip()
        if custom and shutil.which(custom):
            self._bin = shutil.which(custom) or ""
            return self._bin or None
        local_cbk = Path.home() / ".local" / "bin" / "cbk"
        if local_cbk.exists():
            self._bin = str(local_cbk)
            return self._bin
        found = shutil.which("cbk")
        self._bin = found or ""
        return self._bin or None

    def is_ready(self) -> bool:
        now = time.time()
        if now - self._ready_checked_at < 120.0:
            return self._is_ready
        self._ready_checked_at = now
        binary = self._resolve_bin()
        if not binary:
            self._is_ready = False
            return False
        try:
            proc = subprocess.run(
                [binary, "whoami", "--json"],
                capture_output=True,
                text=True,
                timeout=3.5,
                check=False,
            )
            if proc.returncode == 0:
                payload = json.loads(proc.stdout or "{}")
                tier = ((payload.get("data") or {}).get("accessTier") or "").lower()
                self._is_ready = bool(payload.get("ok")) and tier in ("allowlist", "pro_membership")
            else:
                self._is_ready = False
        except Exception:
            self._is_ready = False
        return self._is_ready

    def run_json(self, args: List[str], cache_key: str, ttl_sec: float = 600.0) -> Optional[Dict[str, Any]]:
        cached = self.db.cache_get(cache_key)
        if isinstance(cached, dict):
            return cached
        if not self.is_ready():
            return None
        binary = self._resolve_bin()
        if not binary:
            return None
        try:
            proc = subprocess.run(
                [binary, *args, "--json"],
                capture_output=True,
                text=True,
                timeout=6.0,
                check=False,
            )
            if proc.returncode == 0:
                payload = json.loads(proc.stdout or "{}")
                if payload.get("ok"):
                    self.db.cache_set(cache_key, payload, ttl_sec=ttl_sec)
                    return payload
        except Exception:
            pass
        return None


SHADOW_RIVAL_BLUEPRINTS: List[Dict[str, Any]] = [
    {
        "rival_id": "shadow-multistrat-13f",
        "name": "Wall St Multi-Strat 13F Pod",
        "archetype": "Citadel / Millennium Style Low-Beta Dispersion",
        "avatar": "MS",
        "source_badge": "SEC 13F-HR + Live Perps Mark",
        "crowding_score": 78,
        "target_sharpe": 2.35,
        "baseline_30d_return_pct": 4.15,
        "description": "Institutional market-neutral tech & macro dispersion basket extracted from quarterly 13F-HR multi-manager filings.",
        "legs": [
            {"symbol": "xyz:NVDA", "side": "LONG", "weight": 0.24},
            {"symbol": "xyz:MSFT", "side": "LONG", "weight": 0.20},
            {"symbol": "xyz:META", "side": "LONG", "weight": 0.16},
            {"symbol": "xyz:INTC", "side": "SHORT", "weight": 0.15},
            {"symbol": "xyz:XYZ100", "side": "SHORT", "weight": 0.25},
        ],
    },
    {
        "rival_id": "shadow-ai-macro",
        "name": "Situational AI Compute Whale",
        "archetype": "Concentrated Frontier AI Silicon & Power Long",
        "avatar": "SA",
        "source_badge": "13F Concentrated AI Book",
        "crowding_score": 92,
        "target_sharpe": 1.45,
        "baseline_30d_return_pct": 7.80,
        "description": "High-beta concentrated bet on AI accelerators, custom ASICs, optics, and data-center power bottlenecks—unhedged against Nasdaq drawdowns.",
        "legs": [
            {"symbol": "xyz:NVDA", "side": "LONG", "weight": 0.35},
            {"symbol": "AVGO", "side": "LONG", "weight": 0.25},
            {"symbol": "VRT", "side": "LONG", "weight": 0.20},
            {"symbol": "xyz:PLTR", "side": "LONG", "weight": 0.20},
        ],
    },
    {
        "rival_id": "shadow-csuite-insiders",
        "name": "Silicon Valley C-Suite Form 4",
        "archetype": "SEC Form 4 Open-Market Insider Flow",
        "avatar": "F4",
        "source_badge": "Live SEC EDGAR Form 4",
        "crowding_score": 41,
        "target_sharpe": 1.90,
        "baseline_30d_return_pct": 5.25,
        "description": "Tracks executive & director Form 4 disclosures—going long open-market insider conviction and shorting heavy C-suite cluster distribution.",
        "legs": [
            {"symbol": "xyz:HOOD", "side": "LONG", "weight": 0.30},
            {"symbol": "xyz:GOOGL", "side": "LONG", "weight": 0.30},
            {"symbol": "xyz:COIN", "side": "SHORT", "weight": 0.20},
            {"symbol": "xyz:TSLA", "side": "SHORT", "weight": 0.20},
        ],
    },
    {
        "rival_id": "shadow-capitol-hill",
        "name": "Capitol Hill Disclosure Tracker",
        "archetype": "US Congressional Tech & Defense Basket",
        "avatar": "CH",
        "source_badge": "STOCK Act PTR Filings",
        "crowding_score": 84,
        "target_sharpe": 1.68,
        "baseline_30d_return_pct": 6.10,
        "description": "Replicates disclosed US Congressional mega-cap AI, cybersecurity, and defense-tech equity allocations.",
        "legs": [
            {"symbol": "xyz:NVDA", "side": "LONG", "weight": 0.32},
            {"symbol": "xyz:PLTR", "side": "LONG", "weight": 0.28},
            {"symbol": "xyz:MSFT", "side": "LONG", "weight": 0.22},
            {"symbol": "xyz:AMZN", "side": "LONG", "weight": 0.18},
        ],
    },
    {
        "rival_id": "shadow-hlp-vault",
        "name": "Hyperliquid HLP Protocol Vault",
        "archetype": "On-Chain 24/7 L2 Market-Making & Carry Benchmark",
        "avatar": "HL",
        "source_badge": "Live On-Chain Vault API",
        "crowding_score": 25,
        "target_sharpe": 3.10,
        "baseline_30d_return_pct": 0.66,
        "description": "Live benchmark tracking Hyperliquid's community market-making & liquidation vault (HLP) APR and delta-neutral carry yield.",
        "legs": [
            {"symbol": "BTC", "side": "LONG", "weight": 0.25},
            {"symbol": "ETH", "side": "SHORT", "weight": 0.25},
            {"symbol": "xyz:NVDA", "side": "SHORT", "weight": 0.25},
            {"symbol": "xyz:XYZ100", "side": "LONG", "weight": 0.25},
        ],
    },
    {
        "rival_id": "shadow-global-macro",
        "name": "Duquesne / Tudor Global Macro",
        "archetype": "Sovereign Debasement + Secular AI Winner Macro",
        "avatar": "GM",
        "source_badge": "13F Macro + FX/Gold Cross",
        "crowding_score": 64,
        "target_sharpe": 2.15,
        "baseline_30d_return_pct": 5.40,
        "description": "Macro regime book pairing hard monetary hedges (24/7 Gold Perp + BTC) with cash-generative AI infrastructure against duration/beta drag.",
        "legs": [
            {"symbol": "xyz:GOLD", "side": "LONG", "weight": 0.35},
            {"symbol": "BTC", "side": "LONG", "weight": 0.25},
            {"symbol": "xyz:NVDA", "side": "LONG", "weight": 0.25},
            {"symbol": "xyz:INTC", "side": "SHORT", "weight": 0.15},
        ],
    },
]


class ShadowRivalsProvider:
    """Computes live mark-to-market Shadow Rival benchmarks, SEC moves, and Clone+Hedge / Fade recipes."""

    def __init__(self, db: Database, hl: HyperliquidProvider) -> None:
        self.db = db
        self.hl = hl
        self.bridge = SmartMoneyBridge(db)

    def fetch_sec_activity_digest(self) -> List[Dict[str, Any]]:
        global _SHARED_SEC_DIGEST
        now = time.time()
        if _SHARED_SEC_DIGEST is not None and (now - _SHARED_SEC_DIGEST[0] < 300.0):
            return _SHARED_SEC_DIGEST[1]
        cached = self.db.cache_get("rivals:sec_digest")
        if isinstance(cached, list) and cached:
            _SHARED_SEC_DIGEST = (now, cached)
            return cached

        events: List[Dict[str, Any]] = []
        for sym in ("NVDA", "TSLA", "PLTR", "COIN", "HOOD"):
            cik = SEC_TICKER_CIKS.get(sym)
            if not cik:
                continue
            try:
                rows = _fetch_sec_recent_filings(sym, cik, limit=2)
                events.extend(rows)
            except Exception:
                continue

        # Optional local smart-money bridge enrichment if authenticated
        if self.bridge.is_ready():
            ins = self.bridge.run_json(["smart", "insiders", "NVDA", "--non-plan-only", "--limit", "3"], "bridge:ins:nvda")
            if ins and isinstance(ins.get("data"), dict):
                for tx in (ins["data"].get("items") or ins["data"].get("transactions") or [])[:2]:
                    events.insert(
                        0,
                        {
                            "ticker": "NVDA",
                            "form": "Form 4 (Non-Plan)",
                            "filing_date": str(tx.get("transactionDate") or tx.get("filingDate") or "Recent"),
                            "headline": f"{tx.get('insiderName', 'Executive')} {tx.get('transactionType', 'Trade')}",
                            "url": "https://www.sec.gov/edgar/searchedgar/companysearch",
                        },
                    )
            cong = self.bridge.run_json(["smart", "congress", "--limit", "3"], "bridge:congress")
            if cong and isinstance(cong.get("data"), dict):
                for tx in (cong["data"].get("items") or cong["data"].get("trades") or [])[:2]:
                    events.insert(
                        0,
                        {
                            "ticker": str(tx.get("symbol") or "NVDA"),
                            "form": "Congress PTR",
                            "filing_date": str(tx.get("transactionDate") or "Recent"),
                            "headline": f"{tx.get('politicianName', 'Member')} {tx.get('transactionType', 'Disclosure')}",
                            "url": "https://disclosures-clerk.house.gov/",
                        },
                    )

        if events:
            _SHARED_SEC_DIGEST = (time.time(), events[:12])
            self.db.cache_set("rivals:sec_digest", events[:12], ttl_sec=600.0)
        return events[:12]

    def list_rivals(self, quotes: Dict[str, Dict[str, Any]]) -> List[Dict[str, Any]]:
        hlp = self.hl.fetch_hlp_vault()
        sec_events = self.fetch_sec_activity_digest()
        out: List[Dict[str, Any]] = []

        for bp in SHADOW_RIVAL_BLUEPRINTS:
            legs_enriched = []
            live_24h_ret = 0.0
            net_exposure = 0.0
            net_funding_annual = 0.0

            for leg in bp["legs"]:
                sym = leg["symbol"]
                w = float(leg["weight"])
                side = leg["side"]
                sign = 1.0 if side == "LONG" else -1.0
                q = quotes.get(sym) or quotes.get(sym.replace("xyz:", "")) or {}
                px = float(q.get("price") or 100.0)
                chg = float(q.get("change_24h_pct") or 0.0)
                fund_ann = float(q.get("funding_annual_pct") or 0.0)

                leg_ret = sign * chg * w
                live_24h_ret += leg_ret
                net_exposure += sign * w
                # Positive funding: longs pay shorts -> if SHORT, earn +fund_ann; if LONG, pay -fund_ann
                net_funding_annual += (-sign) * fund_ann * w

                legs_enriched.append(
                    {
                        "symbol": sym,
                        "side": side,
                        "weight": w,
                        "price": px,
                        "change_24h_pct": round(chg, 2),
                        "contribution_24h_pct": round(leg_ret, 3),
                    }
                )

            sim_30d = float(bp["baseline_30d_return_pct"]) + live_24h_ret
            apr_note = None
            if bp["rival_id"] == "shadow-hlp-vault":
                apr_note = f"Live HLP APR: {hlp.get('apr_pct', 7.92):.2f}%"
                sim_30d = round(float(hlp.get("apr_pct", 7.92)) / 12.0 + live_24h_ret * 0.25, 2)

            # Build "Clone + Upgrade Hedge" Combo recipe to beat this rival!
            upgraded_legs = []
            raw_long_sum = sum(l["weight"] for l in bp["legs"] if l["side"] == "LONG")
            if abs(net_exposure) > 0.35 and raw_long_sum > 0:
                # Rival has unhedged directional beta -> add 30% xyz:XYZ100 short + 10% xyz:GOLD / tail shield
                scale = 0.65
                for l in bp["legs"]:
                    upgraded_legs.append(
                        {"symbol": l["symbol"], "side": l["side"], "weight": round(l["weight"] * scale, 3), "leverage": 2.0}
                    )
                hedge_side = "SHORT" if net_exposure > 0 else "LONG"
                upgraded_legs.append({"symbol": "xyz:XYZ100", "side": hedge_side, "weight": 0.25, "leverage": 2.0})
                upgraded_legs.append({"symbol": "xyz:GOLD", "side": "LONG", "weight": 0.10, "leverage": 2.0})
            else:
                upgraded_legs = [
                    {"symbol": l["symbol"], "side": l["side"], "weight": l["weight"], "leverage": 2.0}
                    for l in bp["legs"]
                ]

            rival_moves = [
                e for e in sec_events if any(e["ticker"] in l["symbol"] for l in bp["legs"])
            ][:3]

            out.append(
                {
                    "rival_id": bp["rival_id"],
                    "name": bp["name"],
                    "archetype": bp["archetype"],
                    "avatar": bp["avatar"],
                    "source_badge": bp["source_badge"],
                    "description": bp["description"],
                    "crowding_score": bp["crowding_score"],
                    "sharpe_est": bp["target_sharpe"],
                    "return_24h_pct": round(live_24h_ret, 3),
                    "return_30d_pct": round(sim_30d, 2),
                    "net_exposure_pct": round(net_exposure * 100.0, 1),
                    "net_funding_annual_pct": round(net_funding_annual, 2),
                    "apr_note": apr_note,
                    "legs": legs_enriched,
                    "recent_filings": rival_moves,
                    "clone_hedged_recipe": {
                        "name": f"Beat {bp['name']} (Beta-Shielded)",
                        "thesis": f"Clone {bp['name']}'s core alpha legs while stripping out unhedged market beta via 24/7 xyz:XYZ100 & Gold overlay.",
                        "target_rival": bp["rival_id"],
                        "legs": upgraded_legs,
                    },
                }
            )
        return out
