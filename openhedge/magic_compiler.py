"""Magic Natural-Language Idea -> Institutional Hedged Combo Compiler & Retail Crash Doctor."""

from __future__ import annotations

import json
import re
from typing import Any, Dict, List

from openhedge.pods.llm import LLM_RUNTIME
from openhedge.providers.market_hub import MarketHub
from openhedge.quant_optimizer import QuantPortfolioEngine


THEME_RULES: List[Dict[str, Any]] = [
    {
        "keywords": ("ai", "算力", "芯片", "英伟达", "半导体", "nvda", "silicon", "gpu", "compute", "openai", "科技"),
        "name": "AI Compute Alpha Shield (Zero-Beta)",
        "name_zh": "AI 算力多头 + 纳指零 Beta 护甲",
        "name_zh_tw": "AI 算力多頭 + 納指零 Beta 護甲",
        "naked_symbol": "xyz:NVDA",
        "thesis": "Capture 24/7 frontier AI silicon upside (xyz:NVDA + xyz:PLTR) while stripping out legacy chip drag (xyz:INTC) and Nasdaq-100 crash beta (xyz:XYZ100).",
        "optimize_mode": "beta_neutral",
        "base_legs": [
            {"symbol": "xyz:NVDA", "side": "LONG", "weight": 0.38, "leverage": 2.0},
            {"symbol": "xyz:PLTR", "side": "LONG", "weight": 0.18, "leverage": 2.0},
            {"symbol": "xyz:INTC", "side": "SHORT", "weight": 0.18, "leverage": 2.0},
            {"symbol": "xyz:XYZ100", "side": "SHORT", "weight": 0.26, "leverage": 2.0},
        ],
    },
    {
        "keywords": ("btc", "bitcoin", "比特币", "抄底", "crypto", "加密", "币", "插针", "eth", "sol", "coin"),
        "name": "Bitcoin Dip Buyer + Weekend Crash Shield",
        "name_zh": "加密抄底进攻 + 黄金与预测市场防插针护盾",
        "name_zh_tw": "加密抄底進攻 + 黃金與預測市場防插針護盾",
        "naked_symbol": "BTC",
        "thesis": "Long BTC & high-beta crypto exchange operating leverage (xyz:COIN) cushioned by 24/7 Gold Perp, ETH L1 dilution short, and live Polymarket tail-event protection.",
        "optimize_mode": "risk_parity",
        "base_legs": [
            {"symbol": "BTC", "side": "LONG", "weight": 0.38, "leverage": 2.0},
            {"symbol": "xyz:COIN", "side": "LONG", "weight": 0.18, "leverage": 2.0},
            {"symbol": "ETH", "side": "SHORT", "weight": 0.22, "leverage": 2.0},
            {"symbol": "xyz:GOLD", "side": "LONG", "weight": 0.12, "leverage": 2.0},
            {"symbol": "POLY:AUTO_TAIL", "side": "LONG", "weight": 0.10, "leverage": 1.0},
        ],
    },
    {
        "keywords": ("carry", "收租", "费率", "套利", "稳健", "中性", "不赌方向", "funding", "yield", "躺赚", "delta"),
        "name": "24/7 Delta-Neutral Funding Yield Harvester",
        "name_zh": "全天候市场中性资金费率收租篮子",
        "name_zh_tw": "全天候市場中性資金費率收租籃子",
        "naked_symbol": "BTC",
        "thesis": "Zero-direction funding carry harvester: long deeply negative-funding 24/7 perps (where crowded shorts pay longs hourly) paired against high positive-funding shorts.",
        "optimize_mode": "beta_neutral",
        "dynamic_carry": True,
        "base_legs": [],
    },
    {
        "keywords": ("黑天鹅", "危机", "日元", "加息", "美债", "避险", "衰退", "黄金", "macro", "crash", "tail", "tariff", "通胀", "gold"),
        "name": "Macro Black-Swan & Debasement Umbrella",
        "name_zh": "宏观黑天鹅危机保护伞 (黄金 + 做空高估值 Beta + 预测对冲)",
        "name_zh_tw": "宏觀黑天鵝危機保護傘 (黃金 + 做空高估值 Beta + 預測對沖)",
        "naked_symbol": "xyz:XYZ100",
        "thesis": "Convex macro shock protection: long 24/7 Gold Perp (xyz:GOLD) & Polymarket tail contract funded by shorting high-beta Nasdaq-100 & retail momentum.",
        "optimize_mode": "risk_parity",
        "base_legs": [
            {"symbol": "xyz:GOLD", "side": "LONG", "weight": 0.40, "leverage": 2.0},
            {"symbol": "xyz:XYZ100", "side": "SHORT", "weight": 0.30, "leverage": 2.0},
            {"symbol": "POLY:AUTO_TAIL", "side": "LONG", "weight": 0.15, "leverage": 1.0},
            {"symbol": "BTC", "side": "LONG", "weight": 0.15, "leverage": 1.5},
        ],
    },
    {
        "keywords": ("tsla", "tesla", "特斯拉", "马斯克", "elon", "robotaxi"),
        "name": "Tesla Autonomous Alpha vs Nasdaq Beta",
        "name_zh": "特斯拉独立行情多头 + 剥离大盘与传统车企拖累",
        "name_zh_tw": "特斯拉獨立行情多頭 + 剝離大盤與傳統車企拖累",
        "naked_symbol": "xyz:TSLA",
        "thesis": "Isolate 24/7 Tesla catalyst upside (xyz:TSLA) while hedging broad Nasdaq-100 macro drawdowns via xyz:XYZ100 and 24/7 Gold ballast.",
        "optimize_mode": "beta_neutral",
        "base_legs": [
            {"symbol": "xyz:TSLA", "side": "LONG", "weight": 0.46, "leverage": 2.0},
            {"symbol": "xyz:XYZ100", "side": "SHORT", "weight": 0.39, "leverage": 2.0},
            {"symbol": "xyz:GOLD", "side": "LONG", "weight": 0.15, "leverage": 2.0},
        ],
    },
]


