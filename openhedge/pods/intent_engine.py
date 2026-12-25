"""Behavioral Intent Inference Engine: decodes what any Hedge Fund, Whale, Pod, or User-Uploaded CSV/JSON did and synthesizes FOLLOW / FADE / EVOLVE Combos."""

from __future__ import annotations

import csv
import io
import json
import re
from typing import Any, Dict, List, Optional

from openhedge.pods.llm import LLM_RUNTIME
from openhedge.providers.market_hub import MarketHub


class IntentInferenceEngine:
    """Infers hidden strategic intent, crowding vulnerability, and 3 executable Combo responses (`FOLLOW`, `FADE`, `EVOLVE`)."""

    def __init__(self, market: MarketHub) -> None:
        self.market = market

    def parse_custom_portfolio_payload(self, raw_text: str, label: str = "Custom Trader / Fund") -> Dict[str, Any]:
        """Parse user-uploaded CSV, JSON array/object, or free-text holdings/trades into normalized legs."""
        text = (raw_text or "").strip()
        legs: List[Dict[str, Any]] = []

        if not text:
            raise ValueError("Empty portfolio input")

        # 1. Try JSON first
        if text.startswith("{") or text.startswith("["):
            try:
                parsed = json.loads(text)
                rows = parsed.get("legs") or parsed.get("positions") or parsed.get("holdings") if isinstance(parsed, dict) else parsed
                if isinstance(parsed, dict) and parsed.get("name"):
                    label = str(parsed["name"])
                if isinstance(rows, list):
                    for r in rows:
                        if not isinstance(r, dict):
                            continue
                        sym = str(r.get("symbol") or r.get("ticker") or r.get("coin") or "").strip()
                        if not sym:
                            continue
                        side_raw = str(r.get("side") or r.get("action") or "LONG").upper()
                        w_raw = float(r.get("weight") or r.get("notional") or r.get("usd") or r.get("shares") or 1.0)
                        side = "SHORT" if (side_raw in ("SHORT", "SELL", "NO") or w_raw < 0) else "LONG"
                        legs.append({"symbol": self.market.resolve_symbol(sym), "side": side, "weight": abs(w_raw)})
            except Exception:
                pass

        # 2. Try CSV if not JSON
        if not legs and ("," in text or "\t" in text) and "\n" in text:
            try:
                dialect_delim = "\t" if "\t" in text.splitlines()[0] else ","
                reader = csv.DictReader(io.StringIO(text), delimiter=dialect_delim)
                for r in reader:
                    norm_r = {(k or "").strip().lower(): (v or "").strip() for k, v in r.items()}
                    sym = norm_r.get("symbol") or norm_r.get("ticker") or norm_r.get("asset") or norm_r.get("coin") or ""
                    if not sym:
                        continue
                    side_raw = (norm_r.get("side") or norm_r.get("action") or norm_r.get("type") or "LONG").upper()
                    val_str = norm_r.get("weight") or norm_r.get("notional") or norm_r.get("value") or norm_r.get("amount") or norm_r.get("qty") or "1"
                    val_num = float(re.sub(r"[^0-9.\-]", "", val_str) or "1")
                    side = "SHORT" if (side_raw in ("SHORT", "SELL", "S", "NO") or val_num < 0) else "LONG"
                    legs.append({"symbol": self.market.resolve_symbol(sym), "side": side, "weight": abs(val_num)})
            except Exception:
                pass

        # 3. Fallback free-text parser: e.g. "Long NVDA 40%, Long BTC 30%, Short ETH 30%" or "NVDA +50, TSLA -30"
        if not legs:
            pattern = re.compile(
                r"(?:(LONG|SHORT|BUY|SELL)\s+)?([A-Za-z]{2,5}:[A-Za-z0-9_\-]+|[A-Z]{2,6})(?:\s*[:=]?\s*([+\-]?\d+(?:\.\d+)?)\s*%?)?",
                re.IGNORECASE,
            )
            stop_words = {"LONG", "SHORT", "BUY", "SELL", "AND", "WITH", "THE", "FOR", "USD", "PERP", "SPOT"}
            for m in pattern.finditer(text):
                verb, sym_tok, num_tok = m.group(1), m.group(2), m.group(3)
                if sym_tok.upper() in stop_words:
                    continue
                resolved = self.market.resolve_symbol(sym_tok)
                val = float(num_tok) if num_tok else 25.0
                is_short = (verb and verb.upper() in ("SHORT", "SELL")) or val < 0
                legs.append({"symbol": resolved, "side": "SHORT" if is_short else "LONG", "weight": max(0.01, abs(val))})
                if len(legs) >= 8:
                    break

        if not legs:
            raise ValueError("Could not extract valid ticker/symbol positions from input. Provide JSON, CSV (symbol,side,weight), or ticker list like 'LONG xyz:NVDA 50%, SHORT xyz:INTC 50%'.")

        # Deduplicate & normalize weights to sum to 1.0
        agg: Dict[str, Dict[str, Any]] = {}
        for l in legs:
            k = f"{l['symbol']}:{l['side']}"
            if k not in agg:
                agg[k] = {"symbol": l["symbol"], "side": l["side"], "weight": 0.0}
            agg[k]["weight"] += float(l["weight"])
        dedup = list(agg.values())[:8]
        tot = sum(x["weight"] for x in dedup) or 1.0
        for x in dedup:
            x["weight"] = round(x["weight"] / tot, 4)

        return {"name": label, "legs": dedup}

    def infer_intent(
        self,
        *,
        subject_name: str,
        legs: List[Dict[str, Any]],
        archetype: str = "Institutional / Whale Book",
        recent_notes: Optional[List[str]] = None,
        crowding_hint: Optional[int] = None,
    ) -> Dict[str, Any]:
        """Decode behavioral intent, risk blind spots, and synthesize 3 actionable Combos: FOLLOW, FADE, EVOLVE."""
        quotes = self.market.refresh_quotes()
        mesh = self.market.free_mesh_snapshot()
        vix = float(((mesh.get("macro_regime") or {}).get("vix") or {}).get("value") or 18.0)
        us10y = float(((mesh.get("macro_regime") or {}).get("us10y_yield") or {}).get("value") or 4.25)
        fng = int((mesh.get("fear_greed") or {}).get("score") or 50)
        tail_poly = self.market.polymarket.resolve_tail_hedge_symbol()

        total_w = sum(abs(float(l.get("weight", 0.0))) for l in legs) or 1.0
        enriched_legs = []
        net_exposure = 0.0
        net_beta = 0.0
        net_funding_carry_ann = 0.0
        adverse_funding_legs = []
        strongest_alpha_legs = []

        for raw in legs:
            sym = self.market.resolve_symbol(str(raw["symbol"]))
            side = "SHORT" if str(raw.get("side", "LONG")).upper() in ("SHORT", "SELL", "NO") else "LONG"
            sign = 1.0 if side == "LONG" else -1.0
            w = abs(float(raw.get("weight", 0.0))) / total_w
            q = quotes.get(sym) or self.market.get_quote(sym)
            px = float(q.get("price", 100.0))
            chg = float(q.get("change_24h_pct", 0.0))
            fund_ann = float(q.get("funding_annual_pct", 0.0))
            beta = float(q.get("beta", 1.1))

            net_exposure += sign * w
            net_beta += sign * w * beta
            leg_carry = (-sign) * fund_ann * w
            net_funding_carry_ann += leg_carry

            # Adverse funding: paying > +12% APR as a long, or paying < -12% APR as a short
            if (sign > 0 and fund_ann > 12.0) or (sign < 0 and fund_ann < -12.0):
                adverse_funding_legs.append(sym)

            leg_info = {
                "symbol": sym,
                "venue": q.get("venue", "hl-xyz"),
                "side": side,
                "weight": round(w, 4),
                "price": px,
                "change_24h_pct": round(chg, 2),
                "funding_annual_pct": round(fund_ann, 2),
                "beta": round(beta, 2),
            }
            enriched_legs.append(leg_info)
            strongest_alpha_legs.append((sign * chg + leg_carry * 0.05, leg_info))

        strongest_alpha_legs.sort(key=lambda x: x[0], reverse=True)

        # Quantitative structural diagnosis
        if abs(net_exposure) <= 0.22:
            posture = "Market-Neutral Relative-Value Dispersion"
            core_intent = (
                f"{subject_name} is running a tightly beta-hedged dispersion book (net exposure {net_exposure*100:+.1f}%, "
                f"net beta {net_beta:+.2f}), isolating idiosyncratic spread winners while immunizing against broad index swings."
            )
        elif net_exposure > 0.55:
            posture = "Concentrated High-Beta Structural Long"
            core_intent = (
                f"{subject_name} is expressing aggressive directional upside conviction (net long {net_exposure*100:+.0f}%, "
                f"portfolio beta {net_beta:+.2f}x), betting on momentum continuation without index or macro tail protection."
            )
        elif net_exposure < -0.35:
            posture = "Defensive Macro / De-Risking Short Bias"
            core_intent = (
                f"{subject_name} is positioned for valuation compression or liquidity tightening (net exposure {net_exposure*100:+.0f}%, "
                f"net beta {net_beta:+.2f}x)."
            )
        else:
            posture = "Directional Tilt with Partial Factor Hedge"
            core_intent = (
                f"{subject_name} combines core sector conviction (net exposure {net_exposure*100:+.0f}%) with partial short offsets "
                f"(net beta {net_beta:+.2f}x, net funding carry {net_funding_carry_ann:+.2f}% APR)."
            )

        crowding = crowding_hint if crowding_hint is not None else min(95, int(45 + abs(net_beta) * 28))
        vuln_parts = []
        if abs(net_beta) > 0.45:
            vuln_parts.append(
                f"Unhedged {net_beta:+.2f}x Nasdaq/Macro beta exposes the book to VIX ({vix:.1f}) & US10Y ({us10y:.2f}%) rate shocks"
            )
        if adverse_funding_legs:
            vuln_parts.append(f"Bleeding adverse perpetual funding carry on {', '.join(adverse_funding_legs)}")
        if crowding >= 75:
            vuln_parts.append(f"High institutional crowding ({crowding}/100) creates sharp unwind/squeeze risk on macro reversals")
        if not vuln_parts:
            vuln_parts.append("Low directional beta, but vulnerable to sudden factor-correlation breakdown across dispersion legs")
        vulnerability = "; ".join(vuln_parts) + "."

        # Synthesize the 3 Actionable Playbook Combos (`FOLLOW`, `FADE`, `EVOLVE`)
        follow_legs = [
            {"symbol": l["symbol"], "side": l["side"], "weight": l["weight"], "leverage": 2.0}
            for l in enriched_legs
        ]

        fade_legs = [
            {"symbol": l["symbol"], "side": ("SHORT" if l["side"] == "LONG" else "LONG"), "weight": l["weight"], "leverage": 2.0}
            for l in enriched_legs
        ]

        # Playbook 3 (`EVOLVE / 出新的`): Keep top 2 alpha/carry legs, add beta-neutralizer `xyz:XYZ100`, plus `xyz:GOLD` or `Polymarket` tail shield!
        core_picks = [x[1] for x in strongest_alpha_legs[:2]] if len(strongest_alpha_legs) >= 2 else enriched_legs[:1]
        evolve_legs: List[Dict[str, Any]] = []
        core_beta_sum = 0.0
        for idx, pick in enumerate(core_picks):
            w_pick = 0.34 if idx == 0 else 0.24
            sgn = 1.0 if pick["side"] == "LONG" else -1.0
            core_beta_sum += sgn * w_pick * float(pick["beta"])
            evolve_legs.append({"symbol": pick["symbol"], "side": pick["side"], "weight": w_pick, "leverage": 2.0})

        used_w = sum(x["weight"] for x in evolve_legs)
        rem_w = round(max(0.20, 1.0 - used_w), 4)
        ndx_hedge_w = round(rem_w * 0.65, 4)
        tail_w = round(rem_w - ndx_hedge_w, 4)
        ndx_side = "SHORT" if core_beta_sum >= 0 else "LONG"
        evolve_legs.append({"symbol": "xyz:XYZ100", "side": ndx_side, "weight": ndx_hedge_w, "leverage": 2.0})
        tail_sym = tail_poly if fng <= 30 or vix >= 20.0 else "xyz:GOLD"
        evolve_legs.append({"symbol": tail_sym, "side": "LONG", "weight": tail_w, "leverage": 1.0 if tail_sym.startswith("POLY:") else 2.0})

        # Optional User LLM Enrichment (if user plugged in OpenAI / Anthropic / OpenRouter / DeepSeek / Ollama key!)
        llm_status = LLM_RUNTIME.public_status()
        llm_used = False
        regime_edge_note = (
            f"Macro context: VIX {vix:.1f}, US10Y {us10y:.2f}%, Crypto Fear & Greed {fng}/100. "
            f"Evolved Variant strips {abs(net_beta):.2f}x raw beta down to near-zero while welding {tail_sym} convex protection."
        )

        if llm_status["configured"]:
            prompt_payload = {
                "subject": subject_name,
                "archetype": archetype,
                "legs": enriched_legs,
                "net_exposure_pct": round(net_exposure * 100, 1),
                "net_beta": round(net_beta, 2),
                "net_funding_annual_pct": round(net_funding_carry_ann, 2),
                "macro": {"vix": vix, "us10y": us10y, "fear_greed": fng},
                "recent_notes": recent_notes or [],
            }
            raw_llm = LLM_RUNTIME.chat_completion(
                system_prompt=(
                    "You are a senior multi-strategy hedge fund CIO decoding a competitor fund's trading intent. "
                    "Respond ONLY with valid JSON containing keys: "
                    "{\"posture\": str, \"inferred_intent\": str, \"vulnerability\": str, \"variant_rationale\": str}. "
                    "Keep each field sharp, institutional, data-grounded, 1-2 sentences."
                ),
                user_prompt=json.dumps(prompt_payload, ensure_ascii=False),
                max_tokens=380,
                temperature=0.2,
            )
            if raw_llm:
                try:
                    cleaned = raw_llm.strip()
                    if "```" in cleaned:
                        cleaned = cleaned.split("```")[1]
                        if cleaned.startswith("json"):
                            cleaned = cleaned[4:]
                    j = json.loads(cleaned.strip())
                    posture = str(j.get("posture") or posture)
                    core_intent = str(j.get("inferred_intent") or core_intent)
                    vulnerability = str(j.get("vulnerability") or vulnerability)
                    regime_edge_note = str(j.get("variant_rationale") or regime_edge_note)
                    llm_used = True
                except Exception:
                    pass

        recommended = "EVOLVE" if abs(net_beta) > 0.35 else ("FADE" if crowding >= 85 else "FOLLOW")

        return {
            "subject_name": subject_name,
            "archetype": archetype,
            "engine_mode": f"LLM ({llm_status['model']})" if llm_used else "Quant Microstructure Decoder",
            "posture": posture,
            "confidence_pct": min(94, 72 + len(enriched_legs) * 4),
            "crowding_score": crowding,
            "metrics": {
                "net_exposure_pct": round(net_exposure * 100.0, 1),
                "net_beta": round(net_beta, 2),
                "net_funding_annual_pct": round(net_funding_carry_ann, 2),
                "vix": vix,
                "fear_greed": fng,
            },
            "inferred_intent": core_intent,
            "vulnerability": vulnerability,
            "regime_edge_note": regime_edge_note,
            "analyzed_legs": enriched_legs,
            "recommended_action": recommended,
            "playbooks": {
                "FOLLOW": {
                    "action": "FOLLOW",
                    "label": f"Clone {subject_name}",
                    "subtitle": "Replicate exact multi-leg weights & directional conviction",
                    "name": f"Clone · {subject_name}",
                    "thesis": f"Direct replication of {subject_name} ({posture}).",
                    "legs": follow_legs,
                    "take_profit_pct": 10.0,
                    "stop_loss_pct": 4.5,
                },
                "FADE": {
                    "action": "FADE",
                    "label": f"Fade / Counter-Hunt {subject_name}",
                    "subtitle": f"Invert crowded legs (Crowding {crowding}/100) to harvest unwind",
                    "name": f"Counter-Hunt · {subject_name}",
                    "thesis": f"Adversarial fade against {subject_name}'s vulnerability: {vulnerability}",
                    "legs": fade_legs,
                    "take_profit_pct": 9.5,
                    "stop_loss_pct": 4.0,
                },
                "EVOLVE": {
                    "action": "EVOLVE",
                    "label": "Synthesize Variant Combo (Alpha + Tail Shield)",
                    "subtitle": "Keep top alpha legs, neutralize market beta via xyz:XYZ100 & weld tail hedge",
                    "name": f"Variant Upgrade · Beat {subject_name}",
                    "thesis": regime_edge_note,
                    "legs": evolve_legs,
                    "take_profit_pct": 12.0,
                    "stop_loss_pct": 4.0,
                },
            },
        }
