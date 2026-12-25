"""CLI entrypoint for OpenHedge (`python3 -m openhedge` or `openhedge`)."""

from __future__ import annotations

import argparse
import json

from openhedge.config import SETTINGS
from openhedge.db import Database
from openhedge.exchange.engine import OpenHedgeExchange
from openhedge.mcp_server import run_mcp_stdio
from openhedge.pods.intent_engine import IntentInferenceEngine
from openhedge.pods.runner import PodArenaRunner
from openhedge.providers.market_hub import MarketHub
from openhedge.server import run_server


def main() -> None:
    parser = argparse.ArgumentParser(
        prog="openhedge",
        description="OpenHedge: The One-Person AI Multi-Pod Hedge Fund & Universal Combo Execution Exchange",
    )
    sub = parser.add_subparsers(dest="cmd")

    p_serve = sub.add_parser("serve", help="Start the OpenHedge Web Cockpit, OMS Engine & Agent API")
    p_serve.add_argument("--host", default=SETTINGS.host)
    p_serve.add_argument("--port", type=int, default=SETTINGS.port)
    p_serve.add_argument("--db", default=SETTINGS.db_path)

    sub.add_parser("status", help="Print live Master Fund, Pods, Shadow Rivals & Internal Dark-Pool Crossing summary")
    sub.add_parser("cycle", help="Run one autonomous multi-Pod combat, Internal Crossing & CIO reallocation cycle")

    p_intent = sub.add_parser("intent", help="Decode strategic intent & generate FOLLOW/FADE/EVOLVE Combos for a Rival or text")
    p_intent.add_argument("--rival", default="shadow-ai-macro", help="Shadow Rival ID")
    p_intent.add_argument("--text", default="", help="Custom portfolio text / CSV / JSON")

    sub.add_parser("mcp", help="Run the OpenHedge Model Context Protocol (MCP) server over stdio")

    args = parser.parse_args()
    cmd = args.cmd or "serve"

    if cmd == "serve":
        run_server(host=args.host, port=args.port, db_path=args.db)
    elif cmd == "mcp":
        run_mcp_stdio()
    elif cmd == "status":
        db = Database()
        market = MarketHub(db)
        ex = OpenHedgeExchange(db, market)
        PodArenaRunner(db, market, ex).seed_initial_arena_if_empty()
        snap = ex.compute_fund_snapshot()
        print(json.dumps({"fund": snap["fund"], "pods": [{k: p[k] for k in ("pod_id", "name", "equity_usd", "return_pct", "alpha_vs_rival_pct")} for p in snap["pods"]]}, indent=2))
    elif cmd == "cycle":
        db = Database()
        market = MarketHub(db)
        ex = OpenHedgeExchange(db, market)
        res = PodArenaRunner(db, market, ex).run_arena_cycle(reallocate=True)
        print(json.dumps(res, indent=2))
    elif cmd == "intent":
        db = Database()
        market = MarketHub(db)
        ie = IntentInferenceEngine(market)
        if args.text:
            parsed = ie.parse_custom_portfolio_payload(args.text, "CLI Custom Portfolio")
            out = ie.infer_intent(subject_name=parsed["name"], legs=parsed["legs"])
        else:
            rivals = market.rivals.list_rivals(market.refresh_quotes())
            target = next((r for r in rivals if r["rival_id"] == args.rival), rivals[0])
            out = ie.infer_intent(subject_name=target["name"], legs=target["legs"], archetype=target["archetype"], crowding_hint=target["crowding_score"])
        print(json.dumps(out, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
