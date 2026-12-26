"""High-concurrency HTTP API server, background OMS worker, and Web Cockpit host for OpenHedge."""

from __future__ import annotations

import json
import mimetypes
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, Optional

from openhedge.config import PRESET_COMBOS, SETTINGS
from openhedge.db import Database
from openhedge.exchange.engine import OpenHedgeExchange
from openhedge.magic_compiler import MagicComboCompiler
from openhedge.pods.intent_engine import IntentInferenceEngine
from openhedge.pods.llm import LLM_RUNTIME
from openhedge.pods.runner import PodArenaRunner
from openhedge.providers.market_hub import MarketHub
from openhedge.providers.smart_feeds import SmartMoneyHub
from openhedge.quant_optimizer import QuantPortfolioEngine, SOLO_FUND_MANDATES


def build_openapi_spec(base_url: str) -> Dict[str, Any]:
    """OpenAPI 3.1.0 schema so ChatGPT Custom GPTs, Dify, Coze, FastGPT, and LangChain connect in 1 click."""
    return {
        "openapi": "3.1.0",
        "info": {
            "title": "OpenHedge Multi-Pod Fund & Universal Combo API",
            "version": "0.1.0",
            "description": "Register external AI Agents as hedge fund Pods, compile natural-language hedged Combos, decode 13F/Whale intents, and execute multi-leg trades.",
        },
        "servers": [{"url": base_url}],
        "paths": {
            "/api/state": {"get": {"operationId": "getFundState", "summary": "Get Master Fund NAV, Pods Leaderboard, Shadow Rivals, and Open Combos"}},
            "/api/smart-tape": {"get": {"operationId": "getSmartMoneyTape", "summary": "Get live 13F Institutions, Non-Plan Form 4 Insiders, Capitol Hill Congress & Whale signals with Implied Value and Zero-Beta Hedged Recipes"}},
            "/api/providers": {"get": {"operationId": "getDataProviders", "summary": "Inspect connected Smart-Money & Market Data Providers (Cuebook #1, Unusual Whales, Quiver, Massive, Quartr, FMP + 13 Zero-Key Feeds)"}},
            "/api/mesh": {"get": {"operationId": "getFreeDataMesh", "summary": "Get 13-source zero-key live macro, perps, FX, event odds, and SEC filings"}},
            "/api/pods/register": {"post": {"operationId": "registerAgentPod", "summary": "Register an external AI Agent as a funded Pod"}},
            "/api/combos/magic": {"post": {"operationId": "compileMagicCombo", "summary": "Compile a 1-sentence human market idea into a Beta-Neutral / Tail-Hedged Universal Combo"}},
            "/api/combos/execute": {"post": {"operationId": "executeUniversalCombo", "summary": "Execute a multi-leg cross-venue Universal Combo with Internal Dark-Pool Crossing"}},
            "/api/intent/infer": {"post": {"operationId": "inferRivalIntent", "summary": "Infer behavioral intent of a Shadow Rival or custom CSV/JSON portfolio"}},
            "/api/webhooks/signal": {"post": {"operationId": "ingestTradingWebhook", "summary": "Ingest a TradingView / n8n / Zapier signal and auto-wrap with Beta-Neutral protection"}},
        },
    }


