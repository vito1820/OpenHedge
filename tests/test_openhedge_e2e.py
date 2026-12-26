"""Comprehensive end-to-end verification suite for OpenHedge."""

from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

from openhedge.db import Database
from openhedge.exchange.engine import OpenHedgeExchange
from openhedge.pods.intent_engine import IntentInferenceEngine
from openhedge.pods.runner import PodArenaRunner
from openhedge.providers.market_hub import MarketHub
from openhedge.quant_optimizer import QuantPortfolioEngine
from openhedge.server import OpenHedgeAppContext, make_handler


class TestOpenHedgeCore(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.db_path = str(Path(self.tmp.name) / "test_openhedge.db")
        self.db = Database(self.db_path)
        self.market = MarketHub(self.db)
        self.exchange = OpenHedgeExchange(self.db, self.market)
        self.intent = IntentInferenceEngine(self.market)
        self.quant = QuantPortfolioEngine(self.db, self.market, self.exchange)
        self.runner = PodArenaRunner(self.db, self.market, self.exchange)

    def tearDown(self) -> None:
        self.db.close()
        self.tmp.cleanup()

    def test_01_internal_dark_pool_crossing_zero_slippage(self) -> None:
        """Opposing buy & sell orders across sibling Pods must cross internally at 0 bps spread & save fees."""
        batch = [
            {
                "pod_id": "pod-silicon-dispersion",
                "symbol": "xyz:NVDA",
                "side": "LONG",
                "notional_usd": 20_000.0,
                "leverage": 2.0,
                "is_close": False,
                "rationale": "Pod A Long NVDA",
            },
            {
                "pod_id": "pod-whale-hunter",
                "symbol": "xyz:NVDA",
                "side": "SHORT",
                "notional_usd": 15_000.0,
                "leverage": 2.0,
                "is_close": False,
                "rationale": "Pod B Short NVDA",
            },
        ]
        fills = self.exchange.execute_order_batch(batch)
        self.assertEqual(len(fills), 2)
        self.assertTrue(all(f["ok"] for f in fills))
        # Exact $15,000 must cross internally on both sides; Pod B's entire $15k order pays $0 fee & 0.0 bps slip!
        self.assertAlmostEqual(fills[0]["crossed_internally_usd"], 15_000.0, places=1)
        self.assertAlmostEqual(fills[1]["crossed_internally_usd"], 15_000.0, places=1)
        self.assertEqual(fills[1]["fee_usd"], 0.0)
        self.assertEqual(fills[1]["slippage_bps"], 0.0)

        snap = self.exchange.compute_fund_snapshot()
        self.assertGreaterEqual(snap["fund"]["total_internal_crossed_usd"], 15_000.0)
        self.assertGreater(snap["fund"]["total_dark_pool_savings_usd"], 0.0)

    def test_02_universal_combo_follow_fade_and_copytrade(self) -> None:
        """Multi-leg Universal Combos must execute atomically, propagate to Copy/Fade subscribers, and unwind cleanly."""
        ext = self.exchange.register_external_pod("FollowerPod", requested_capital=100_000.0)
        self.exchange.follow_pod(ext["pod_id"], "pod-cio-manual", scale_ratio=0.3, mode="FADE")

        res = self.exchange.execute_combo(
            pod_id="pod-cio-manual",
            name="Test Everything-Hedge Combo",
            notional_usd=20_000.0,
            thesis="Unit test multi-venue combo",
            legs=[
                {"symbol": "xyz:NVDA", "side": "LONG", "weight": 0.4, "leverage": 2.0},
                {"symbol": "xyz:XYZ100", "side": "SHORT", "weight": 0.35, "leverage": 2.0},
                {"symbol": "xyz:GOLD", "side": "LONG", "weight": 0.25, "leverage": 2.0},
            ],
        )
        self.assertTrue(res["ok"])
        self.assertIn(ext["pod_id"], res["mirrored_pods"])

        closed = self.exchange.close_combo_instance(res["instance_id"])
        self.assertTrue(closed["ok"])
        self.assertEqual(closed["status"], "CLOSED_MANUAL")

    def test_03_intent_inference_and_custom_csv_json_parsing(self) -> None:
        """Intent engine must parse CSV/JSON/free-text portfolios and synthesize FOLLOW, FADE, and EVOLVE playbooks."""
        csv_payload = "symbol,side,weight\nxyz:NVDA,LONG,55\nAVGO,LONG,45\n"
        parsed = self.intent.parse_custom_portfolio_payload(csv_payload, "CSV Whale")
        self.assertEqual(len(parsed["legs"]), 2)

        dossier = self.intent.infer_intent(subject_name=parsed["name"], legs=parsed["legs"])
        self.assertIn("inferred_intent", dossier)
        self.assertIn("vulnerability", dossier)
        self.assertEqual(set(dossier["playbooks"].keys()), {"FOLLOW", "FADE", "EVOLVE"})
        # Unhedged tech long should recommend EVOLVE with an added xyz:XYZ100 short hedge
        evolve_syms = [l["symbol"] for l in dossier["playbooks"]["EVOLVE"]["legs"]]
        self.assertIn("xyz:XYZ100", evolve_syms)

    def test_04_quant_beta_neutral_optimizer_and_stress_test(self) -> None:
        """Beta-neutral optimizer must drive portfolio Net Beta near 0.00 and produce historical Sharpe + 4 stress tests."""
        opt = self.quant.optimize_combo_weights(
            [
                {"symbol": "xyz:NVDA", "side": "LONG", "weight": 0.6, "leverage": 2.0},
                {"symbol": "xyz:PLTR", "side": "LONG", "weight": 0.4, "leverage": 2.0},
            ],
            mode="beta_neutral",
        )
        self.assertTrue(opt["ok"])
        self.assertLessEqual(abs(opt["resulting_net_beta"]), 0.08)

        bt = self.quant.backtest_and_stress_test(opt["legs"], notional_usd=50_000.0)
        self.assertTrue(bt["ok"])
        self.assertEqual(len(bt["stress_tests"]), 4)
        self.assertIn("sharpe_ratio", bt["metrics"])

    def test_05_http_api_skill_md_openapi_webhook_sdk_and_mcp(self) -> None:
        """Live HTTP server (/SKILL.md, /openapi.json, /api/combos/magic, /api/webhooks/signal, Python SDK) and MCP server must pass."""
        from openhedge.client import OpenHedgeClient

        ctx = OpenHedgeAppContext(db_path=self.db_path)
        ctx.start_background_worker(seed_on_boot=True, blocking_seed=True)
        srv = ThreadingHTTPServer(("127.0.0.1", 0), make_handler(ctx, "http://127.0.0.1:8787"))
        port = srv.server_address[1]
        base = f"http://127.0.0.1:{port}"
        th = threading.Thread(target=srv.serve_forever, daemon=True)
        th.start()
        try:
            with urllib.request.urlopen(f"{base}/SKILL.md", timeout=8) as r:
                skill_txt = r.read().decode("utf-8")
                self.assertIn("/api/pods/register", skill_txt)

            with urllib.request.urlopen(f"{base}/openapi.json", timeout=8) as r:
                oa = json.load(r)
                self.assertEqual(oa["openapi"], "3.1.0")
                self.assertIn("/api/combos/magic", oa["paths"])

            # Test Python SDK + 1-Sentence Magic Combo Compiler
            sdk = OpenHedgeClient(base)
            reg = sdk.register_pod("SDKTestPod", capital=110_000)
            self.assertTrue(reg["ok"])
            magic = sdk.magic_combo("看好 AI 算力和英伟达，但怕美股崩盘")
            self.assertTrue(magic["ok"])
            self.assertIn("name_zh_tw", magic)
            self.assertGreater(magic["retail_vs_openhedge"]["crash_protection_gain_pct"], 0.0)

            with urllib.request.urlopen(f"{base}/api/chart?range=1M", timeout=10) as r:
                ch = json.load(r)
                self.assertTrue(ch["ok"])
                self.assertGreater(len(ch["series"]), 5)

            with urllib.request.urlopen(f"{base}/api/smart-tape", timeout=15) as r:
                stape = json.load(r)
                self.assertTrue(stape["ok"])
                self.assertGreaterEqual(len(stape["signals"]), 5)
                self.assertEqual(stape["providers"]["providers"][0]["id"], "cuebook")

            # Test TradingView / n8n Auto-Hedge Webhook
            wh_req = urllib.request.Request(
                f"{base}/api/webhooks/signal",
                data=json.dumps({"ticker": "NVDA", "action": "BUY", "notional_usd": 20000, "auto_hedge": True}).encode("utf-8"),
                headers={"Content-Type": "application/json"},
            )
            with urllib.request.urlopen(wh_req, timeout=10) as r:
                wh = json.load(r)
                self.assertTrue(wh["ok"])
                self.assertGreaterEqual(len(wh["legs"]), 2)

            st = sdk.state()
            self.assertGreaterEqual(len(st["pods"]), 7)
            self.assertGreaterEqual(len(st["shadow_rivals"]), 6)
            self.assertGreater(st["fund"]["total_internal_crossed_usd"], 0.0)
        finally:
            ctx.stop()
            srv.shutdown()
            srv.server_close()

        # Test MCP JSON-RPC instant handshake (< 5s)
        repo_root = Path(__file__).resolve().parent.parent
        proc = subprocess.run(
            [sys.executable, "-m", "openhedge", "mcp"],
            input='{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}\n{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}\n',
            capture_output=True,
            text=True,
            cwd=str(repo_root),
            timeout=5,
            check=True,
        )
        lines = [json.loads(line) for line in proc.stdout.strip().splitlines() if line.strip()]
        self.assertEqual(len(lines), 2)
        tool_names = {t["name"] for t in lines[1]["result"]["tools"]}
        self.assertIn("compile_magic_combo", tool_names)
        self.assertIn("execute_combo", tool_names)
        self.assertIn("infer_intent", tool_names)


if __name__ == "__main__":
    unittest.main()
