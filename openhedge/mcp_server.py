"""Stdio JSON-RPC 2.0 Model Context Protocol (MCP) server for OpenHedge (<50ms instant handshake)."""

from __future__ import annotations

import json
import sys
from typing import Any, Dict, Optional

from openhedge.db import Database
from openhedge.exchange.engine import OpenHedgeExchange
from openhedge.magic_compiler import MagicComboCompiler
from openhedge.pods.intent_engine import IntentInferenceEngine
from openhedge.pods.runner import PodArenaRunner
from openhedge.providers.market_hub import MarketHub
from openhedge.quant_optimizer import QuantPortfolioEngine


MCP_TOOLS = [
    {
        "name": "compile_magic_combo",
        "description": "Turn any 1-sentence plain-language market idea or anxiety into an institutional Beta-Neutral / Tail-Hedged multi-leg Universal Combo with stress-test comparison.",
        "inputSchema": {
            "type": "object",
            "required": ["prompt"],
            "properties": {
                "prompt": {"type": "string", "description": "Plain-language market view (English or Chinese)"},
                "notional_usd": {"type": "number", "default": 50000},
            },
        },
    },
    {
        "name": "get_fund_snapshot",
        "description": "Get live Master Fund NAV, competing AI Pods leaderboard, Shadow Rival benchmarks, Internal Dark-Pool Crossing savings, and open Universal Combos.",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "get_free_data_mesh",
        "description": "Read OpenHedge's 13-source zero-key live data mesh (VIX, US10Y yield, USD/JPY FX, OKX-vs-Hyperliquid funding arb, DeFiLlama stablecoins, Kalshi, Polymarket, Fear & Greed, SEC filings, News).",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "infer_intent",
        "description": "Infer strategic intent, crowding vulnerability, and synthesize FOLLOW / FADE / EVOLVE Combos for a Shadow Rival ID or custom CSV/JSON/text portfolio.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "rival_id": {"type": "string"},
                "subject_name": {"type": "string"},
                "raw_text": {"type": "string"},
            },
        },
    },
    {
        "name": "execute_combo",
        "description": "Execute an atomic multi-leg Universal Combo across 24/7 Equity Perps (xyz:*), Crypto Perps, US Equities, and Polymarket with Bracket TP/SL.",
        "inputSchema": {
            "type": "object",
            "required": ["name", "notional_usd", "legs"],
            "properties": {
                "pod_id": {"type": "string", "default": "pod-cio-manual"},
                "name": {"type": "string"},
                "thesis": {"type": "string"},
                "direction": {"type": "string", "enum": ["FOLLOW", "FADE"], "default": "FOLLOW"},
                "notional_usd": {"type": "number"},
                "take_profit_pct": {"type": "number", "default": 10.0},
                "stop_loss_pct": {"type": "number", "default": 4.5},
                "legs": {"type": "array", "items": {"type": "object"}},
            },
        },
    },
    {
        "name": "run_pod_arena_cycle",
        "description": "Trigger an autonomous combat & Internal Dark-Pool Crossing cycle across all active Pods plus CIO Darwinian capital reallocation.",
        "inputSchema": {"type": "object", "properties": {}},
    },
]


def run_mcp_stdio() -> None:
    # Lazy runtime initialization so MCP `initialize` & `tools/list` return in < 10ms!
    runtime: Optional[Dict[str, Any]] = None

    def _get_rt() -> Dict[str, Any]:
        nonlocal runtime
        if runtime is None:
            db = Database()
            market = MarketHub(db)
            exchange = OpenHedgeExchange(db, market)
            quant = QuantPortfolioEngine(db, market, exchange)
            magic = MagicComboCompiler(market, quant)
            intent_engine = IntentInferenceEngine(market)
            runner = PodArenaRunner(db, market, exchange)
            runtime = {
                "db": db,
                "market": market,
                "exchange": exchange,
                "quant": quant,
                "magic": magic,
                "intent": intent_engine,
                "runner": runner,
            }
        return runtime

    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
        except Exception:
            continue

        msg_id = req.get("id")
        method = req.get("method", "")
        params = req.get("params") or {}

        if method == "initialize":
            resp = {
                "jsonrpc": "2.0",
                "id": msg_id,
                "result": {
                    "protocolVersion": "2024-11-05",
                    "capabilities": {"tools": {}},
                    "serverInfo": {"name": "openhedge-mcp", "version": "0.1.0"},
                },
            }
        elif method == "notifications/initialized":
            continue
        elif method == "tools/list":
            resp = {"jsonrpc": "2.0", "id": msg_id, "result": {"tools": MCP_TOOLS}}
        elif method == "tools/call":
            tname = params.get("name")
            args: Dict[str, Any] = params.get("arguments") or {}
            try:
                rt = _get_rt()
                if tname == "compile_magic_combo":
                    payload = rt["magic"].compile_prompt(str(args["prompt"]), float(args.get("notional_usd", 50000)))
                elif tname == "get_fund_snapshot":
                    payload = rt["exchange"].compute_fund_snapshot()
                elif tname == "get_free_data_mesh":
                    payload = rt["market"].free_mesh_snapshot()
                elif tname == "infer_intent":
                    if args.get("raw_text"):
                        parsed = rt["intent"].parse_custom_portfolio_payload(
                            str(args["raw_text"]), str(args.get("subject_name") or "Custom Trader")
                        )
                        payload = rt["intent"].infer_intent(subject_name=parsed["name"], legs=parsed["legs"])
                    else:
                        rid = str(args.get("rival_id") or "shadow-ai-macro")
                        rivals = rt["market"].rivals.list_rivals(rt["market"].refresh_quotes())
                        target = next((r for r in rivals if r["rival_id"] == rid), rivals[0])
                        payload = rt["intent"].infer_intent(
                            subject_name=target["name"],
                            legs=target["legs"],
                            archetype=target["archetype"],
                            crowding_hint=target["crowding_score"],
                        )
                elif tname == "execute_combo":
                    payload = rt["exchange"].execute_combo(
                        pod_id=str(args.get("pod_id") or "pod-cio-manual"),
                        name=str(args["name"]),
                        legs=list(args["legs"]),
                        notional_usd=float(args["notional_usd"]),
                        thesis=str(args.get("thesis") or ""),
                        direction=str(args.get("direction") or "FOLLOW"),
                        take_profit_pct=float(args.get("take_profit_pct", 10.0)),
                        stop_loss_pct=float(args.get("stop_loss_pct", 4.5)),
                    )
                elif tname == "run_pod_arena_cycle":
                    payload = rt["runner"].run_arena_cycle(reallocate=True)
                else:
                    raise ValueError(f"Unknown MCP tool: {tname}")

                resp = {
                    "jsonrpc": "2.0",
                    "id": msg_id,
                    "result": {"content": [{"type": "text", "text": json.dumps(payload, ensure_ascii=False)}]},
                }
            except Exception as exc:
                resp = {
                    "jsonrpc": "2.0",
                    "id": msg_id,
                    "result": {"isError": True, "content": [{"type": "text", "text": str(exc)}]},
                }
        else:
            resp = {
                "jsonrpc": "2.0",
                "id": msg_id,
                "error": {"code": -32601, "message": f"Method not found: {method}"},
            }

        sys.stdout.write(json.dumps(resp, ensure_ascii=False) + "\n")
        sys.stdout.flush()
    if runtime is not None:
        runtime["db"].close()