class OpenHedgeAppContext:
    """Shared application state across HTTP worker threads and background OMS daemon."""

    def __init__(self, db_path: Optional[str] = None) -> None:
        self.db = Database(db_path)
        self.market = MarketHub(self.db)
        self.smart_hub = SmartMoneyHub(self.db, self.market.hl)
        self.exchange = OpenHedgeExchange(self.db, self.market)
        self.intent_engine = IntentInferenceEngine(self.market)
        self.quant = QuantPortfolioEngine(self.db, self.market, self.exchange)
        self.magic = MagicComboCompiler(self.market, self.quant)
        self.runner = PodArenaRunner(self.db, self.market, self.exchange)
        self.web_dir = Path(__file__).resolve().parent / "web"
        self.skill_path = Path(__file__).resolve().parent.parent / "skills" / "openhedge" / "SKILL.md"
        self._stop_event = threading.Event()
        self._worker_thread: Optional[threading.Thread] = None

    def start_background_worker(self, seed_on_boot: bool = True, blocking_seed: bool = False) -> None:
        if seed_on_boot and blocking_seed:
            try:
                self.runner.seed_initial_arena_if_empty()
            except Exception:
                pass

        def _loop() -> None:
            if seed_on_boot and not blocking_seed:
                try:
                    self.runner.seed_initial_arena_if_empty()
                except Exception:
                    pass
            ticks = 0
            while not self._stop_event.wait(12.0):
                ticks += 1
                try:
                    self.exchange.evaluate_oms_and_mark_combos()
                    if ticks % 5 == 0:
                        self.exchange.accrue_funding_step(hours_elapsed=1.0 / 60.0)
                except Exception:
                    pass

        self._worker_thread = threading.Thread(target=_loop, daemon=True, name="openhedge-oms-worker")
        self._worker_thread.start()

    def stop(self) -> None:
        self._stop_event.set()
        self.db.close()