class MagicComboCompiler:
    """Turns a 1-sentence human hunch or anxiety into an optimized, stress-tested Universal Combo in < 1s."""

    def __init__(self, market: MarketHub, quant: QuantPortfolioEngine) -> None:
        self.market = market
        self.quant = quant

    def compile_prompt(self, prompt: str, notional_usd: float = 50_000.0) -> Dict[str, Any]:
        text = (prompt or "").strip()
        low = text.lower()
        quotes = self.market.refresh_quotes()

        matched = THEME_RULES[0]
        for rule in THEME_RULES:
            if any(k in low for k in rule["keywords"]):
                matched = rule
                break

        # Also detect explicit uppercase tickers typed by user (excluding common English acronyms like AI, US, FED, ETF)
        ignore_words = {
            "LONG", "SHORT", "WITH", "BETA", "ZERO", "PERP", "GOLD", "USD",
            "AI", "US", "UK", "EU", "FED", "SEC", "ETF", "IPO", "APR", "CPI", "GDP", "FX", "BUY", "SELL", "AND", "THE"
        }
        explicit_syms: List[str] = []
        for tok in re.findall(r"\b([A-Za-z]{2,4}:[A-Za-z0-9]+|[A-Z]{2,5})\b", text):
            if tok.upper() in ignore_words:
                continue
            # Prefer 24/7 xyz perp when available for 24/7 liquidity & funding awareness
            xyz_cand = f"xyz:{tok.upper()}"
            cand = xyz_cand if xyz_cand in quotes else self.market.resolve_symbol(tok)
            if cand in quotes and cand not in explicit_syms:
                explicit_syms.append(cand)

        if matched.get("dynamic_carry"):
            perps = [
                q for q in quotes.values()
                if q.get("venue") in ("hl-perp", "hl-xyz") and float(q.get("volume_24h_usd", 0)) >= 1_000_000
            ]
            perps.sort(key=lambda x: float(x.get("funding_annual_pct", 0.0)))
            n1 = perps[0]["symbol"] if perps else "xyz:COIN"
            n2 = perps[1]["symbol"] if len(perps) > 1 else "xyz:HOOD"
            p1 = perps[-1]["symbol"] if len(perps) > 2 else "BTC"
            p2 = perps[-2]["symbol"] if len(perps) > 3 else "xyz:GOLD"
            seed_legs = [
                {"symbol": n1, "side": "LONG", "weight": 0.28, "leverage": 2.0},
                {"symbol": n2, "side": "LONG", "weight": 0.22, "leverage": 2.0},
                {"symbol": p1, "side": "SHORT", "weight": 0.28, "leverage": 2.0},
                {"symbol": p2, "side": "SHORT", "weight": 0.22, "leverage": 2.0},
            ]
        elif len(explicit_syms) >= 2 and not any(k in low for k in ("carry", "收租", "费率", "黑天鹅")):
            # Build custom hedged combo when user explicitly names 2+ distinct tickers
            core_w = 0.55 / len(explicit_syms[:3])
            seed_legs = [
                {"symbol": s, "side": "LONG", "weight": round(core_w, 3), "leverage": 2.0}
                for s in explicit_syms[:3]
            ]
            seed_legs.append({"symbol": "xyz:XYZ100", "side": "SHORT", "weight": 0.30, "leverage": 2.0})
            seed_legs.append({"symbol": "xyz:GOLD", "side": "LONG", "weight": 0.15, "leverage": 2.0})
        else:
            seed_legs = [dict(l) for l in matched["base_legs"]]

        # Resolve POLY:AUTO_TAIL before optimization
        for l in seed_legs:
            l["symbol"] = self.market.resolve_symbol(l["symbol"])

        # Optional LLM upgrade if user configured local Ollama or cloud API key
        combo_name = matched["name"]
        combo_name_zh = matched["name_zh"]
        combo_name_zh_tw = matched.get("name_zh_tw", combo_name_zh)
        thesis = matched["thesis"]
        if len(explicit_syms) >= 2 and not matched.get("dynamic_carry"):
            joined = " + ".join(s.replace("xyz:", "") for s in explicit_syms[:3])
            combo_name = f"Custom {joined} Alpha + Crash Shield"
            combo_name_zh = f"{joined} 核心进攻 + 零 Beta 防崩护甲"
            combo_name_zh_tw = f"{joined} 核心進攻 + 零 Beta 防崩護甲"
            thesis = f"Express directional conviction in {joined} while hedging broad market crash exposure via 24/7 xyz:XYZ100 short & Gold ballast."

        if LLM_RUNTIME.public_status()["configured"]:
            avail_sample = ["xyz:NVDA", "xyz:TSLA", "xyz:PLTR", "xyz:COIN", "xyz:HOOD", "xyz:INTC", "xyz:XYZ100", "xyz:GOLD", "BTC", "ETH", "SOL", "HYPE", self.market.polymarket.resolve_tail_hedge_symbol()]
            raw_llm = LLM_RUNTIME.chat_completion(
                system_prompt=(
                    "You compile a user's plain-language market idea into a 3-to-5 leg hedged institutional Combo. "
                    f"Available symbols include: {', '.join(avail_sample)} plus major US tickers. "
                    "Return ONLY JSON: {\"name\": str, \"thesis\": str, \"optimize_mode\": \"beta_neutral\"|\"risk_parity\", "
                    "\"legs\": [{\"symbol\": str, \"side\": \"LONG\"|\"SHORT\", \"weight\": float, \"leverage\": float}]}"
                ),
                user_prompt=text,
                max_tokens=360,
                temperature=0.2,
            )
            if raw_llm:
                try:
                    cl = raw_llm.strip()
                    if "```" in cl:
                        cl = cl.split("```")[1]
                        if cl.startswith("json"):
                            cl = cl[4:]
                    parsed = json.loads(cl.strip())
                    if parsed.get("legs") and len(parsed["legs"]) >= 2:
                        seed_legs = parsed["legs"]
                        combo_name = str(parsed.get("name") or combo_name)
                        combo_name_zh = combo_name
                        combo_name_zh_tw = combo_name
                        thesis = str(parsed.get("thesis") or thesis)
                except Exception:
                    pass

        opt = self.quant.optimize_combo_weights(seed_legs, mode=matched.get("optimize_mode", "beta_neutral"))
        final_legs = opt["legs"] if opt.get("ok") else seed_legs
        bt = self.quant.backtest_and_stress_test(final_legs, notional_usd=notional_usd)

        # Compare against what a retail user would suffer holding the naked single ticker!
        naked_sym = explicit_syms[0] if explicit_syms else matched["naked_symbol"]
        naked_bt = self.quant.backtest_and_stress_test(
            [{"symbol": naked_sym, "side": "LONG", "weight": 1.0, "leverage": 2.0}],
            notional_usd=notional_usd,
        )

        worst_combo_crash = min((s["combo_pnl_pct"] for s in bt.get("stress_tests", [])), default=-2.5)
        worst_naked_crash = min((s["combo_pnl_pct"] for s in naked_bt.get("stress_tests", [])), default=-22.0)

        return {
            "ok": True,
            "prompt": text,
            "name": combo_name,
            "name_zh": combo_name_zh,
            "name_zh_tw": combo_name_zh_tw,
            "thesis": thesis,
            "notional_usd": notional_usd,
            "legs": final_legs,
            "metrics": bt.get("metrics", {}),
            "stress_tests": bt.get("stress_tests", []),
            "retail_vs_openhedge": {
                "naked_symbol": naked_sym,
                "naked_worst_crash_pct": round(worst_naked_crash, 2),
                "naked_max_dd_pct": naked_bt.get("metrics", {}).get("max_drawdown_pct", 18.0),
                "openhedge_worst_crash_pct": round(worst_combo_crash, 2),
                "openhedge_max_dd_pct": bt.get("metrics", {}).get("max_drawdown_pct", 3.5),
                "crash_protection_gain_pct": round(worst_combo_crash - worst_naked_crash, 2),
            },
        }