def make_handler(ctx: OpenHedgeAppContext, base_url_default: str):
    class Handler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, fmt: str, *args: Any) -> None:
            # Keep server stdout clean and high-performance
            return

        def _send_json(self, payload: Any, status: int = 200) -> None:
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Connection", "close")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.end_headers()
            self.wfile.write(body)
            self.close_connection = True

        def _send_text(self, text: str, content_type: str = "text/markdown; charset=utf-8", status: int = 200) -> None:
            body = text.encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Connection", "close")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(body)
            self.close_connection = True

        def _read_json_body(self) -> Dict[str, Any]:
            length = int(self.headers.get("Content-Length") or "0")
            if length <= 0:
                return {}
            raw = self.rfile.read(min(length, 5_000_000)).decode("utf-8", errors="replace")
            return json.loads(raw) if raw.strip() else {}

        def _resolve_pod(self, body: Dict[str, Any], default_pod: str = "pod-cio-manual") -> str:
            auth = self.headers.get("Authorization")
            tok_pod = ctx.exchange.resolve_pod_by_token(auth)
            if tok_pod:
                return tok_pod
            return str(body.get("pod_id") or default_pod)

        def do_OPTIONS(self) -> None:
            self.send_response(204)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.end_headers()

        def do_GET(self) -> None:
            parsed = urllib.parse.urlparse(self.path)
            path = parsed.path
            qs = urllib.parse.parse_qs(parsed.query)

            try:
                if path in ("/SKILL.md", "/skill/openhedge"):
                    host_hdr = self.headers.get("Host")
                    base = f"http://{host_hdr}" if host_hdr else base_url_default
                    tpl = ctx.skill_path.read_text(encoding="utf-8") if ctx.skill_path.exists() else "# OpenHedge SKILL"
                    self._send_text(tpl.replace("{{BASE_URL}}", base))
                    return

                if path == "/openapi.json":
                    host_hdr = self.headers.get("Host")
                    base = f"http://{host_hdr}" if host_hdr else base_url_default
                    self._send_json(build_openapi_spec(base))
                    return

                if path == "/api/health":
                    self._send_json({"ok": True, "service": "openhedge", "ts_ms": int(time.time() * 1000)})
                    return

                if path == "/api/state":
                    snap = ctx.exchange.compute_fund_snapshot()
                    snap["llm_config"] = LLM_RUNTIME.public_status()
                    snap["preset_combos"] = PRESET_COMBOS
                    snap["mandates"] = SOLO_FUND_MANDATES
                    self._send_json(snap)
                    return

                if path == "/api/markets":
                    self._send_json(ctx.market.featured_board())
                    return

                if path == "/api/mesh":
                    self._send_json(ctx.market.free_mesh_snapshot())
                    return

                if path == "/api/l2book":
                    sym = (qs.get("symbol") or ["xyz:NVDA"])[0]
                    resolved = ctx.market.resolve_symbol(sym)
                    self._send_json(ctx.market.hl.fetch_l2_book(resolved, depth=8))
                    return

                if path == "/api/chart":
                    rng = ((qs.get("range") or ["1D"])[0] or "1D").upper()
                    sym_param = (qs.get("symbol") or [""])[0].strip()
                    cfg_map = {
                        "1D": ("15m", 64, 900_000),
                        "1W": ("4h", 42, 14_400_000),
                        "1M": ("1d", 30, 86_400_000),
                        "3M": ("1d", 60, 86_400_000),
                        "1Y": ("1d", 90, 86_400_000),
                    }
                    iv, pts, step_ms = cfg_map.get(rng, ("1h", 48, 3_600_000))
                    now_t = int(time.time() * 1000)

                    if sym_param:
                        resolved = ctx.market.resolve_symbol(sym_param)
                        q = ctx.market.get_quote(resolved)
                        bars = (
                            ctx.market.hl.fetch_candles(resolved, interval=iv if iv != "15m" else "1h", limit=pts)
                            if q["venue"] in ("hl-perp", "hl-xyz")
                            else ctx.market.equities.fetch_candles(resolved, limit=pts)
                        )
                        series = [{"t": int(b["t"]), "v": round(float(b["c"]), 4)} for b in bars if float(b.get("c", 0)) > 0]
                        if len(series) < 4:
                            px = float(q["price"])
                            chg = float(q.get("change_24h_pct", 0.0)) / 100.0
                            start_px = px / (1.0 + chg) if abs(1.0 + chg) > 0.1 else px
                            series = [
                                {"t": now_t - (24 - i) * 3_600_000, "v": round(start_px + (px - start_px) * (i / 24.0), 4)}
                                for i in range(25)
                            ]
                        self._send_json({"ok": True, "symbol": resolved, "range": rng, "series": series})
                        return

                    # Master Portfolio NAV curve anchored to current live fund_nav_usd
                    snap = ctx.exchange.compute_fund_snapshot()
                    cur_nav = float(snap["fund"]["fund_nav_usd"])
                    all_pos = [pos for pod in snap["pods"] for pos in pod.get("positions", [])]
                    if not all_pos:
                        series = [{"t": now_t - (pts - 1 - i) * step_ms, "v": round(cur_nav, 2)} for i in range(pts)]
                        self._send_json({"ok": True, "range": rng, "series": series})
                        return

                    # Reconstruct recent portfolio fluctuations from top active legs' real candles
                    top_pos = sorted(all_pos, key=lambda x: float(x["notional_usd"]), reverse=True)[:4]
                    leg_curves = []
                    for pos in top_pos:
                        s = pos["symbol"]
                        q = ctx.market.get_quote(s)
                        bars = (
                            ctx.market.hl.fetch_candles(s, interval="1h" if rng == "1D" else "1d", limit=pts)
                            if q["venue"] in ("hl-perp", "hl-xyz")
                            else ctx.market.equities.fetch_candles(s, limit=pts)
                        )
                        closes = [float(b["c"]) for b in bars if float(b.get("c", 0)) > 0]
                        if len(closes) >= 5:
                            sgn = 1.0 if pos["side"] == "LONG" else -1.0
                            leg_curves.append((sgn * float(pos["notional_usd"]), closes, [int(b["t"]) for b in bars if float(b.get("c", 0)) > 0]))

                    if not leg_curves:
                        base_nav = float(snap["fund"]["master_capital"])
                        series = [
                            {"t": now_t - (24 - i) * step_ms, "v": round(base_nav + (cur_nav - base_nav) * (i / 24.0), 2)}
                            for i in range(25)
                        ]
                    else:
                        min_l = min(len(c[1]) for c in leg_curves)
                        ts_ref = leg_curves[0][2][-min_l:]
                        raw_deltas = []
                        for i in range(min_l):
                            d_usd = 0.0
                            for signed_notional, closes, _ in leg_curves:
                                sub = closes[-min_l:]
                                last_px = sub[-1]
                                d_usd += signed_notional * ((sub[i] - last_px) / last_px) if last_px > 0 else 0.0
                            raw_deltas.append(d_usd)
                        series = [{"t": ts_ref[i], "v": round(cur_nav + raw_deltas[i], 2)} for i in range(min_l)]
                        series[-1]["v"] = round(cur_nav, 2)

                    self._send_json({"ok": True, "range": rng, "series": series})
                    return

                if path == "/api/rivals":
                    quotes = ctx.market.refresh_quotes()
                    self._send_json({"rivals": ctx.market.rivals.list_rivals(quotes)})
                    return

                if path == "/api/smart-tape":
                    quotes = ctx.market.refresh_quotes()
                    self._send_json(ctx.smart_hub.get_smart_money_tape(quotes))
                    return

                if path == "/api/providers":
                    self._send_json(ctx.smart_hub.providers_status())
                    return

                if path == "/api/llm/config":
                    self._send_json(LLM_RUNTIME.public_status())
                    return

                # Serve static compiled React SPA from openhedge/web
                rel = path.lstrip("/") or "index.html"
                candidate = (ctx.web_dir / rel).resolve()
                if str(candidate).startswith(str(ctx.web_dir.resolve())) and candidate.is_file():
                    target = candidate
                else:
                    target = ctx.web_dir / "index.html"

                if not target.is_file():
                    self._send_text("OpenHedge UI bundle not found.", "text/plain; charset=utf-8", 404)
                    return

                ctype, _ = mimetypes.guess_type(str(target))
                data = target.read_bytes()
                self.send_response(200)
                self.send_header("Content-Type", ctype or "application/octet-stream")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, status=500)

        def do_POST(self) -> None:
            parsed = urllib.parse.urlparse(self.path)
            path = parsed.path
            try:
                body = self._read_json_body()

                if path == "/api/pods/register":
                    res = ctx.exchange.register_external_pod(
                        name=str(body.get("name") or "ExternalAgentPod"),
                        strategy_style=str(body.get("strategy_style") or "External AI Agent Pod"),
                        target_rival_id=str(body.get("target_rival_id") or "shadow-multistrat-13f"),
                        requested_capital=float(body.get("requested_capital") or 100_000.0),
                        description=str(body.get("description") or ""),
                    )
                    self._send_json({"ok": True, **res})
                    return

                if path == "/api/pods/follow":
                    follower = self._resolve_pod(body)
                    res = ctx.exchange.follow_pod(
                        follower_pod_id=follower,
                        leader_pod_id=str(body["leader_pod_id"]),
                        scale_ratio=float(body.get("scale_ratio", 0.25)),
                        mode=str(body.get("mode", "COPY")),
                    )
                    self._send_json(res, status=200 if res.get("ok") else 400)
                    return

                if path == "/api/combos/magic":
                    prompt = str(body.get("prompt") or "AI compute upside with zero Nasdaq crash beta")
                    notional = float(body.get("notional_usd") or 50_000.0)
                    self._send_json(ctx.magic.compile_prompt(prompt, notional_usd=notional))
                    return

                if path == "/api/webhooks/signal":
                    # Universal Webhook for TradingView PineScript / n8n / Zapier / Coze / Dify!
                    pod_id = self._resolve_pod(body)
                    raw_sym = str(body.get("symbol") or body.get("ticker") or "xyz:NVDA")
                    sym = ctx.market.resolve_symbol(raw_sym)
                    act = str(body.get("action") or body.get("side") or "LONG").upper()
                    side = "SHORT" if act in ("SELL", "SHORT") else "LONG"
                    notional = float(body.get("notional_usd") or 25_000.0)
                    auto_hedge = bool(body.get("auto_hedge", True))
                    if auto_hedge:
                        hedge_side = "SHORT" if side == "LONG" else "LONG"
                        opt = ctx.quant.optimize_combo_weights(
                            [
                                {"symbol": sym, "side": side, "weight": 0.6, "leverage": 2.0},
                                {"symbol": "xyz:XYZ100", "side": hedge_side, "weight": 0.4, "leverage": 2.0},
                            ],
                            mode="beta_neutral",
                        )
                        legs = opt["legs"] if opt.get("ok") else [{"symbol": sym, "side": side, "weight": 1.0, "leverage": 2.0}]
                        res = ctx.exchange.execute_combo(
                            pod_id=pod_id,
                            name=f"Auto-Hedged Webhook · {sym}",
                            legs=legs,
                            notional_usd=notional,
                            thesis=str(body.get("note") or "Inbound TradingView/Automation Webhook auto-wrapped with Beta=0 shield"),
                        )
                    else:
                        res = ctx.exchange.execute_combo(
                            pod_id=pod_id,
                            name=f"Webhook Direct · {sym}",
                            legs=[{"symbol": sym, "side": side, "weight": 1.0, "leverage": 2.0}],
                            notional_usd=notional,
                            thesis=str(body.get("note") or "Inbound Webhook Signal"),
                        )
                    self._send_json(res, status=200 if res.get("ok") else 400)
                    return

                if path == "/api/combos/preview":
                    legs = body.get("legs") or []
                    interval = str(body.get("interval") or "1h")
                    self._send_json({"ok": True, **ctx.market.preview_combo_curve(legs, interval=interval)})
                    return

                if path == "/api/combos/optimize":
                    legs = body.get("legs") or []
                    mode = str(body.get("mode") or "beta_neutral")
                    self._send_json(ctx.quant.optimize_combo_weights(legs, mode=mode))
                    return

                if path == "/api/combos/backtest":
                    legs = body.get("legs") or []
                    notional = float(body.get("notional_usd") or 50_000.0)
                    self._send_json(ctx.quant.backtest_and_stress_test(legs, notional_usd=notional))
                    return

                if path == "/api/mandates/apply":
                    mid = str(body.get("mandate_id") or "all_weather_pod_shop")
                    self._send_json(ctx.quant.apply_fund_mandate(mid))
                    return

                if path == "/api/combos/execute":
                    pod_id = self._resolve_pod(body)
                    res = ctx.exchange.execute_combo(
                        pod_id=pod_id,
                        name=str(body.get("name") or "Custom Universal Combo"),
                        legs=list(body.get("legs") or []),
                        notional_usd=float(body.get("notional_usd") or 25_000.0),
                        thesis=str(body.get("thesis") or ""),
                        category=str(body.get("category") or "Everything-Combo"),
                        direction=str(body.get("direction") or "FOLLOW"),
                        target_rival_id=body.get("target_rival_id"),
                        take_profit_pct=float(body["take_profit_pct"]) if body.get("take_profit_pct") is not None else 10.0,
                        stop_loss_pct=float(body["stop_loss_pct"]) if body.get("stop_loss_pct") is not None else 4.5,
                        trailing_stop_pct=float(body["trailing_stop_pct"]) if body.get("trailing_stop_pct") else None,
                        combo_id=body.get("combo_id"),
                    )
                    self._send_json(res, status=200 if res.get("ok") else 400)
                    return

                if path == "/api/combos/close":
                    res = ctx.exchange.close_combo_instance(
                        instance_id=str(body["instance_id"]),
                        close_status="CLOSED_MANUAL",
                        reason=str(body.get("reason") or "Manual CIO unwind"),
                    )
                    self._send_json(res, status=200 if res.get("ok") else 400)
                    return

                if path == "/api/oms/arm":
                    pod_id = self._resolve_pod(body)
                    res = ctx.exchange.arm_oms_trigger(
                        pod_id=pod_id,
                        trigger_type=str(body.get("trigger_type") or "TWAP_SLICE"),
                        symbol=str(body["symbol"]),
                        side=str(body.get("side") or "LONG"),
                        notional_usd=float(body.get("notional_usd") or 10_000.0),
                        target_price=float(body["target_price"]) if body.get("target_price") else None,
                        slices=int(body.get("slices") or 4),
                        interval_sec=int(body.get("interval_sec") or 20),
                        leverage=float(body.get("leverage") or 2.0),
                        note=str(body.get("note") or ""),
                    )
                    self._send_json(res)
                    return

                if path == "/api/arena/cycle":
                    res = ctx.runner.run_arena_cycle(reallocate=bool(body.get("reallocate", True)))
                    self._send_json(res)
                    return

                if path == "/api/arena/reallocate":
                    res = ctx.exchange.run_cio_reallocation()
                    self._send_json(res)
                    return

                if path == "/api/intent/infer":
                    if body.get("raw_text"):
                        parsed_port = ctx.intent_engine.parse_custom_portfolio_payload(
                            raw_text=str(body["raw_text"]),
                            label=str(body.get("subject_name") or "Uploaded Trader / Fund"),
                        )
                        dossier = ctx.intent_engine.infer_intent(
                            subject_name=parsed_port["name"],
                            legs=parsed_port["legs"],
                            archetype="User-Uploaded Portfolio / Trade Log",
                        )
                        self._send_json({"ok": True, **dossier})
                        return

                    if body.get("legs"):
                        dossier = ctx.intent_engine.infer_intent(
                            subject_name=str(body.get("subject_name") or "Custom Book"),
                            legs=list(body["legs"]),
                            archetype=str(body.get("archetype") or "Custom Pod"),
                        )
                        self._send_json({"ok": True, **dossier})
                        return

                    quotes = ctx.market.refresh_quotes()
                    if body.get("pod_id") and not body.get("rival_id"):
                        snap = ctx.exchange.compute_fund_snapshot()
                        pod = next((p for p in snap["pods"] if p["pod_id"] == body["pod_id"]), None)
                        if not pod or not pod["positions"]:
                            self._send_json({"ok": False, "error": "Selected Pod currently has no open positions to decode"}, status=400)
                            return
                        tot_n = sum(float(x["notional_usd"]) for x in pod["positions"]) or 1.0
                        p_legs = [
                            {"symbol": x["symbol"], "side": x["side"], "weight": round(float(x["notional_usd"]) / tot_n, 4)}
                            for x in pod["positions"]
                        ]
                        dossier = ctx.intent_engine.infer_intent(
                            subject_name=pod["name"],
                            legs=p_legs,
                            archetype=pod["strategy_style"],
                        )
                        self._send_json({"ok": True, **dossier})
                        return

                    rid = str(body.get("rival_id") or "shadow-ai-macro")
                    rivals = ctx.market.rivals.list_rivals(quotes)
                    target = next((r for r in rivals if r["rival_id"] == rid), rivals[0])
                    notes = [f"{e['ticker']} {e['form']} ({e['filing_date']})" for e in target.get("recent_filings", [])]
                    dossier = ctx.intent_engine.infer_intent(
                        subject_name=target["name"],
                        legs=target["legs"],
                        archetype=target["archetype"],
                        recent_notes=notes,
                        crowding_hint=target["crowding_score"],
                    )
                    self._send_json({"ok": True, **dossier})
                    return

                if path == "/api/llm/config":
                    status = LLM_RUNTIME.update(
                        provider=body.get("provider"),
                        api_key=body.get("api_key"),
                        base_url=body.get("base_url"),
                        model=body.get("model"),
                    )
                    self._send_json({"ok": True, **status})
                    return

                if path == "/api/providers/config":
                    status = ctx.smart_hub.configure_keys(body)
                    self._send_json(status)
                    return

                self._send_json({"ok": False, "error": f"Unknown endpoint: {path}"}, status=404)
            except ValueError as ve:
                self._send_json({"ok": False, "error": str(ve)}, status=400)
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, status=500)

    return Handler


def run_server(host: Optional[str] = None, port: Optional[int] = None, db_path: Optional[str] = None) -> None:
    bind_host = host or SETTINGS.host
    bind_port = int(port or SETTINGS.port)
    base_url = f"http://{bind_host}:{bind_port}"

    ctx = OpenHedgeAppContext(db_path=db_path)
    print(f"⚡ OpenHedge Multi-Pod Fund & Universal Combo Exchange starting on {base_url}")
    print("   Synchronizing 13-source live Free Data Mesh & seeding 5 autonomous Pods...")
    ctx.start_background_worker(seed_on_boot=True)

    server = ThreadingHTTPServer((bind_host, bind_port), make_handler(ctx, base_url))
    print(f"✅ Cockpit UI:       {base_url}")
    print(f"🤖 Agent Onboarding: {base_url}/SKILL.md")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down OpenHedge...")
    finally:
        ctx.stop()
        server.server_close()
